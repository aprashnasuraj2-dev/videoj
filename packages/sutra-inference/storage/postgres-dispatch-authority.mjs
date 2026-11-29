// Explicit trusted server-side capability. The portable browser never imports pg
// or sees a claim token. The supplied pool must target the provisioned authority.
import {randomUUID} from 'node:crypto';
const NS=/^[A-Za-z0-9][A-Za-z0-9_.:@-]{0,127}$/,PIN=/^sha256:[a-f0-9]{64}$/,CALL=/^call_[a-f0-9]{32}$/,PROVIDER=/^[a-z][a-z0-9-]{0,31}$/;
const fail=c=>{throw Object.assign(Error('Dispatch authority refused ('+c+').'),{code:c});};
const MAX_CALL_COST_MICROS=1_000_000_000_000;
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const closed=(x,keys)=>x&&typeof x==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(x))&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value');});
function identify(x){
 if(!closed(x,['version','invocationId'])||typeof x.version!=='string'||!PIN.test(x.version)||typeof x.invocationId!=='string'||!CALL.test(x.invocationId))fail('IDENTITY');
 return [x.version,x.invocationId];
}
const first=r=>r.rows[0]??null;
const scopes=[['global','global'],['provider',null],['principal',null],['investigation',null]];
export function createPostgresDispatchAuthority(pool,{namespace,principalPin}={}){
 if(!pool||typeof pool.connect!=='function'||typeof namespace!=='string'||!NS.test(namespace)||typeof principalPin!=='string'||!PIN.test(principalPin))fail('CONFIG');
 // Only the local successful claimant can settle. Losing the capability on
 // restart is intentionally conservative; no automatic unknown-charge release.
 const owned=new Map(),profiles=new Map();
 const profileIdPattern=/^[a-f0-9]{32}$/,aliasPattern=/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
 async function tx(fn){
  const c=await pool.connect();
  try{await c.query('BEGIN');const out=await fn(c);await c.query('COMMIT');return out;}
  catch(e){try{await c.query('ROLLBACK');}catch{}throw e;}finally{c.release();}
 }
 async function lockRoot(c){
  const root=first(await c.query("SELECT scope_key,require_profile_scope FROM sutra_inference.dispatch_scopes WHERE namespace=$1 AND kind='global' AND scope_key='global' FOR UPDATE",[namespace]));if(!root)fail('NAMESPACE');return root;
 }
 const allScopes=(version,provider,profileKey)=>[...scopes.map(([kind,key])=>[kind,key??(kind==='provider'?provider:kind==='principal'?principalPin:version)]),...(profileKey?[['profile',profileKey]]:[])];
 async function terminal(identity,state,actual){
  const [version,id]=identify(identity),key=version+'/'+id,claim=owned.get(key);
  if(!claim)fail('CLAIM_CAPABILITY');
  const settledShape=closed(actual,['actualInputBytes','actualOutputTokens'])||closed(actual,['actualInputBytes','actualOutputTokens','actualCostMicros']);
  if(state==='settled'&&(!settledShape||!int(actual.actualInputBytes,0,claim.bytes)||!int(actual.actualOutputTokens,0,claim.tokens)||Object.hasOwn(actual,'actualCostMicros')&&!int(actual.actualCostMicros,0,MAX_CALL_COST_MICROS)))fail('USAGE');
  const input=actual?.actualInputBytes??null,output=actual?.actualOutputTokens??null,cost=actual&&Object.hasOwn(actual,'actualCostMicros')?actual.actualCostMicros:null;
  const overrun=cost===null?0:Math.max(0,cost-claim.cost);
  await tx(async c=>{
   await lockRoot(c);
   const row=first(await c.query('SELECT state,actual_input_bytes,actual_output_tokens,actual_cost_micros FROM sutra_inference.dispatch_claims WHERE namespace=$1 AND principal_pin=$2 AND version=$3 AND invocation_id=$4 AND claim_token=$5::uuid FOR UPDATE',[namespace,principalPin,version,id,claim.token]));
   if(!row)fail('CLAIM_CAPABILITY');
   if(row.state!=='reserved'){
    const sameCost=(row.actual_cost_micros===null&&cost===null)||(row.actual_cost_micros!==null&&cost!==null&&BigInt(row.actual_cost_micros)===BigInt(cost));
    if(row.state!==state||row.actual_input_bytes!==input||row.actual_output_tokens!==output||!sameCost)fail('SETTLEMENT_CONFLICT');
    return;
   }
   for(const [kind,scope] of allScopes(version,claim.provider,claim.profileKey)){
    const r=first(await c.query('UPDATE sutra_inference.dispatch_scopes SET active=active-1,overrun_cost_micros=overrun_cost_micros+$4::bigint,actual_cost_micros=actual_cost_micros+$5::bigint WHERE namespace=$1 AND kind=$2 AND scope_key=$3 AND active>0 RETURNING scope_key',[namespace,kind,scope,String(overrun),String(cost??0)]));
    if(!r)fail('CORRUPT_SCOPE');
   }
   await c.query("UPDATE sutra_inference.dispatch_claims SET state=$6,actual_input_bytes=$7,actual_output_tokens=$8,actual_cost_micros=$9::bigint WHERE namespace=$1 AND principal_pin=$2 AND version=$3 AND invocation_id=$4 AND claim_token=$5::uuid",[namespace,principalPin,version,id,claim.token,state,input,output,cost===null?null:String(cost)]);
  });
  return Object.freeze({status:state,authority:'NONE'});
 }
 return Object.freeze({
  // Trusted provisioning only. Stable alias is not a secret.
  bindProfile(binding){
   if(!closed(binding,['profileId','providerId','alias'])||typeof binding.profileId!=='string'||!profileIdPattern.test(binding.profileId)||typeof binding.providerId!=='string'||!PROVIDER.test(binding.providerId)||typeof binding.alias!=='string'||!aliasPattern.test(binding.alias))fail('PROFILE_BINDING');
   const stable=binding.providerId+':'+binding.alias,existing=profiles.get(binding.profileId);
   if(existing&&existing!==stable||!existing&&profiles.size>=128)fail('PROFILE_BINDING');
   profiles.set(binding.profileId,stable);return Object.freeze({profileKey:stable,authority:'NONE'});
  },
  async claim(identity,resources){
   const [version,id]=identify(identity);
   const shape=closed(resources,['providerId','inputBytes','maxOutputTokens'])||closed(resources,['providerId','profileId','inputBytes','maxOutputTokens'])||closed(resources,['providerId','inputBytes','maxOutputTokens','estimatedCostMicros'])||closed(resources,['providerId','profileId','inputBytes','maxOutputTokens','estimatedCostMicros']);
   if(!shape||Object.hasOwn(resources,'profileId')&&(typeof resources.profileId!=='string'||!profileIdPattern.test(resources.profileId))||typeof resources.providerId!=='string'||!PROVIDER.test(resources.providerId)||!int(resources.inputBytes,1,1048576)||!int(resources.maxOutputTokens,1,8192)||Object.hasOwn(resources,'estimatedCostMicros')&&!int(resources.estimatedCostMicros,0,MAX_CALL_COST_MICROS))fail('RESOURCES');
   const provider=resources.providerId,bytes=resources.inputBytes,tokens=resources.maxOutputTokens,cost=resources.estimatedCostMicros??0,key=version+'/'+id,token=randomUUID();
   const boundProfile=profiles.get(resources.profileId)??null;
   if(boundProfile&&!boundProfile.startsWith(provider+':'))fail('PROFILE_BINDING');
   let profileKey=null;
   const admitted=await tx(async c=>{
    const root=await lockRoot(c);
    if(first(await c.query('SELECT invocation_id FROM sutra_inference.dispatch_claims WHERE namespace=$1 AND principal_pin=$2 AND version=$3 AND invocation_id=$4',[namespace,principalPin,version,id])))return false;
    if(root.require_profile_scope&&!boundProfile)fail('PROFILE_BINDING');
    profileKey=boundProfile;
    for(const [kind,scope] of allScopes(version,provider,profileKey)){
     const r=first(await c.query('UPDATE sutra_inference.dispatch_scopes SET used_calls=used_calls+1,used_input_bytes=used_input_bytes+$4::bigint,used_output_tokens=used_output_tokens+$5::bigint,reserved_cost_micros=reserved_cost_micros+$6::bigint,active=active+1 WHERE namespace=$1 AND kind=$2 AND scope_key=$3 AND used_calls<max_calls AND used_input_bytes+$4::bigint<=max_input_bytes AND used_output_tokens+$5::bigint<=max_output_tokens AND reserved_cost_micros+overrun_cost_micros+$6::bigint<=max_cost_micros AND active<max_active RETURNING scope_key',[namespace,kind,scope,bytes,tokens,String(cost)]));
     // A missing policy and an exhausted scope both fail closed. The transaction
     // rolls back every earlier scope increment on a later refusal.
     if(!r)fail('QUOTA_OR_POLICY');
    }
    await c.query("INSERT INTO sutra_inference.dispatch_claims(namespace,principal_pin,version,invocation_id,provider_id,profile_key,claim_token,input_bytes,output_tokens,estimated_cost_micros,state) VALUES($1,$2,$3,$4,$5,$6,$7::uuid,$8,$9,$10::bigint,'reserved')",[namespace,principalPin,version,id,provider,profileKey,token,bytes,tokens,String(cost)]);
    return true;
   });
   if(admitted)owned.set(key,{token,provider,profileKey,bytes,tokens,cost});return admitted;
  },
  async reconcile(identity,actual){return terminal(identity,'settled',actual);},
  async releaseUncontacted(identity){return terminal(identity,'not_contacted',null);}
 });
}
