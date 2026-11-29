// Durable metadata-only authority for externally effectful host operations.
// This ledger tracks contact attempts and concurrency only. Provider token/cost
// budgets and disclosure limits remain separate authorities with different units.
import {randomUUID} from 'node:crypto';
import {normalizePrincipalIdentity,principalIdentityPin} from '../../sutra-consent/principal-identity.mjs';

const NS=/^[A-Za-z0-9][A-Za-z0-9_.:@-]{0,127}$/, PIN=/^sha256:[a-f0-9]{64}$/;
const ID=/^[A-Za-z0-9][A-Za-z0-9_.:@-]{0,127}$/, ADAPTER=/^[a-z][a-z0-9-]{0,47}$/, OP=/^op_[a-f0-9]{32}$/;
const fail=code=>{throw Object.assign(Error('Operation authority refused ('+code+').'),{code});};
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const closed=(x,keys)=>x&&typeof x==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(x))&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value');});
const first=r=>r.rows[0]??null;

function context(value){
 if(!closed(value,['principal','principalPin','generation','sessionId','expiresAt']))fail('CONTEXT');
 const principal=normalizePrincipalIdentity(value.principal),expected=principalIdentityPin(principal);
 if(value.principalPin!==expected||!PIN.test(value.principalPin)||!int(value.generation,1,2147483647)||typeof value.sessionId!=='string'||!ID.test(value.sessionId)||!int(value.expiresAt,1,Number.MAX_SAFE_INTEGER))fail('CONTEXT');
 return Object.freeze({...value,principal});
}
function identity(value){
 if(!closed(value,['investigationId','operationId','adapterId'])||typeof value.investigationId!=='string'||!PIN.test(value.investigationId)||typeof value.operationId!=='string'||!OP.test(value.operationId)||typeof value.adapterId!=='string'||!ADAPTER.test(value.adapterId))fail('IDENTITY');
 return Object.freeze({...value});
}
const key=(c,i)=>JSON.stringify([c.principal.tenantId,c.principal.ownerId,i.investigationId,i.operationId]);
const where='namespace=$1 AND tenant_id=$2 AND owner_id=$3 AND investigation_id=$4 AND operation_id=$5';
const publicRow=(row,owned)=>row?Object.freeze({
 investigationId:row.investigationId,operationId:row.operationId,adapterId:row.adapterId,
 sessionId:row.sessionId,generation:row.generation,persistedState:row.state,
 outcomeState:row.state==='completed'?'verified_complete':row.state==='refused'?'refused':
  row.state==='unknown'||!owned&&['reserved','contacting'].includes(row.state)?'outcome_unknown':
  row.state==='contacting'?'running':'awaiting_approval',
 active:['reserved','contacting','unknown'].includes(row.state)
}):null;

