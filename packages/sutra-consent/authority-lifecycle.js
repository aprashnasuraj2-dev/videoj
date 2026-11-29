// Durable authority-generation metadata with process-local execution capabilities.
// Persisted state contains no credential, approval, consent decision or executable grant.
export class AuthorityLifecycleError extends Error{
 constructor(code){super('Authority lifecycle refused ('+code+').');this.name='AuthorityLifecycleError';this.code=code;}
}
const fail=code=>{throw new AuthorityLifecycleError(code);};
const VERSION='sutra-authority-generation/v1';
const PIN=/^sha256:[a-f0-9]{64}$/;
const PURPOSE=/^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const closed=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x))&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value');});
function persistent(input){
 if(input===undefined)return Object.freeze({version:VERSION,generation:1});
 if(!closed(input,['version','generation'])||input.version!==VERSION||!int(input.generation,1,2147483647))fail('STATE');
 return Object.freeze({version:VERSION,generation:input.generation});
}
export function createAuthorityLifecycle({persisted,minimumGeneration=1,now=Date.now,maxLifetimeMs=300000,maxActiveCapabilities=4096}={}){
 if(!int(minimumGeneration,1,2147483647)||typeof now!=='function'||!int(maxLifetimeMs,1,3600000)||!int(maxActiveCapabilities,1,4096))fail('CONFIG');
 let state=persistent(persisted);if(state.generation<minimumGeneration)fail('ROLLBACK');
 let root=new AbortController();
 const entries=new WeakMap(),issued=new Set();let lastNow=-1,busy=false;
 const exclusive=fn=>(...args)=>{if(busy)fail('REENTRANT');busy=true;try{return fn(...args);}finally{busy=false;}};
 const readNow=()=>{const value=now();if(!int(value,0,Number.MAX_SAFE_INTEGER)||value<lastNow)fail('CLOCK');lastNow=value;return value;};
 function expire(cap,entry){entry.expired=true;issued.delete(cap);entry.local.abort();}
 function pruneAt(current){let removed=0;for(const cap of issued){const entry=entries.get(cap);if(current>=entry.expiresAt){expire(cap,entry);removed++;}}return removed;}
 function prune(){return pruneAt(readNow());}
 const expose=entry=>Object.freeze({kind:'sutra-authority-capability-v1',generation:entry.generation,purpose:entry.purpose,binding:entry.binding,expiresAt:entry.expiresAt,signal:entry.signal});
 function issue({purpose,binding,expiresAt}={}){
  const current=readNow();
  if(typeof purpose!=='string'||!PURPOSE.test(purpose)||typeof binding!=='string'||!PIN.test(binding)||!int(expiresAt,current+1,Math.min(Number.MAX_SAFE_INTEGER,current+maxLifetimeMs)))fail('GRANT');
  pruneAt(current);if(issued.size>=maxActiveCapabilities)fail('CAPABILITY_LIMIT');
  const local=new AbortController(),signal=AbortSignal.any([root.signal,local.signal]);
  const entry={generation:state.generation,purpose,binding,expiresAt,local,signal,revoked:false};
  const capability=expose(entry);entries.set(capability,entry);issued.add(capability);return capability;
 }
 function assertCurrent(capability,{purpose,binding}={}){
  const entry=entries.get(capability);if(!entry)fail('CAPABILITY');
  if(entry.expired)fail('EXPIRED');
  if(entry.revoked||entry.signal.aborted)fail('REVOKED');
  if(entry.generation!==state.generation)fail('STALE_GENERATION');
  if(readNow()>=entry.expiresAt){expire(capability,entry);fail('EXPIRED');}
  if(purpose!==undefined&&(typeof purpose!=='string'||purpose!==entry.purpose))fail('PURPOSE');
  if(binding!==undefined&&(typeof binding!=='string'||binding!==entry.binding))fail('BINDING');
  return Object.freeze({generation:entry.generation,purpose:entry.purpose,binding:entry.binding,expiresAt:entry.expiresAt});
 }
 function revoke(capability){
  const entry=entries.get(capability);if(!entry)fail('CAPABILITY');
  if(!entry.revoked){entry.revoked=true;entry.local.abort();issued.delete(capability);}return true;
 }
 function rotate(){
  if(state.generation===2147483647)fail('GENERATION_LIMIT');
  const previous=root;state=Object.freeze({version:VERSION,generation:state.generation+1});root=new AbortController();previous.abort();issued.clear();return snapshot();
 }
 function snapshot(){return Object.freeze({version:VERSION,generation:state.generation});}
 function clear(){const previous=root;root=new AbortController();previous.abort();for(const cap of issued){const e=entries.get(cap);if(e)e.revoked=true;}issued.clear();}
 return Object.freeze({issue:exclusive(issue),assertCurrent:exclusive(assertCurrent),revoke:exclusive(revoke),rotate:exclusive(rotate),snapshot,clear:exclusive(clear),prune:exclusive(prune),get generation(){return state.generation;}});
}
export const AUTHORITY_STATE_VERSION=VERSION;
