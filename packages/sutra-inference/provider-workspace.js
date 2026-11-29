import {createEphemeralCredentialVault,CredentialVaultError} from './credential-vault.js';
import {createProviderBudgetLedger,BudgetLedgerError} from './budget-ledger.js';

// Provider-workspace laboratory: composes opaque ephemeral credentials with
// provider-independent reservations and an injected fake/trusted transport.
// There is no endpoint discovery, browser persistence, live provider connector
// or paid inference. A production BYOK relay/vault remains a later gate.
export class ProviderWorkspaceError extends Error{
 constructor(code){super('Provider workspace stopped ('+code+').');this.name='ProviderWorkspaceError';this.code=code;}
}
const stop=code=>{throw new ProviderWorkspaceError(code);};
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const closed=(x,keys)=>{
 if(!plain(x))return false;
 const d=Object.getOwnPropertyDescriptors(x);
 if(Object.values(d).some(v=>typeof v.get==='function'||typeof v.set==='function'))return false;
 const own=Reflect.ownKeys(x);
 return own.length===keys.length&&own.every(k=>typeof k==='string'&&keys.includes(k));
};
// Cancel local publication immediately; an uncooperative transport may still consume resources.
async function raceTransport(start,signal){
 if(signal?.aborted)stop('CANCELLED');
 if(!signal)return start();
 let cancel;const aborted=new Promise((_,reject)=>{cancel=()=>reject(new ProviderWorkspaceError('CANCELLED'));signal.addEventListener('abort',cancel,{once:true});});
 try{return await Promise.race([Promise.resolve().then(()=>{if(signal.aborted)stop('CANCELLED');return start();}),aborted]);}
 finally{signal.removeEventListener('abort',cancel);}
}
const modelPattern=/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,99}$/;
const capabilityPattern=/^[a-z][a-z0-9-]{0,31}(?:\.[a-z][a-z0-9-]{0,31}){1,3}$/;
const dense=x=>Array.isArray(x)&&Object.getPrototypeOf(x)===Array.prototype&&Reflect.ownKeys(x).length===x.length+1&&Array.from({length:x.length},(_,i)=>i).every(i=>{const d=Object.getOwnPropertyDescriptor(x,String(i));return d?.enumerable&&Object.hasOwn(d,'value');});
const capabilityList=(value,{allowEmpty=false}={})=>{
 if(!Array.isArray(value)||value.length>(allowEmpty?16:8)||!dense(value)||(!allowEmpty&&value.length<1)||value.some(x=>typeof x!=='string'||!capabilityPattern.test(x))||new Set(value).size!==value.length)stop('CAPABILITY');
 return Object.freeze([...value]);
};
function normalizeCapabilityCatalog(catalog){
 if(!Array.isArray(catalog)||catalog.length<1||catalog.length>8||!dense(catalog))stop('CONFIG');
 return catalog.map(entry=>{
  if(!plain(entry))stop('CONFIG');
  const descriptors=Object.getOwnPropertyDescriptors(entry),keys=Reflect.ownKeys(entry);
  if(keys.some(k=>typeof k!=='string')||!(keys.length===3||keys.length===4)||!['id','label','models'].every(k=>keys.includes(k))||keys.some(k=>!['id','label','models','capabilities'].includes(k))||Object.values(descriptors).some(d=>typeof d.get==='function'||typeof d.set==='function'||!d.enumerable||!Object.hasOwn(d,'value')))stop('CONFIG');
  const id=descriptors.id.value,label=descriptors.label.value,models=descriptors.models.value;
  if(!Array.isArray(models)||models.length<1||models.length>16||!dense(models))stop('CONFIG');
  const declared=Object.create(null);
  if(keys.includes('capabilities')){
   const raw=descriptors.capabilities.value;
   if(!plain(raw))stop('CAPABILITY');
   const names=Reflect.ownKeys(raw);
   if(names.length>models.length)stop('CAPABILITY');
   const d=Object.getOwnPropertyDescriptors(raw);
   if(names.some(k=>typeof k!=='string'||!d[k]?.enumerable||!Object.hasOwn(d[k],'value'))||Object.values(d).some(x=>typeof x.get==='function'||typeof x.set==='function')||!Array.isArray(models)||names.some(model=>!models.includes(model)))stop('CAPABILITY');
   for(const model of names)declared[model]=capabilityList(d[model].value,{allowEmpty:true});
  }
  return Object.freeze({vault:Object.freeze({id,label,models}),declared:Object.freeze(declared)});
 });
}

