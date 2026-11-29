// Trusted Node host only; principalPin comes from authenticated server context,
// not a browser-supplied identity. This is an admission ledger, not a transport.
// Never combine its budgets with the legacy ledger as independent allowances.
import {randomUUID} from 'node:crypto';
const PIN=/^sha256:[a-f0-9]{64}$/, NAME=/^[a-z][a-z0-9-]{0,63}$/, NS=/^[A-Za-z0-9][A-Za-z0-9_.:@-]{0,127}$/;
const fail=code=>{throw Object.assign(Error('Operation authority refused ('+code+').'),{code});};
const valid=(x,p)=>typeof x==='string'&&p.test(x);
const integer=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const one=r=>r.rows[0]??null;
const scopeKeys=r=>[['global','global'],['provider',r.provider],['principal',r.principal],['investigation',r.investigation],['operation',r.operation_kind]];
const view=r=>Object.freeze({operationId:r.operation_id,state:r.state,requestPin:r.request_pin,outcomePin:r.outcome_pin});
export function openOperationAuthority(pool,{namespace,principalPin,leaseMs=30000}={}){
 if(!pool||typeof pool.connect!=='function'||!valid(namespace,NS)||!valid(principalPin,PIN)||!integer(leaseMs,100,300000))fail('CONFIG');
 const caps=new WeakMap();
 async function tx(fn){
  const c=await pool.connect();
  try{
   await c.query('BEGIN');
   // All operations for the namespace serialize on one provisioned root row.
   await c.query("SET LOCAL lock_timeout='5s'");
   await c.query("SET LOCAL statement_timeout='10s'");
   if(!one(await c.query("SELECT scope_key FROM sutra_operations.scopes WHERE namespace=$1 AND kind='global' AND scope_key='global' FOR UPDATE",[namespace])))fail('NAMESPACE');
   const result=await fn(c);await c.query('COMMIT');return result;
  }catch(e){try{await c.query('ROLLBACK');}catch{}throw e;}finally{c.release();}
 }
 async function decrement(c,r){
  for(const [kind,key] of scopeKeys(r)){
   if(!one(await c.query('UPDATE sutra_operations.scopes SET active=active-1 WHERE namespace=$1 AND kind=$2 AND scope_key=$3 AND active>0 RETURNING scope_key',[namespace,kind,key])))fail('CORRUPT_SCOPE');
  }
 }
 async function expire(c,r){
  if(r.live||!['reserved','dispatching'].includes(r.state))return r;
  const state=r.state==='reserved'?'not_contacted':'unknown';
  // An admitted external operation cannot be proven stopped by lease expiry.
  // Unknown operations therefore continue consuming their active capacity.
  if(state==='not_contacted')await decrement(c,r);
  return one(await c.query('UPDATE sutra_operations.operations SET state=$3 WHERE namespace=$1 AND operation_id=$2 RETURNING *',[namespace,r.operation_id,state]));
 }
 async function lookup(c,id){
  const r=one(await c.query('SELECT *,expires_at>clock_timestamp() AS live FROM sutra_operations.operations WHERE namespace=$1 AND operation_id=$2 FOR UPDATE',[namespace,id]));
  if(!r||r.principal!==principalPin)fail('NOT_FOUND');
  return r;
 }
 async function reserve({operationId,investigationPin,provider,kind,requestPin,units}={}){
  if(!valid(operationId,PIN)||!valid(investigationPin,PIN)||!valid(requestPin,PIN)||!valid(provider,NAME)||!valid(kind,NAME)||!integer(units,1,100000000))fail('REQUEST');
  const token=randomUUID(),row={principal:principalPin,investigation:investigationPin,provider,operation_kind:kind};
  const result=await tx(async c=>{
   // A collision never returns a capability or reveals another principal's state.
   if(one(await c.query('SELECT operation_id FROM sutra_operations.operations WHERE namespace=$1 AND operation_id=$2',[namespace,operationId])))return null;
   for(const [scope,key] of scopeKeys(row)){
    if(!one(await c.query('UPDATE sutra_operations.scopes SET used_calls=used_calls+1,used_units=used_units+$4::bigint,active=active+1 WHERE namespace=$1 AND kind=$2 AND scope_key=$3 AND used_calls<max_calls AND used_units+$4::bigint<=max_units AND active<max_active RETURNING scope_key',[namespace,scope,key,units])))fail('QUOTA_OR_POLICY');
   }
   await c.query("INSERT INTO sutra_operations.operations(namespace,operation_id,principal,investigation,provider,operation_kind,request_pin,units,lease_token,expires_at,state) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::uuid,clock_timestamp()+$10::integer*interval '1 millisecond','reserved')",[namespace,operationId,principalPin,investigationPin,provider,kind,requestPin,units,token,leaseMs]);
   return true;
  });
  if(!result)return null;
  const cap=Object.freeze(Object.create(null));caps.set(cap,{id:operationId,token});return cap;
 }
 async function transition(cap,action,outcomePin){
  const identity=caps.get(cap);if(!identity)fail('CAPABILITY');
  if(action==='settle'&&!valid(outcomePin,PIN))fail('OUTCOME');
  // Return a refusal from the transaction rather than throw inside it: the
  // durable expiration transition must commit even when the action is denied.
  const result=await tx(async c=>{
   let r=await lookup(c,identity.id);
   if(r.lease_token!==identity.token)fail('CAPABILITY');
   r=await expire(c,r);
   if(action==='renew'&&['reserved','dispatching'].includes(r.state)){
    r=one(await c.query("UPDATE sutra_operations.operations SET expires_at=clock_timestamp()+$3::integer*interval '1 millisecond' WHERE namespace=$1 AND operation_id=$2 RETURNING *",[namespace,r.operation_id,leaseMs]));
   }else if(action==='begin'&&r.state==='reserved'){
    r=one(await c.query("UPDATE sutra_operations.operations SET state='dispatching' WHERE namespace=$1 AND operation_id=$2 RETURNING *",[namespace,r.operation_id]));
   }else if(action==='unknown'&&r.state==='dispatching'){
    r=one(await c.query("UPDATE sutra_operations.operations SET state='unknown' WHERE namespace=$1 AND operation_id=$2 RETURNING *",[namespace,r.operation_id]));
   }else if(action==='unknown'&&r.state==='unknown'){
    // Idempotent local acknowledgement of an already-conservative outcome.
   }else if(action==='cancel'&&r.state==='reserved'){
    await decrement(c,r);
    r=one(await c.query("UPDATE sutra_operations.operations SET state='not_contacted' WHERE namespace=$1 AND operation_id=$2 RETURNING *",[namespace,r.operation_id]));
   }else if(action==='settle'&&['dispatching','unknown'].includes(r.state)){
    await decrement(c,r);
    r=one(await c.query("UPDATE sutra_operations.operations SET state='settled',outcome_pin=$3 WHERE namespace=$1 AND operation_id=$2 RETURNING *",[namespace,r.operation_id,outcomePin]));
   }else if(action==='settle'&&r.state==='settled'&&r.outcome_pin===outcomePin){
    // Exact repeat is harmless; no new authority.
   }else return {refused:true};
   return view(r);
  });
  if(result.refused)fail('STATE');return result;
 }
 async function status(operationId){
  if(!valid(operationId,PIN))fail('REQUEST');
  return tx(async c=>view(await expire(c,await lookup(c,operationId))));
 }
 async function reap(limit=100){
  if(!integer(limit,1,100))fail('LIMIT');
  return tx(async c=>{
   const {rows}=await c.query("SELECT *,false AS live FROM sutra_operations.operations WHERE namespace=$1 AND principal=$2 AND state IN ('reserved','dispatching') AND expires_at<=clock_timestamp() ORDER BY expires_at,operation_id LIMIT $3 FOR UPDATE",[namespace,principalPin,limit]);
   for(const r of rows)await expire(c,r);return rows.length;
  });
 }
 return Object.freeze({principalPin,reserve,begin:cap=>transition(cap,'begin'),unknown:cap=>transition(cap,'unknown'),renew:cap=>transition(cap,'renew'),cancel:cap=>transition(cap,'cancel'),settle:(cap,pin)=>transition(cap,'settle',pin),status,reap});
}
