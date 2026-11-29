// Provider-independent reservation/reconciliation laboratory.
//
// This module tracks opaque profile IDs and resource ceilings only. It never sees
// provider credentials, never contacts a model, and never represents its counters
// as billed currency. Daily reservations are conservative: completion, failure,
// cancellation and unknown outcomes never refund admitted call/input/output
// ceilings. Unknown active leases hold concurrency until their logical expiry.
export class BudgetLedgerError extends Error{
 constructor(code){super('Budget ledger refused ('+code+').');this.name='BudgetLedgerError';this.code=code;}
}
const stop=code=>{throw new BudgetLedgerError(code);};
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const closed=(x,keys)=>{
 if(!plain(x))return false;
 const d=Object.getOwnPropertyDescriptors(x);
 if(Object.values(d).some(v=>typeof v.get==='function'||typeof v.set==='function'))return false;
 const own=Reflect.ownKeys(x);
 return own.length===keys.length&&own.every(k=>typeof k==='string'&&keys.includes(k));
};
const safe=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const profilePattern=/^[0-9a-f]{32}$/;
const providerPattern=/^[a-z][a-z0-9-]{0,31}$/;
const versionPattern=/^sha256:[a-f0-9]{64}$/;
const invocationPattern=/^call_[a-f0-9]{32}$/;
const MAX_INVESTIGATIONS=256;
const MAX_CALLS=10000,MAX_BYTES=1_000_000_000,MAX_TOKENS=100_000_000,MAX_CONCURRENT=100;
const MAX_REQUEST_BYTES=1_048_576,MAX_REQUEST_OUTPUT=8192,MAX_LEASE_TICKS=100000;
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');

function limits(value,global=null){
 if(!closed(value,['maxCalls','maxInputBytes','maxOutputTokens','maxConcurrent']))stop('LIMITS');
 const maxCalls=value.maxCalls,maxInputBytes=value.maxInputBytes,maxOutputTokens=value.maxOutputTokens,maxConcurrent=value.maxConcurrent;
 if(!safe(maxCalls,1,MAX_CALLS)||!safe(maxInputBytes,1,MAX_BYTES)||!safe(maxOutputTokens,1,MAX_TOKENS)||
  !safe(maxConcurrent,1,Math.min(MAX_CONCURRENT,maxCalls)))stop('LIMITS');
 if(global&&(maxCalls>global.maxCalls||maxInputBytes>global.maxInputBytes||maxOutputTokens>global.maxOutputTokens||maxConcurrent>global.maxConcurrent))stop('LIMITS');
 return Object.freeze({maxCalls,maxInputBytes,maxOutputTokens,maxConcurrent});
}
const blank=()=>({calls:0,inputBytes:0,outputTokens:0,actualInputBytes:0,actualOutputTokens:0,active:0,unknown:0});