function sanitizeProviderValue(value,isSecret,{depth=0,budget={chars:0,nodes:0,fragments:[]}}={}){
 if(depth>12||++budget.nodes>512)stop('PROVIDER_RESULT');
 if(value===null||typeof value==='boolean')return value;
 if(typeof value==='number'){
  if(!Number.isFinite(value))stop('PROVIDER_RESULT');return value;
 }
 if(typeof value==='string'){
  budget.chars+=value.length;if(budget.chars>65536)stop('PROVIDER_RESULT');
  if(isSecret(value))stop('SECRET_ECHO');
  budget.fragments.push(value);
  return value;
 }
 if(Array.isArray(value)){
  if(value.length>128||Object.getPrototypeOf(value)!==Array.prototype||Reflect.ownKeys(value).length!==value.length+1)stop('PROVIDER_RESULT');
  const out=[];for(let i=0;i<value.length;i++){const d=Object.getOwnPropertyDescriptor(value,String(i));if(!d?.enumerable||!Object.hasOwn(d,'value'))stop('PROVIDER_RESULT');out.push(sanitizeProviderValue(d.value,isSecret,{depth:depth+1,budget}));}
  return Object.freeze(out);
 }
 if(!plain(value))stop('PROVIDER_RESULT');
 const descriptors=Object.getOwnPropertyDescriptors(value),keys=Reflect.ownKeys(value);
 if(keys.length>128||keys.some(k=>typeof k!=='string'||['__proto__','constructor','prototype'].includes(k))||Object.values(descriptors).some(d=>!d.enumerable||!Object.hasOwn(d,'value')))stop('PROVIDER_RESULT');
 const out=Object.create(null);
 for(const key of keys){
  budget.chars+=key.length;if(budget.chars>65536)stop('PROVIDER_RESULT');
  if(isSecret(key))stop('SECRET_ECHO');
  out[key]=sanitizeProviderValue(descriptors[key].value,isSecret,{depth:depth+1,budget});
 }
 return Object.freeze(out);
}

