// Node/PostgreSQL server adapter: authenticated principals are supplied by the
// host, not request-body identities. The DB role is trusted for integrity and
// tombstone retention; a separate witness is required against database rollback.
import {createHash,createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {normalizePrincipalIdentity,principalIdentityPin} from '../../sutra-consent/principal-identity.mjs';
import {prepareTaskRecovery} from '../../sutra-runtime/execution-recovery.js';
const fail=code=>{throw Object.assign(Error('Recovery store refused ('+code+').'),{code});};
const ID=/^[A-Za-z0-9][A-Za-z0-9_.:@-]{0,127}$/,PIN=/^sha256:[a-f0-9]{64}$/,PROFILE=/^[a-z][a-z0-9-]{0,79}\/v[1-9][0-9]{0,2}$/;
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const generation=x=>x===undefined||int(x,1,2147483647);
const isPin=x=>typeof x==='string'&&PIN.test(x);
function principal(p){const v=normalizePrincipalIdentity(p);return [v.tenantId,v.ownerId];}
export const recoveryPrincipalPin=principalIdentityPin;
function identity(pin,version,profile){if(!isPin(pin)||!isPin(version)||typeof profile!=='string'||!PROFILE.test(profile))fail('IDENTITY');}
const KEY_ID=/^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
const keyValid=k=>k instanceof Uint8Array&&k.byteLength===32;
const aad=(p,pin,version,profile,keyId,authorityGeneration)=>Buffer.from(JSON.stringify(authorityGeneration===undefined||authorityGeneration===null?(keyId===null?['sutra-recovery-storage/v1',...p,pin,version,profile]:['sutra-recovery-storage/v2',...p,pin,version,profile,keyId]):['sutra-recovery-storage/v3',...p,pin,version,profile,keyId,authorityGeneration]));
const digest=text=>'sha256:'+createHash('sha256').update(text).digest('hex');
export function createPostgresRecoveryStore(pool,{encryptionKey,keyRing,activeKeyId,maxArtifactsPerTenant=256,maxLifetimeSeconds=86400}={}){
 if(!pool||typeof pool.connect!=='function'||typeof pool.query!=='function'||!int(maxArtifactsPerTenant,1,4096)||!int(maxLifetimeSeconds,1,604800))fail('CONFIG');
 const keys=new Map();
 if(keyRing===undefined){
  if(!keyValid(encryptionKey)||activeKeyId!==undefined)fail('CONFIG');
 }else{
  if(!(keyRing instanceof Map)||keyRing.size<1||keyRing.size>8||typeof activeKeyId!=='string'||!KEY_ID.test(activeKeyId)||!keyRing.has(activeKeyId))fail('CONFIG');
  for(const [id,key] of keyRing){if(typeof id!=='string'||!KEY_ID.test(id)||!keyValid(key))fail('CONFIG');keys.set(id,Buffer.from(key));}
  if(encryptionKey!==undefined&&!keyValid(encryptionKey))fail('CONFIG');
 }
 const legacyKey=encryptionKey===undefined?null:Buffer.from(encryptionKey),writeId=activeKeyId??null;
 const readKey=id=>id===null?legacyKey:keys.get(id);
 function encrypt(own,pin,version,profile,text,authorityGeneration){
  const nonce=randomBytes(12),cipher=createCipheriv('aes-256-gcm',readKey(writeId),nonce);
  cipher.setAAD(aad(own,pin,version,profile,writeId,authorityGeneration));
  return {nonce,ciphertext:Buffer.concat([cipher.update(text,'utf8'),cipher.final(),cipher.getAuthTag()])};
 }
 function decrypt(own,pin,version,profile,row){
  try{
   const key=readKey(row.key_id);if(!key)fail('INTEGRITY');
   const body=row.ciphertext,decipher=createDecipheriv('aes-256-gcm',key,row.nonce);decipher.setAAD(aad(own,pin,version,profile,row.key_id,row.authorityGeneration));decipher.setAuthTag(body.subarray(-16));
   const text=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat([decipher.update(body.subarray(0,-16)),decipher.final()]));
   if(digest(text)!==pin)fail('INTEGRITY');return text;
  }catch{fail('INTEGRITY');}
 }
 const tx=async fn=>{const c=await pool.connect();try{await c.query('BEGIN');const result=await fn(c);await c.query('COMMIT');return result;}catch(e){try{await c.query('ROLLBACK');}catch{}throw e;}finally{c.release();}};
 const first=r=>r.rows[0]??null;
 const where='tenant_id=$1 AND owner_id=$2 AND checkpoint_pin=$3';
 const metadata='checkpoint_pin AS pin,version_pin AS version,recovery_profile AS "recoveryProfile",authority_generation AS "authorityGeneration",state,expires_at AS "expiresAt"';
 const scrub="state=$4,nonce=NULL,ciphertext=NULL,key_id=NULL";
 async function assertWriteKey(c,tenant){
  if(!first(await c.query('SELECT tenant_id FROM sutra_research.tenant_limits WHERE tenant_id=$1 FOR UPDATE',[tenant])))fail('TENANT_NOT_CONFIGURED');
  const policy=first(await c.query('SELECT active_key_id FROM sutra_research.recovery_key_policy WHERE tenant_id=$1 FOR SHARE',[tenant]));
  if((policy?.active_key_id??null)!==writeId)fail('WRITE_KEY_STALE');
 }
 return Object.freeze({
  async save(p,{text,pin,version,recoveryProfile,authorityGeneration,lifetimeSeconds=maxLifetimeSeconds}={}){
   const own=principal(p),expectedPrincipalPin=recoveryPrincipalPin(p);identity(pin,version,recoveryProfile);if(!generation(authorityGeneration))fail('AUTHORITY_GENERATION');
   if(typeof text!=='string'||Buffer.byteLength(text)<1||Buffer.byteLength(text)>262144||digest(text)!==pin||!generation(authorityGeneration)||!int(lifetimeSeconds,1,maxLifetimeSeconds))fail('CHECKPOINT');
   // Admit the actual scoped artifact, not just a caller-supplied digest.
   await prepareTaskRecovery({text,expectedPin:pin,expectedVersion:version,recoveryProfile,expectedPrincipalPin,...(authorityGeneration===undefined?{}:{expectedAuthorityGeneration:authorityGeneration})});
   const {nonce,ciphertext}=encrypt(own,pin,version,recoveryProfile,text,authorityGeneration);
   return tx(async c=>{
    await assertWriteKey(c,own[0]);
    // Count tombstones too: no silent eviction enabling old checkpoint replay.
    const count=first(await c.query('SELECT count(*)::int AS n FROM sutra_research.recovery_artifacts WHERE tenant_id=$1',[own[0]])).n;
    if(count>=maxArtifactsPerTenant)fail('CAPACITY');
    const row=first(await c.query("INSERT INTO sutra_research.recovery_artifacts(tenant_id,owner_id,checkpoint_pin,version_pin,recovery_profile,authority_generation,state,expires_at,nonce,ciphertext,key_id) VALUES($1,$2,$3,$4,$5,$6,'available',clock_timestamp()+$7::int*interval '1 second',$8,$9,$10) ON CONFLICT DO NOTHING RETURNING "+metadata,[...own,pin,version,recoveryProfile,authorityGeneration??null,lifetimeSeconds,nonce,ciphertext,writeId]));
    if(!row)fail('DUPLICATE');return Object.freeze(row);
   });
  },
  async inspect(p,pin){const own=principal(p);if(!isPin(pin))fail('IDENTITY');const row=first(await pool.query('SELECT '+metadata+' FROM sutra_research.recovery_artifacts WHERE '+where,[...own,pin]));return row?Object.freeze(row):null;},
  async claim(p,{pin,version,recoveryProfile,authorityGeneration}={}){
    const own=principal(p),expectedPrincipalPin=recoveryPrincipalPin(p);identity(pin,version,recoveryProfile);if(!generation(authorityGeneration))fail('AUTHORITY_GENERATION');
   return tx(async c=>{
    const row=first(await c.query('SELECT '+metadata+',nonce,ciphertext,key_id,expires_at<=clock_timestamp() AS expired FROM sutra_research.recovery_artifacts WHERE '+where+' FOR UPDATE',[...own,pin]));
    if(!row||row.state!=='available')return null;
    if(row.expired){await c.query('UPDATE sutra_research.recovery_artifacts SET '+scrub+' WHERE '+where,[...own,pin,'expired']);return null;}
    if(row.version!==version||row.recoveryProfile!==recoveryProfile)fail('IDENTITY');
     if((row.authorityGeneration??undefined)!==authorityGeneration)fail('AUTHORITY_GENERATION');
    const text=decrypt(own,pin,version,recoveryProfile,row);
    const capability=await prepareTaskRecovery({text,expectedPin:pin,expectedVersion:version,recoveryProfile,expectedPrincipalPin,...(authorityGeneration===undefined?{}:{expectedAuthorityGeneration:authorityGeneration})});
    // Expiry can occur while validating. No expired claim is published.
    const consumed=first(await c.query("UPDATE sutra_research.recovery_artifacts SET "+scrub+" WHERE "+where+" AND state='available' AND expires_at>clock_timestamp() RETURNING checkpoint_pin",[...own,pin,'consumed']));
    if(!consumed){await c.query('UPDATE sutra_research.recovery_artifacts SET '+scrub+' WHERE '+where,[...own,pin,'expired']);return null;}
    return capability;
   });
  },
  // Bounded owner-specific re-encryption; preserves checkpoint identities,
  // metadata and expiry. Any malformed row rolls the whole batch back.
  async migrate(p,{limit=16}={}){
   const own=principal(p),expectedPrincipalPin=recoveryPrincipalPin(p);
   if(writeId===null||!int(limit,1,64))fail('MIGRATION_CONFIG');
   return tx(async c=>{
    await assertWriteKey(c,own[0]);
    const {rows}=await c.query('SELECT '+metadata+',nonce,ciphertext,key_id,expires_at<=clock_timestamp() AS expired FROM sutra_research.recovery_artifacts WHERE tenant_id=$1 AND owner_id=$2 AND state=\'available\' AND key_id IS DISTINCT FROM $3 ORDER BY checkpoint_pin LIMIT $4 FOR UPDATE',[...own,writeId,limit]);
    let migrated=0,expired=0;
    for(const row of rows){
     const args=[...own,row.pin];
     if(row.expired){await c.query('UPDATE sutra_research.recovery_artifacts SET '+scrub+' WHERE '+where,[...args,'expired']);expired++;continue;}
     const text=decrypt(own,row.pin,row.version,row.recoveryProfile,row);
     await prepareTaskRecovery({text,expectedPin:row.pin,expectedVersion:row.version,recoveryProfile:row.recoveryProfile,expectedPrincipalPin,...(row.authorityGeneration===null?{}:{expectedAuthorityGeneration:row.authorityGeneration})});
     const {nonce,ciphertext}=encrypt(own,row.pin,row.version,row.recoveryProfile,text,row.authorityGeneration??undefined);
     const changed=first(await c.query("UPDATE sutra_research.recovery_artifacts SET nonce=$4,ciphertext=$5,key_id=$6 WHERE "+where+" AND state='available' AND expires_at>clock_timestamp() RETURNING checkpoint_pin",[...args,nonce,ciphertext,writeId]));
     if(changed)migrated++;else{await c.query('UPDATE sutra_research.recovery_artifacts SET '+scrub+' WHERE '+where,[...args,'expired']);expired++;}
    }
    const remaining=first(await c.query("SELECT count(*)::int AS n FROM sutra_research.recovery_artifacts WHERE tenant_id=$1 AND owner_id=$2 AND state='available' AND key_id IS DISTINCT FROM $3",[...own,writeId])).n;
    return Object.freeze({migrated,expired,remaining});
   });
  },
  async discard(p,pin){const own=principal(p);if(!isPin(pin))fail('IDENTITY');return Boolean(first(await pool.query("UPDATE sutra_research.recovery_artifacts SET "+scrub+" WHERE "+where+" AND state='available' RETURNING checkpoint_pin",[...own,pin,'discarded'])));},
  async expire(p){const own=principal(p);const r=await pool.query("UPDATE sutra_research.recovery_artifacts SET state='expired',nonce=NULL,ciphertext=NULL,key_id=NULL WHERE tenant_id=$1 AND owner_id=$2 AND state='available' AND expires_at<=clock_timestamp()",own);return r.rowCount;}
 });
}
