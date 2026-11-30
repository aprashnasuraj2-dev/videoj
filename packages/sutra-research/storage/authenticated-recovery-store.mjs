// Bind owner selection to the authenticated session once at the host boundary.
// Callers never pass a tenant or owner into individual artifact operations.
export function bindAuthenticatedRecoveryStore({store,authenticator,handle}={}){
 if(!store||!['save','inspect','claim','discard','expire','migrate'].every(k=>typeof store[k]==='function')||typeof authenticator?.assertCurrent!=='function')throw Error('AUTHENTICATED_RECOVERY_CONFIG');
 const current=authenticator.assertCurrent.bind(authenticator);
 const methods=Object.fromEntries(['save','inspect','claim','discard','expire','migrate'].map(k=>[k,store[k].bind(store)]));
 function scoped(kind,arg,generation){
  if(!['save','claim'].includes(kind))return arg;
  if(!arg||typeof arg!=='object'||Array.isArray(arg)||![Object.prototype,null].includes(Object.getPrototypeOf(arg)))throw Error('AUTHENTICATED_RECOVERY_REQUEST');
  const out={};for(const key of Reflect.ownKeys(arg)){const d=Object.getOwnPropertyDescriptor(arg,key);if(typeof key!=='string'||!d?.enumerable||!Object.hasOwn(d,'value'))throw Error('AUTHENTICATED_RECOVERY_REQUEST');if(key!=='authorityGeneration')out[key]=d.value;}
  out.authorityGeneration=generation;return Object.freeze(out);
 }
 async function call(kind,arg){
  const before=await current(handle);
  const result=await methods[kind](before.principal,scoped(kind,arg,before.generation));
  const after=await current(handle);
  if(before.principalPin!==after.principalPin||before.generation!==after.generation)throw Error('AUTHENTICATED_RECOVERY_STALE');
  return result;
 }
 return Object.freeze({save:request=>call('save',request),inspect:pin=>call('inspect',pin),claim:request=>call('claim',request),discard:pin=>call('discard',pin),expire:()=>call('expire'),migrate:request=>call('migrate',request)});
}
