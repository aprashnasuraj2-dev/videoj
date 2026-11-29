// Node host boundary. Independently hosted witness and retained trusted view are
// prerequisites. This is not distributed atomic dispatch or remote cancellation.
import {createHash} from 'node:crypto';
import {createAuthorityLifecycle} from '../sutra-consent/authority-lifecycle.js';
import {pinConsentInspector,normalizeContact,normalizeDisclosureIntent} from '../sutra-consent/index.js';
const fail=code=>{throw Object.assign(Error('Witnessed authority refused ('+code+').'),{code});};
const pin=x=>typeof x==='string'&&/^sha256:[a-f0-9]{64}$/.test(x);
const MAX=2147483647;
const hash=x=>'sha256:'+createHash('sha256').update(x).digest('hex');
export function authorityGenerationPin(principalPin,generation){
 if(!pin(principalPin)||!Number.isSafeInteger(generation)||generation<1||generation>MAX)fail('IDENTITY');
 return hash(JSON.stringify(['sutra-authority-generation-head/v1',principalPin,generation]));
}
export async function openWitnessedAuthority({principalPin,witness,trustedView,now=Date.now,maxLifetimeMs=300000}={}){
 if(!pin(principalPin)||!witness||!['verifyTrusted','attest','advance'].every(k=>typeof witness[k]==='function'))fail('CONFIG');
 const verify=witness.verifyTrusted.bind(witness),attest=witness.attest.bind(witness),advance=witness.advance.bind(witness);
 const genesis=authorityGenerationPin(principalPin,1);
 function checked(view){const v=verify(view);if(v.genesisPin!==genesis||!Number.isSafeInteger(v.sequence)||v.sequence<0||v.sequence>=MAX||v.headPin!==authorityGenerationPin(principalPin,v.sequence+1))fail('WITNESS_IDENTITY');return v;}
 const same=(a,b)=>a.sequence===b.sequence&&a.headPin===b.headPin&&a.viewPin===b.viewPin;
 let anchor=checked(trustedView),live=checked(await attest());
 if(!same(anchor,live))fail('STALE_ANCHOR');
 let local=createAuthorityLifecycle({persisted:{version:'sutra-authority-generation/v1',generation:anchor.sequence+1},minimumGeneration:anchor.sequence+1,now,maxLifetimeMs});
 let mode='ready',busy=false,pending=null;
 const ensureReady=()=>{if(mode!=='ready')fail('AUTHORITY_BLOCKED');};
 const stop=()=>{mode='blocked';local.clear();};
 async function fresh(){
  ensureReady();let v;
  try{v=checked(await attest());}catch{stop();fail('WITNESS_UNAVAILABLE');}
  if(mode!=='ready')fail('AUTHORITY_BLOCKED');
  if(!same(v,anchor)){stop();fail('STALE_ANCHOR');}
  return v;
 }
 async function exclusive(fn){if(busy)fail('BUSY');busy=true;try{return await fn();}finally{busy=false;}}
 const snapshot=()=>Object.freeze({principalPin,generation:anchor.sequence+1,mode,trustedView:anchor});
 function acceptNext(v){
  const next=checked(v);
  if(!pending||next.sequence!==pending.before.sequence+1||next.headPin!==pending.nextPin)fail('ADVANCE_VIEW');
  anchor=next;pending=null;local=createAuthorityLifecycle({persisted:{version:'sutra-authority-generation/v1',generation:anchor.sequence+1},minimumGeneration:anchor.sequence+1,now,maxLifetimeMs});mode='ready';return snapshot();
 }
 async function rotate(){return exclusive(async()=>{
  await fresh();if(anchor.sequence+1>=MAX)fail('GENERATION_LIMIT');
  pending={before:anchor,nextPin:authorityGenerationPin(principalPin,anchor.sequence+2)};
  mode='rotating';local.clear();
  try{return acceptNext(await advance(pending.before.headPin,pending.nextPin));}catch{mode='blocked';fail('ADVANCE_AMBIGUOUS');}
 });}
 async function reconcile(){return exclusive(async()=>{
  if(mode!=='blocked'||!pending)fail('NO_PENDING_ADVANCE');
  const v=checked(await attest());
  if(v.sequence===pending.before.sequence+1&&v.headPin===pending.nextPin)return acceptNext(v);
  // No automatic retry: an unobserved transition requires an independently
  // reviewed recovery operation. The old capability set stays revoked.
  fail('ADVANCE_UNRESOLVED');
 });}
 async function assertCurrent(cap,expected={}){
  ensureReady();local.assertCurrent(cap,expected);await fresh();ensureReady();return local.assertCurrent(cap,expected);
 }
 async function issue(request){return exclusive(async()=>{await fresh();return local.issue(request);});}
 async function perform(cap,effect,{signal,purpose,binding}={}){
  if(typeof effect!=='function')fail('EFFECT');const expected={purpose,binding};
  await assertCurrent(cap,expected);
  const active=signal?AbortSignal.any([signal,cap.signal]):cap.signal;
  if(active.aborted)fail('CANCELLED');
  let interrupt;
  const aborted=new Promise((_,reject)=>{interrupt=()=>reject(Object.assign(Error('Witnessed authority cancelled.'),{code:'CANCELLED'}));active.addEventListener('abort',interrupt,{once:true});});
  try{
   const value=await Promise.race([Promise.resolve().then(()=>{if(active.aborted)fail('CANCELLED');local.assertCurrent(cap,expected);return effect(active);}),aborted]);
   await assertCurrent(cap,expected);if(active.aborted)fail('CANCELLED');return value;
  }finally{active.removeEventListener('abort',interrupt);}
 }
 return Object.freeze({snapshot,issue,assertCurrent,perform,rotate,reconcile,revoke(cap){return local.revoke(cap);},close(){stop();pending=null;}});
}
// Host chooses the opaque cap for the exact independently pinned intent. Consent
// alone cannot bypass the witness generation. No credentials or grants persist.
export function witnessedIntentPin(input,kind='contact'){
 const normalized=kind==='contact'?normalizeContact(input):kind==='disclosure'?normalizeDisclosureIntent(input):fail('INTENT_KIND');
 const canonical={...normalized,...(normalized.preview?{preview:Object.fromEntries(normalized.disclosure.map(label=>[label,normalized.preview[label]]))}:{})};
 return hash(JSON.stringify(['sutra-witnessed-consent-intent/v1',kind,canonical]));
}
export function bindWitnessedConsent({authority,capability,inspector,purpose,binding,intentKind='contact'}={}){
 const pinned=pinConsentInspector(inspector);
 if(!authority||typeof authority.perform!=='function'||!pin(binding)||typeof purpose!=='string'||!['contact','disclosure'].includes(intentKind))fail('CONFIG');
 return Object.freeze({perform(input,effect,{signal,...options}={}){
  if(typeof effect!=='function')fail('EFFECT');
  const normalized=intentKind==='contact'?normalizeContact(input):normalizeDisclosureIntent(input);
  if(witnessedIntentPin(normalized,intentKind)!==binding)fail('INTENT_BINDING');
  return authority.perform(capability,active=>pinned.perform(normalized,(intent,approvedSignal)=>{
   if(witnessedIntentPin(intent,intentKind)!==binding)fail('INTENT_BINDING');
   return authority.perform(capability,inner=>effect(intent,inner),{signal:approvedSignal?AbortSignal.any([active,approvedSignal]):active,purpose,binding});
  },{...options,signal:active}),{signal,purpose,binding});
 }});
}