export function createProviderWorkspace({catalog,globalLimits,defaultProfileLimits,providerLimits=[],dispatchGuard,dispatchReconcile,dispatchRelease,resourceAuthority,leaseTicks=45000,randomBytes,transports=[],clock=()=>Math.floor(globalThis.performance?.now()??Date.now())}={}){
 if(dispatchGuard!==undefined&&typeof dispatchGuard!=='function'||dispatchReconcile!==undefined&&(typeof dispatchReconcile!=='function'||!dispatchGuard)||dispatchRelease!==undefined&&(typeof dispatchRelease!=='function'||!dispatchGuard))stop('CONFIG');
 const resourceMethods=['reserve','assertActive','markUnknown','settle','releaseBeforeEffect'];
 if(resourceAuthority!==undefined){const d=resourceAuthority&&typeof resourceAuthority==='object'?Object.getOwnPropertyDescriptors(resourceAuthority):null;if(!d||resourceMethods.some(k=>typeof d[k]?.value!=='function'))stop('CONFIG');}
 const normalizedCatalog=normalizeCapabilityCatalog(catalog);
 const vault=createEphemeralCredentialVault({catalog:normalizedCatalog.map(x=>x.vault),randomBytes});
 const capabilitiesByProvider=new Map(normalizedCatalog.map(x=>[x.vault.id,x.declared]));
 if(!Array.isArray(providerLimits)||providerLimits.length>vault.providers.length||!dense(providerLimits))stop('CONFIG');
 const configured=new Map();
 for(const row of providerLimits){
  if(!closed(row,['providerId','limits'])||!vault.providers.some(p=>p.id===row.providerId)||configured.has(row.providerId))stop('CONFIG');
  configured.set(row.providerId,row.limits);
 }
 const ledger=createProviderBudgetLedger({global:globalLimits,profiles:[],providers:vault.providers.map(p=>({providerId:p.id,limits:configured.has(p.id)?configured.get(p.id):globalLimits})),leaseTicks,randomBytes});
 if(!plain(defaultProfileLimits)||!Array.isArray(transports)||transports.length>vault.providers.length||typeof clock!=='function')stop('CONFIG');
 const providerIds=new Set(vault.providers.map(p=>p.id)),transportById=new Map();
 for(const entry of transports){
  if(!closed(entry,['providerId','send'])||!providerIds.has(entry.providerId)||transportById.has(entry.providerId)||typeof entry.send!=='function')stop('CONFIG');
  transportById.set(entry.providerId,entry.send);
 }

 const profileMeta=handle=>{
  try{return vault.describe(handle);}catch(error){if(error instanceof CredentialVaultError)stop('HANDLE');throw error;}
 };
 const budgetRow=profileId=>ledger.snapshot().profiles.find(row=>row.profileId===profileId);
 // Use a completion-time reading, not the reservation timestamp. Parallel
 // dispatch may have advanced the ledger while an earlier request is pending.
 let lastTick=-1;
 const readClock=()=>{const now=clock();if(!Number.isSafeInteger(now)||now<0||now<lastTick)stop('CLOCK');lastTick=now;return now;};
 const admitOperation=operation=>{
  const budget={chars:0,nodes:0,fragments:[]};
  const checked=sanitizeProviderValue(operation,vault.containsSecret,{budget});
  // Deliberately conservative: concatenate bounded string leaves in traversal
  // order to catch split canaries. May refuse unrelated fragments that happen
  // to form a secret. Does not claim detection across requests or reordered data.
  if(budget.fragments.length>1&&vault.containsSecret(budget.fragments.join('')))stop('SECRET_ECHO');
  return checked;
 };
 const negotiateCapabilities=input=>{
  if(!closed(input,['handle','model','required']))stop('CAPABILITY');
  const profile=profileMeta(input.handle),model=input.model,required=capabilityList(input.required);
  if(typeof model!=='string'||!modelPattern.test(model)||!profile.models.includes(model))stop('MODEL');
  const declared=capabilitiesByProvider.get(profile.providerId)?.[model]??Object.freeze([]);
  if(required.some(x=>!declared.includes(x)))stop('CAPABILITY_MISSING');
  // Match PR #65's full exported-record canary boundary, including the model.
  // Local declaration matching must not disclose any live credential.
  admitOperation({model,required,declared});
  return Object.freeze({version:'sutra-model-capabilities/v1',profileId:profile.profileId,providerId:profile.providerId,model,required,declared,authority:'HOST_DECLARED_UNVERIFIED'});
 };
 // All live credentials participate in the canary check. A credential-set
 // change during a dispatch invalidates that request's publication boundary.
 // Do not retain removed credential bytes merely to detect subsequent echoes.
 let profileSetToken=Symbol('credential-set');

 return Object.freeze({
  mode:'provider-workspace-laboratory',
  dispatchPolicy:dispatchGuard?'HOST_GUARDED':'IN_PROCESS',
  providers:vault.providers,
  addProfile(input={}){
   if(!plain(input))stop('PROFILE');
   const keys=Reflect.ownKeys(input),descriptors=Object.getOwnPropertyDescriptors(input);
   if(keys.some(k=>typeof k!=='string')||!(keys.length===3||keys.length===4)||
    !['providerId','label','credential'].every(k=>keys.includes(k))||
    keys.some(k=>!['providerId','label','credential','limits'].includes(k))||
    Object.values(descriptors).some(d=>typeof d.get==='function'||typeof d.set==='function'))stop('PROFILE');
   const providerId=descriptors.providerId.value,label=descriptors.label.value,credential=descriptors.credential.value;
   if(typeof credential==='string'&&credential.length>=8&&[...capabilitiesByProvider.values()].some(declared=>Object.values(declared).some(tokens=>tokens.some(token=>token.includes(credential)))))stop('PROFILE');
   const profileLimits=keys.includes('limits')?descriptors.limits.value:defaultProfileLimits;
   if(typeof credential==='string'&&credential.length>=8&&ledger.snapshot().investigations.some(i=>i.version.includes(credential)))stop('PROFILE');
   let added;
   try{
    added=vault.addProfile({providerId,label,credential});
    ledger.registerProfile({profileId:added.profile.profileId,providerId,limits:profileLimits});
    profileSetToken=Symbol('credential-set');
    return Object.freeze({handle:added.handle,profile:added.profile,budget:budgetRow(added.profile.profileId)});
   }catch(error){
    if(added){try{vault.remove(added.handle);}catch{}}
    if(error instanceof CredentialVaultError||error instanceof BudgetLedgerError)stop('PROFILE');
    throw error;
   }
  },
  removeProfile(handle){
   const profile=profileMeta(handle);
   let budget;try{budget=ledger.disableProfile(profile.profileId);}catch(error){if(error instanceof BudgetLedgerError)stop('PROFILE');throw error;}
   vault.remove(handle);
   profileSetToken=Symbol('credential-set');
   return Object.freeze({profile,budget});
  },
  list(){
   const snapshot=ledger.snapshot();
   return Object.freeze(vault.list().map(profile=>Object.freeze({
    ...profile,budget:snapshot.profiles.find(row=>row.profileId===profile.profileId)
   })));
  },
  // Host-only proof of opaque handle identity; no credential is exposed.
  describeRoute(handle){return profileMeta(handle);},
  budgetSnapshot(){return ledger.snapshot();},
  ensureInvestigation(version,requested){
   admitOperation(version);
   try{return ledger.ensureInvestigation(version,requested);}catch(e){if(e instanceof BudgetLedgerError)stop(e.code);throw e;}
  },
  hasDispatched(version,invocationId){
   admitOperation({version,invocationId});
   try{return ledger.hasDispatched(version,invocationId);}catch(e){if(e instanceof BudgetLedgerError)stop(e.code);throw e;}
  },
  // Trusted scheduler hint only. Actual reservations remain authoritative.
  dispatchCapacity(){ledger.prune(readClock());return ledger.snapshot();},
  // Trusted adapter pre-encoding check, before escaping or serializing data.
  admitOperation,
  // Local declaration matching only: no provider discovery, credential release,
  // budget reservation or performance/truth claim occurs here.
  negotiateCapabilities,
  // A host-held fence spans downstream decoding and asynchronous computation.
  // It captures only an opaque generation, never a credential or handle.
  capturePublicationFence(){const observed=profileSetToken;return ()=>{if(observed!==profileSetToken)stop('PROFILE_SET_CHANGED');};},
  async execute(input={}, {signal,investigationVersion,invocationId,assertDispatchCurrent=()=>{},beforeDispatch=async()=>{}}={}){
   if(signal?.aborted)stop('CANCELLED');
   if(typeof assertDispatchCurrent!=='function'||typeof beforeDispatch!=='function')stop('REQUEST');
   if((dispatchGuard||resourceAuthority)&&(investigationVersion===undefined||invocationId===undefined))stop('INVOCATION');
   assertDispatchCurrent();
   if(!closed(input,['handle','model','inputBytes','maxOutputTokens','operation']))stop('REQUEST');
   const {handle,model,inputBytes,maxOutputTokens,operation}=input;
   const profile=profileMeta(handle);
   if(typeof model!=='string'||!modelPattern.test(model)||!profile.models.includes(model))stop('MODEL');
   const transport=transportById.get(profile.providerId);if(typeof transport!=='function')stop('TRANSPORT');
   if(investigationVersion!==undefined)admitOperation(investigationVersion);
   if(invocationId!==undefined)admitOperation(invocationId);
   const checkedOperation=admitOperation(operation),observedProfileSet=profileSetToken;
   let lease;
   try{lease=ledger.reserve({profileId:profile.profileId,inputBytes,maxOutputTokens,now:readClock(),investigationVersion,invocationId});}
   catch(error){if(error instanceof BudgetLedgerError)stop(['PROFILE_DISABLED','DUPLICATE_DISPATCH','INVOCATION'].includes(error.code)?error.code:'BUDGET');throw error;}
   let contacted=false,guardClaimed=false,sharedLease=null;
   const checkDispatch=()=>{
    if(signal?.aborted)stop('CANCELLED');
    if(observedProfileSet!==profileSetToken)stop('PROFILE_SET_CHANGED');
    assertDispatchCurrent();vault.describe(handle);
   };
   try{
    if(resourceAuthority){
     if(typeof invocationId!=='string'||!/^call_[a-f0-9]{32}$/.test(invocationId))stop('INVOCATION');
     try{sharedLease=resourceAuthority.reserve({providerId:profile.providerId,investigationId:investigationVersion,operationId:'op_'+invocationId.slice(5),inputBytes,maxOutputTokens});}
     catch(e){if(e?.code==='QUOTA')stop('BUDGET');if(e?.code==='OUTCOME_UNKNOWN')stop('OUTCOME_UNKNOWN');if(e?.code==='DUPLICATE_OPERATION')stop('DUPLICATE_DISPATCH');stop('RESOURCE_AUTHORITY');}
    }
    if(dispatchGuard){
     checkDispatch();
     let admitted;
     try{admitted=await raceTransport(()=>dispatchGuard(Object.freeze({version:investigationVersion,invocationId}),Object.freeze({providerId:profile.providerId,profileId:profile.profileId,inputBytes,maxOutputTokens})),signal);}
     catch(e){if(e instanceof ProviderWorkspaceError)throw e;stop('DISPATCH_GUARD_UNKNOWN');}
     if(admitted===false)stop('DUPLICATE_DISPATCH');
     if(admitted!==true)stop('DISPATCH_GUARD_UNKNOWN');guardClaimed=true;
    }
    checkDispatch();
    const raw=await raceTransport(()=>{
     checkDispatch();
     // Never release credentials with an expired reservation.
     ledger.prune(readClock());
     if(ledger.inspectLease(lease.leaseId).state!=='active')stop('LEASE_EXPIRED');
     if(sharedLease){try{resourceAuthority.assertActive(sharedLease.leaseId);}catch{stop('RESOURCE_LEASE_INACTIVE');}}
     return vault.use(handle,profile.providerId,(secret,meta)=>Promise.resolve().then(()=>beforeDispatch()).then(()=>{
      checkDispatch();contacted=true;
      return transport(Object.freeze({providerId:meta.providerId,model,credential:secret,leaseId:lease.leaseId,operation:checkedOperation}),{signal});
     }));
    },signal);
    if(signal?.aborted)stop('CANCELLED');
    // A removed profile may not publish a late result. No asynchronous gap
    // between the handle check, all-profile canary scan, settlement and return.
    vault.describe(handle);
    if(observedProfileSet!==profileSetToken)stop('PROFILE_SET_CHANGED');
    // A host authority may be revoked without aborting the transport signal.
    assertDispatchCurrent();
    if(!closed(raw,['actualInputBytes','actualOutputTokens','value']))stop('PROVIDER_RESULT');
    const value=admitOperation(raw.value);
    try{ledger.settle(lease.leaseId,{actualInputBytes:raw.actualInputBytes,actualOutputTokens:raw.actualOutputTokens,now:readClock()});}
    catch(error){if(error instanceof BudgetLedgerError)stop('USAGE');throw error;}
    if(sharedLease){try{resourceAuthority.settle(sharedLease.leaseId);}catch{stop('RESOURCE_RECONCILE_UNKNOWN');}}
    if(dispatchReconcile&&guardClaimed){
     try{await raceTransport(()=>dispatchReconcile(Object.freeze({version:investigationVersion,invocationId}),Object.freeze({actualInputBytes:raw.actualInputBytes,actualOutputTokens:raw.actualOutputTokens})),signal);}
     catch{stop('DISPATCH_RECONCILE_UNKNOWN');}
     checkDispatch();
    }
    return Object.freeze({profile,model,lease:ledger.inspectLease(lease.leaseId),value});
   }catch(error){
    try{let now;try{now=readClock();}catch{now=lastTick;}if(contacted)ledger.markUnknown(lease.leaseId,{now});else ledger.abandonKnown(lease.leaseId,{now});}catch{}
    if(sharedLease){try{if(contacted)resourceAuthority.markUnknown(sharedLease.leaseId);else resourceAuthority.releaseBeforeEffect(sharedLease.leaseId);}catch{}}
    // Only the local host knows whether it entered the actual transport
    // callback. Release the durable active slot after an acknowledged claim
    // only when that callback never began. Do not refund the reservation.
    if(guardClaimed&&!contacted&&dispatchRelease){
     try{await raceTransport(()=>dispatchRelease(Object.freeze({version:investigationVersion,invocationId})),AbortSignal.timeout(1000));}catch{/* uncertain local release: retain conservative state */}
    }
    if(error instanceof ProviderWorkspaceError)throw error;
    stop(contacted?'PROVIDER_UNKNOWN':'DISPATCH_REFUSED');
   }
  }
 });
}