export function createProviderBudgetLedger({global,profiles,providers=[],leaseTicks=45,randomBytes}={}){
 const globalLimits=limits(global);
 if(!Array.isArray(profiles)||profiles.length>8||!safe(leaseTicks,1,MAX_LEASE_TICKS))stop('CONFIG');
 const providerMap=new Map(),investigationMap=new Map(),profileMap=new Map();
 if(!Array.isArray(providers)||providers.length>8)stop('CONFIG');
 for(const item of providers){
  if(!closed(item,['providerId','limits'])||typeof item.providerId!=='string'||!providerPattern.test(item.providerId)||providerMap.has(item.providerId))stop('CONFIG');
  providerMap.set(item.providerId,{limits:limits(item.limits,globalLimits),used:blank()});
 }
 function profileEntry(item,code){
  const fields=providerMap.size?['profileId','limits','providerId']:['profileId','limits'];
  if(!closed(item,fields)||typeof item.profileId!=='string'||!profilePattern.test(item.profileId)||profileMap.has(item.profileId)||profileMap.size>=8||providerMap.size&&!providerMap.has(item.providerId))stop(code);
  return {limits:limits(item.limits,globalLimits),used:blank(),enabled:true,providerId:providerMap.size?item.providerId:null};
 }
 for(const item of profiles)profileMap.set(item.profileId,profileEntry(item,'CONFIG'));
 const fill=randomBytes??(length=>{
  if(!globalThis.crypto?.getRandomValues)stop('RANDOM');
  const bytes=new Uint8Array(length);globalThis.crypto.getRandomValues(bytes);return bytes;
 });
 if(typeof fill!=='function')stop('RANDOM');
 const used=blank(),leases=new Map(),invocations=new Set();let lastNow=-1,mutating=false;
 const exclusive=fn=>(...args)=>{if(mutating)stop('REENTRANT');mutating=true;try{return fn(...args);}finally{mutating=false;}};
 const invocationKey=(version,id)=>{
  if(typeof version!=='string'||!investigationMap.has(version)||typeof id!=='string'||!invocationPattern.test(id))stop('INVOCATION');
  return version+'/'+id;
 };

 const leaseId=()=>{
  for(let i=0;i<4;i++){
   const bytes=fill(16);if(!(bytes instanceof Uint8Array)||bytes.length!==16)stop('RANDOM');
   const id=hex(bytes);if(/^0+$/.test(id))stop('RANDOM');
   if(!leases.has(id))return id;
  }
  stop('RANDOM_COLLISION');
 };
 const getLease=id=>{
  if(typeof id!=='string'||!leases.has(id))stop('LEASE');
  return leases.get(id);
 };
 const buckets=lease=>[used,profileMap.get(lease.profileId).used,
  ...(lease.providerId?[providerMap.get(lease.providerId).used]:[]),
  ...(lease.investigationVersion?[investigationMap.get(lease.investigationVersion).used]:[])];
 const releaseActive=lease=>{
  if(!lease.active)return;
  lease.active=false;
  for(const bucket of buckets(lease)){bucket.active--;if(lease.unknown)bucket.unknown--;}
 };
 const prune=now=>{
  if(!safe(now,0,Number.MAX_SAFE_INTEGER)||now<lastNow)stop('CLOCK');
  lastNow=now;
  let expired=0;
  for(const lease of leases.values()){
   if(lease.active&&lease.expiresAt<=now){
    const wasUnknown=lease.unknown;releaseActive(lease);lease.state=wasUnknown?'unknown-expired':'lease-expired';expired++;
   }
  }
  return expired;
 };
 const publicUsed=x=>Object.freeze({...x});
 const publicLease=lease=>Object.freeze({
  leaseId:lease.id,profileId:lease.profileId,inputBytes:lease.inputBytes,maxOutputTokens:lease.outputTokens,
  reservedAt:lease.reservedAt,expiresAt:lease.expiresAt,state:lease.state,
  ...(lease.providerId?{providerId:lease.providerId}:{}),...(lease.investigationVersion?{investigationVersion:lease.investigationVersion}:{}),...(lease.invocationId?{invocationId:lease.invocationId}:{})
 });
 const canReserve=(bucket,limit,inputBytes,outputTokens)=>bucket.calls<limit.maxCalls&&
  bucket.inputBytes+inputBytes<=limit.maxInputBytes&&bucket.outputTokens+outputTokens<=limit.maxOutputTokens&&bucket.active<limit.maxConcurrent;

 const api={
  registerProfile(input){
   const entry=profileEntry(input,'PROFILE');
   profileMap.set(input.profileId,entry);
   return Object.freeze({profileId:input.profileId,enabled:true,limits:entry.limits,used:publicUsed(entry.used)});
  },
  disableProfile(profileId){
   const profile=profileMap.get(profileId);if(!profile)stop('PROFILE');
   profile.enabled=false;
   return Object.freeze({profileId,enabled:false,limits:profile.limits,used:publicUsed(profile.used)});
  },
  // A version may be registered repeatedly with identical limits, never reset,
  // loosened, deleted or reassigned. Omission reuses the existing policy.
  ensureInvestigation(version,requested){
   if(typeof version!=='string'||!versionPattern.test(version))stop('INVESTIGATION');
   const existing=investigationMap.get(version);
   if(existing){
    if(requested!==undefined){const checked=limits(requested,globalLimits);if(Object.keys(checked).some(k=>checked[k]!==existing.limits[k]))stop('INVESTIGATION_CONFLICT');}
    return Object.freeze({version,limits:existing.limits,used:publicUsed(existing.used)});
   }
   if(investigationMap.size>=MAX_INVESTIGATIONS)stop('INVESTIGATION_LIMIT');
   const entry={limits:requested===undefined?globalLimits:limits(requested,globalLimits),used:blank()};
   investigationMap.set(version,entry);
   return Object.freeze({version,limits:entry.limits,used:publicUsed(entry.used)});
  },
  hasDispatched(version,id){return invocations.has(invocationKey(version,id));},
  reserve({profileId,inputBytes,maxOutputTokens,now,investigationVersion,invocationId}={}){
   prune(now);
   const profile=profileMap.get(profileId);
   if(!profile||!safe(inputBytes,1,MAX_REQUEST_BYTES)||!safe(maxOutputTokens,1,MAX_REQUEST_OUTPUT))stop('REQUEST');
   if(!profile.enabled)stop('PROFILE_DISABLED');
   if(now>Number.MAX_SAFE_INTEGER-leaseTicks)stop('CLOCK');
   const provider=profile.providerId?providerMap.get(profile.providerId):null;
   const investigation=investigationVersion===undefined?null:investigationMap.get(investigationVersion);
   if(investigationVersion!==undefined&&!investigation)stop('INVESTIGATION');
   const key=invocationId===undefined?null:invocationKey(investigationVersion,invocationId);
   if(key!==null&&invocations.has(key))stop('DUPLICATE_DISPATCH');
   const scopes=[{used,limits:globalLimits},profile,...(provider?[provider]:[]),...(investigation?[investigation]:[])];
   if(scopes.some(s=>!canReserve(s.used,s.limits,inputBytes,maxOutputTokens)))stop('QUOTA');
   const id=leaseId(),lease={id,profileId,providerId:profile.providerId,investigationVersion,invocationId,inputBytes,outputTokens:maxOutputTokens,reservedAt:now,expiresAt:now+leaseTicks,state:'active',active:true,unknown:false,settlement:null};
   leases.set(id,lease);if(key!==null)invocations.add(key);
   for(const bucket of buckets(lease)){bucket.calls++;bucket.inputBytes+=inputBytes;bucket.outputTokens+=maxOutputTokens;bucket.active++;}
   return publicLease(lease);
  },
  markUnknown(id,{now}={}){
   prune(now);
   const lease=getLease(id);
   if(!lease.active){
    if(lease.state==='unknown-expired'||lease.state==='unknown')return publicLease(lease);
    // Expiry releases a logical slot, not evidence of a remote outcome.
    // A delayed failure can arrive after prune (including prune above).
    if(lease.state==='lease-expired'){lease.unknown=true;lease.state='unknown-expired';return publicLease(lease);}
    stop('LEASE_STATE');
   }
   if(!lease.unknown){lease.unknown=true;lease.state='unknown';for(const bucket of buckets(lease))bucket.unknown++;}
   return publicLease(lease);
  },
  settle(id,{actualInputBytes,actualOutputTokens,now}={}){
   prune(now);
   const lease=getLease(id);
   if(!safe(actualInputBytes,0,lease.inputBytes)||!safe(actualOutputTokens,0,lease.outputTokens))stop('USAGE');
   const next=Object.freeze({actualInputBytes,actualOutputTokens});
   if(lease.settlement){
    if(lease.settlement.actualInputBytes!==actualInputBytes||lease.settlement.actualOutputTokens!==actualOutputTokens)stop('SETTLEMENT_CONFLICT');
    return publicLease(lease);
   }
   lease.settlement=next;
   for(const bucket of buckets(lease)){bucket.actualInputBytes+=actualInputBytes;bucket.actualOutputTokens+=actualOutputTokens;}
   releaseActive(lease);lease.state='settled';
   return publicLease(lease);
  },
  abandonKnown(id,{now}={}){
   // Even a local cancellation or known provider failure does not refund daily
   // reservation here; this generic ledger lacks provider billing proof.
   prune(now);const lease=getLease(id);
   if(lease.settlement||!lease.active||lease.unknown)return publicLease(lease);
   releaseActive(lease);lease.state='closed-unreconciled';return publicLease(lease);
  },
  prune,
  snapshot(){
   // Outcome counts are retained after concurrency expiry; active unknown is
   // still the legacy used.unknown counter. Neither counter is billed currency.
   const outcomes={active:0,unknown:0,'lease-expired':0,'unknown-expired':0,'closed-unreconciled':0,settled:0};
   for(const lease of leases.values())outcomes[lease.state]++;
   return Object.freeze({
    outcomes:Object.freeze(outcomes),
    global:Object.freeze({limits:globalLimits,used:publicUsed(used)}),
    profiles:Object.freeze([...profileMap.entries()].map(([profileId,p])=>Object.freeze({profileId,enabled:p.enabled,limits:p.limits,used:publicUsed(p.used),...(p.providerId?{providerId:p.providerId}:{})}))),
    providerGroups:Object.freeze([...providerMap].map(([providerId,p])=>Object.freeze({providerId,limits:p.limits,used:publicUsed(p.used)}))),
    investigations:Object.freeze([...investigationMap].map(([version,p])=>Object.freeze({version,limits:p.limits,used:publicUsed(p.used)})))
   });
  },
  inspectLease(id){return publicLease(getLease(id));}
 };
 for(const key of ['registerProfile','disableProfile','ensureInvestigation','reserve','markUnknown','settle','abandonKnown','prune'])api[key]=exclusive(api[key]);
 return Object.freeze(api);
}
