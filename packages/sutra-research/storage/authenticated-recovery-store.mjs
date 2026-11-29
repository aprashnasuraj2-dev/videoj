// Bind owner selection to the authenticated session once at the host boundary.
// Callers never pass a tenant or owner into individual artifact operations.
export function bindAuthenticatedRecoveryStore({store,authenticator,handle}={}){
 if(!store||!['save','inspect','claim','discard','expire','migrate'].every(k=>typeof store[k]==='function')||typeof authenticator?.assertCurrent!=='function')throw Error('AUTHENTICATED_RECOVERY_CONFIG');
 const current=authenticator.assertCurrent.bind(authenticator);
 const methods=Object.fromEntries(['save','inspect','claim','discard','expire','migrate'].map(k=>[k,store[k].bind(store)]));
 async function call(kind,arg){
  const before=await current(handle);
  const result=await methods[kind](before.principal,arg);
  const after=await current(handle);
  if(before.principalPin!==after.principalPin||before.generation!==after.generation)throw Error('AUTHENTICATED_RECOVERY_STALE');
  return result;
 }
 return Object.freeze({save:request=>call('save',request),inspect:pin=>call('inspect',pin),claim:request=>call('claim',request),discard:pin=>call('discard',pin),expire:()=>call('expire'),migrate:request=>call('migrate',request)});
}
