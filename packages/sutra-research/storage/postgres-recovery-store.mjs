// Node/PostgreSQL server adapter: authenticated principals are supplied by the
// host, not request-body identities. The DB role is trusted for integrity and
// tombstone retention; a separate witness is required against database rollback.
import {createHash,createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {prepareTaskRecovery} from '../../sutra-runtime/execution-recovery.js';
const fail=code=>{throw Object.assign(Error('Recovery store refused ('+code+').'),{code});};
const ID=/^[A-Za-z0-9][A-Za-z0-9_.:@-]{0,127}$/,PIN=/^sha256:[a-f0-9]{64}$/,PROFILE=/^[a-z][a-z0-9-]{0,79}\/v[1-9][0-9]{0,2}$/;
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const isPin=x=>typeof x==='string'&&PIN.test(x);
function principal(p){
 if(!p||typeof p!=='object'||![Object.prototype,null].includes(Object.getPrototypeOf(p))||Reflect.ownKeys(p).length!==2||!['tenantId','ownerId'].every(k=>{const d=Object.getOwnPropertyDescriptor(p,k);return d?.enumerable&&Object.hasOwn(d,'value')&&typeof d.value==='string'&&ID.test(d.value);}))fail('PRINCIPAL');
 return [p.tenantId,p.ownerId];
}
export function recoveryPrincipalPin(p){return 'sha256:'+createHash('sha256').update(JSON.stringify(['sutra-recovery-principal/v1',...principal(p)])).digest('hex');}
function identity(pin,version,profile){if(!isPin(pin)||!isPin(version)||typeof profile!=='string'||!PROFILE.test(profile))fail('IDENTITY');}
const aad=(p,pin,version,profile)=>Buffer.from(JSON.stringify(['sutra-recovery-storage/v1',...p,pin,version,profile]));
const digest=text=>'sha256:'+createHash('sha256').update(text).digest('hex');
export function createPostgresRecoveryStore(pool,{encryptionKey,maxArtifactsPerTenant=256,maxLifetimeSeconds=86400}={}){
 if(!pool||typeof pool.connect!=='function'||typeof pool.query!=='function'||!(encryptionKey instanceof Uint8Array)||encryptionKey.byteLength!==32||!int(maxArtifactsPerTenant,1,4096)||!int(maxLifetimeSeconds,1,604800))fail('CONFIG');
 const key=Buffer.from(encryptionKey);
 const tx=async fn=>{const c=await pool.connect();try{await c.query('BEGIN');const result=await fn(c);await c.query('COMMIT');return result;}catch(e){try{await c.query('ROLLBACK');}catch{}throw e;}finally{c.release();}};
 const first=r=>r.rows[0]??null;
 const where='tenant_id=$1 AND owner_id=$2 AND checkpoint_pin=$3';
 const metadata='checkpoint_pin AS pin,version_pin AS version,recovery_profile AS "recoveryProfile",state,expires_at AS "expiresAt"';
 const scrub="state=$4,nonce=NULL,ciphertext=NULL";
 return Object.freeze({
  async save(p,{text,pin,version,recoveryProfile,lifetimeSeconds=maxLifetimeSeconds}={}){
   const own=principal(p),expectedPrincipalPin=recoveryPrincipalPin(p);identity(pin,version,recoveryProfile);
   if(typeof text!=='string'||Buffer.byteLength(text)<1||Buffer.byteLength(text)>262144||digest(text)!==pin||!int(lifetimeSeconds,1,maxLifetimeSeconds))fail('CHECKPOINT');
   // Admit the actual scoped artifact, not just a caller-supplied digest.
   await prepareTaskRecovery({text,expectedPin:pin,expectedVersion:version,recoveryProfile,expectedPrincipalPin});
   const nonce=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,nonce);
   cipher.setAAD(aad(own,pin,version,recoveryProfile));
   const ciphertext=Buffer.concat([cipher.update(text,'utf8'),cipher.final(),cipher.getAuthTag()]);
   return tx(async c=>{
    if(!first(await c.query('SELECT tenant_id FROM sutra_research.tenant_limits WHERE tenant_id=$1 FOR UPDATE',[own[0]])))fail('TENANT_NOT_CONFIGURED');
    // Count tombstones too: no silent eviction enabling old checkpoint replay.
    const count=first(await c.query('SELECT count(*)::int AS n FROM sutra_research.recovery_artifacts WHERE tenant_id=$1',[own[0]])).n;
    if(count>=maxArtifactsPerTenant)fail('CAPACITY');
    const row=first(await c.query("INSERT INTO sutra_research.recovery_artifacts(tenant_id,owner_id,checkpoint_pin,version_pin,recovery_profile,state,expires_at,nonce,ciphertext) VALUES($1,$2,$3,$4,$5,'available',clock_timestamp()+$6::int*interval '1 second',$7,$8) ON CONFLICT DO NOTHING RETURNING "+metadata,[...own,pin,version,recoveryProfile,lifetimeSeconds,nonce,ciphertext]));
    if(!row)fail('DUPLICATE');return Object.freeze(row);
   });
  },
  async inspect(p,pin){const own=principal(p);if(!isPin(pin))fail('IDENTITY');const row=first(await pool.query('SELECT '+metadata+' FROM sutra_research.recovery_artifacts WHERE '+where,[...own,pin]));return row?Object.freeze(row):null;},
  async claim(p,{pin,version,recoveryProfile}={}){
   const own=principal(p),expectedPrincipalPin=recoveryPrincipalPin(p);identity(pin,version,recoveryProfile);
   return tx(async c=>{
    const row=first(await c.query('SELECT '+metadata+',nonce,ciphertext,expires_at<=clock_timestamp() AS expired FROM sutra_research.recovery_artifacts WHERE '+where+' FOR UPDATE',[...own,pin]));
    if(!row||row.state!=='available')return null;
    if(row.expired){await c.query('UPDATE sutra_research.recovery_artifacts SET '+scrub+' WHERE '+where,[...own,pin,'expired']);return null;}
    if(row.version!==version||row.recoveryProfile!==recoveryProfile)fail('IDENTITY');
    let text;
    try{
     const body=row.ciphertext,decipher=createDecipheriv('aes-256-gcm',key,row.nonce);decipher.setAAD(aad(own,pin,version,recoveryProfile));decipher.setAuthTag(body.subarray(-16));
     text=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat([decipher.update(body.subarray(0,-16)),decipher.final()]));
     if(digest(text)!==pin)fail('INTEGRITY');
    }catch{fail('INTEGRITY');}
    const capability=await prepareTaskRecovery({text,expectedPin:pin,expectedVersion:version,recoveryProfile,expectedPrincipalPin});
    // Expiry can occur while validating. No expired claim is published.
    const consumed=first(await c.query("UPDATE sutra_research.recovery_artifacts SET "+scrub+" WHERE "+where+" AND state='available' AND expires_at>clock_timestamp() RETURNING checkpoint_pin",[...own,pin,'consumed']));
    if(!consumed){await c.query('UPDATE sutra_research.recovery_artifacts SET '+scrub+' WHERE '+where,[...own,pin,'expired']);return null;}
    return capability;
   });
  },
  async discard(p,pin){const own=principal(p);if(!isPin(pin))fail('IDENTITY');return Boolean(first(await pool.query("UPDATE sutra_research.recovery_artifacts SET "+scrub+" WHERE "+where+" AND state='available' RETURNING checkpoint_pin",[...own,pin,'discarded'])));},
  async expire(p){const own=principal(p);const r=await pool.query("UPDATE sutra_research.recovery_artifacts SET state='expired',nonce=NULL,ciphertext=NULL WHERE tenant_id=$1 AND owner_id=$2 AND state='available' AND expires_at<=clock_timestamp()",own);return r.rowCount;}
 });
}