export function createPostgresOperationStore(pool,{namespace}={}){
 if(!pool||typeof pool.connect!=='function'||typeof pool.query!=='function'||typeof namespace!=='string'||!NS.test(namespace))fail('CONFIG');
 // Claim capabilities stay process-local. After a restart, an unresolved durable
 // reservation cannot be released or completed; it is conservatively unknown.
 const owned=new Map();
 async function tx(fn){
  const c=await pool.connect();
  try{await c.query('BEGIN');const value=await fn(c);await c.query('COMMIT');return value;}
  catch(error){try{await c.query('ROLLBACK');}catch{}throw error;}finally{c.release();}
 }
 const args=(c,i)=>[namespace,c.principal.tenantId,c.principal.ownerId,i.investigationId,i.operationId];
 async function lockPrincipal(db,c){
  const row=first(await db.query("SELECT scope_key FROM sutra_runtime.operation_scopes WHERE namespace=$1 AND tenant_id=$2 AND owner_id=$3 AND kind='principal' AND scope_key='principal' FOR UPDATE",[namespace,c.principal.tenantId,c.principal.ownerId]));
  if(!row)fail('PRINCIPAL_NOT_CONFIGURED');
 }
 const scopes=i=>[['principal','principal'],['adapter',i.adapterId],['investigation',i.investigationId]];
 async function transition(rawContext,rawIdentity,target,{from,release=false}={}){
  const c=context(rawContext),i=identity(rawIdentity),k=key(c,i),cap=owned.get(k);
  if(!cap)fail('CLAIM_CAPABILITY');
  return tx(async db=>{
   await lockPrincipal(db,c);
   const row=first(await db.query(`SELECT adapter_id AS "adapterId",session_id AS "sessionId",generation,state,claim_token::text AS token FROM sutra_runtime.operation_claims WHERE ${where} FOR UPDATE`,[...args(c,i)]));
   if(!row||row.token!==cap.token||row.sessionId!==c.sessionId||row.generation!==c.generation||row.adapterId!==i.adapterId)fail('CLAIM_CAPABILITY');
   if(row.state===target)return publicRow({...row,investigationId:i.investigationId,operationId:i.operationId},true);
   if(!from.includes(row.state))fail('STATE');
   if(release){
    for(const [kind,scope] of scopes(i)){
     const changed=first(await db.query('UPDATE sutra_runtime.operation_scopes SET active=active-1 WHERE namespace=$1 AND tenant_id=$2 AND owner_id=$3 AND kind=$4 AND scope_key=$5 AND active>0 RETURNING scope_key',[namespace,c.principal.tenantId,c.principal.ownerId,kind,scope]));
     if(!changed)fail('CORRUPT_SCOPE');
    }
   }
   const updated=first(await db.query(`UPDATE sutra_runtime.operation_claims SET state=$6,updated_at=clock_timestamp() WHERE ${where} AND claim_token=$7::uuid RETURNING adapter_id AS "adapterId",session_id AS "sessionId",generation,state`,[...args(c,i),target,cap.token]));
   if(!updated)fail('CLAIM_CAPABILITY');
   if(['completed','refused'].includes(target))owned.delete(k);
   return publicRow({...updated,investigationId:i.investigationId,operationId:i.operationId},owned.has(k));
  });
 }
 return Object.freeze({
  async claim(rawContext,rawIdentity){
   const c=context(rawContext),i=identity(rawIdentity),k=key(c,i),token=randomUUID();
   const admitted=await tx(async db=>{
    await lockPrincipal(db,c);
    if(first(await db.query(`SELECT operation_id FROM sutra_runtime.operation_claims WHERE ${where}`,[...args(c,i)])))return false;
    for(const [kind,scope] of scopes(i)){
     const row=first(await db.query('UPDATE sutra_runtime.operation_scopes SET used_attempts=used_attempts+1,active=active+1 WHERE namespace=$1 AND tenant_id=$2 AND owner_id=$3 AND kind=$4 AND scope_key=$5 AND used_attempts<max_attempts AND active<max_active RETURNING scope_key',[namespace,c.principal.tenantId,c.principal.ownerId,kind,scope]));
     if(!row)fail('QUOTA_OR_POLICY');
    }
    await db.query("INSERT INTO sutra_runtime.operation_claims(namespace,tenant_id,owner_id,principal_pin,session_id,generation,investigation_id,operation_id,adapter_id,claim_token,state) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::uuid,'reserved')",[namespace,c.principal.tenantId,c.principal.ownerId,c.principalPin,c.sessionId,c.generation,i.investigationId,i.operationId,i.adapterId,token]);
    return true;
   });
   if(admitted)owned.set(k,{token});return admitted;
  },
  async markContactStarted(c,i){return transition(c,i,'contacting',{from:['reserved']});},
  async complete(c,i){return transition(c,i,'completed',{from:['contacting'],release:true});},
  async markUnknown(c,i){return transition(c,i,'unknown',{from:['reserved','contacting']});},
  async releaseBeforeEffect(c,i){return transition(c,i,'refused',{from:['reserved'],release:true});},
  async inspect(rawContext,rawIdentity){
   const c=context(rawContext),i=identity(rawIdentity),k=key(c,i);
   const row=first(await pool.query(`SELECT investigation_id AS "investigationId",operation_id AS "operationId",adapter_id AS "adapterId",session_id AS "sessionId",generation,state FROM sutra_runtime.operation_claims WHERE ${where}`,[...args(c,i)]));
   return publicRow(row,owned.has(k));
  },
  async snapshot(rawContext){
   const c=context(rawContext);
   const {rows}=await pool.query('SELECT kind,scope_key AS "scopeKey",max_attempts AS "maxAttempts",max_active AS "maxActive",used_attempts AS "usedAttempts",active FROM sutra_runtime.operation_scopes WHERE namespace=$1 AND tenant_id=$2 AND owner_id=$3 ORDER BY kind,scope_key',[namespace,c.principal.tenantId,c.principal.ownerId]);
   return Object.freeze({schema:'sutra-operation-authority/v1',qualification:'External-contact attempt and concurrency accounting only; no token, monetary, disclosure or factual-truth units.',scopes:Object.freeze(rows.map(r=>Object.freeze(r)))});
  }
 });
}
