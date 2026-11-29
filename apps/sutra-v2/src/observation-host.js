// Optional trusted embedding capability. The browser independently verifies the
// challenged Ed25519 receipt against separately enrolled public keys. It never
// calls an observation endpoint, adopts evidence or executes a terminal decision.
import {casePin} from '../../../packages/sutra-knowledge/pinned-investigation.js';
import {parseUniqueJson} from '../../../packages/sutra-consent/strict-json.js';
import {replaySourceBoundAcquisitionPath} from '../../../packages/sutra-knowledge/acquisition-path.js';
import {selectedSpan} from '../../../packages/sutra-knowledge/reviewed-draft.js';
const fail=c=>{throw Error('OBSERVATION_HOST_'+c);};
const PIN=/^sha256:[a-f0-9]{64}$/,ID=/^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
const closed=(x,k)=>x&&typeof x==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(x))&&Reflect.ownKeys(x).length===k.length&&k.every(n=>{const d=Object.getOwnPropertyDescriptor(x,n);return d?.enumerable&&Object.hasOwn(d,'value');});
function b64(s){if(typeof s!=='string'||!/^[A-Za-z0-9_-]+$/.test(s))fail('BASE64');return Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));}
function bounded(x){
 let count=0,chars=0;const stack=new Set();
 function clone(v,depth){
  if(depth>12||++count>4096)fail('DATA');
  if(v===null||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v))return v;
  if(typeof v==='string'){chars+=v.length;if(chars>262144)fail('SIZE');return v;}
  if(!v||typeof v!=='object'||stack.has(v))fail('DATA');
  const array=Array.isArray(v),proto=Object.getPrototypeOf(v);if(array?proto!==Array.prototype:![Object.prototype,null].includes(proto))fail('DATA');
  stack.add(v);const out=array?[]:Object.create(null);
  for(const k of Reflect.ownKeys(v)){
   if(array&&k==='length')continue;
   const d=Object.getOwnPropertyDescriptor(v,k);
   if(typeof k!=='string'||!d?.enumerable||!Object.hasOwn(d,'value')||['__proto__','constructor','prototype'].includes(k)||array&&!/^(0|[1-9][0-9]*)$/.test(k))fail('DATA');
   out[k]=clone(d.value,depth+1);
  }
  if(array&&Object.keys(out).length!==v.length)fail('DATA');stack.delete(v);return out;
 }
 const text=JSON.stringify(clone(x,0));if(new TextEncoder().encode(text).length>262144)fail('SIZE');return parseUniqueJson(text,{maxChars:262144,maxDepth:12});
}
async function validatePrepared(prepared,context,contextPin,trustedKeys){
 const p=prepared.plan;
 if(!closed(prepared,['plan','planPin'])||!closed(p,['schema','sequence','contextPin','versionPin','policyPin','tracePin','expiresAt','intent','trustedKeys','authority'])||await casePin(JSON.stringify(p))!==prepared.planPin||p.schema!=='sutra-workspace-observation/v1'||p.authority!=='NONE'||p.contextPin!==contextPin||p.versionPin!==context.versionPin||p.policyPin!==context.policyPin||p.tracePin!==context.tracePin||!Number.isSafeInteger(p.sequence)||p.sequence<1||!Number.isSafeInteger(p.expiresAt)||Date.now()>=p.expiresAt||JSON.stringify(p.trustedKeys)!==JSON.stringify(trustedKeys))fail('PLAN');
 const i=p.intent,q=i?.preview;
 if(!closed(i,['operation','destination','purpose','disclosure','planPin','preview','scopeOptions'])||!closed(q,['version','challenge','actionId','sourceId'])||q.version!=='1'||!/^[A-Za-z0-9_-]{43}$/.test(q.challenge)||i.operation!=='observation_acquisition'||JSON.stringify(i.disclosure)!==JSON.stringify(['version','challenge','actionId','sourceId'])||JSON.stringify(i.scopeOptions)!==JSON.stringify(['once']))fail('INTENT');
 const wireBody=JSON.stringify({version:1,challenge:q.challenge,actionId:q.actionId,sourceId:q.sourceId});
 if(i.planPin!==await casePin(JSON.stringify({schema:'sutra-observation-contact/v1',endpoint:i.destination,body:wireBody})))fail('CONTACT_PIN');
 const path=await replaySourceBoundAcquisitionPath(context),policy=parseUniqueJson(context.policyText,{maxChars:262144,maxDepth:12}),action=policy.actions.find(a=>a.id===path.path.nextAction);
 if(!action||q.actionId!==action.id||q.sourceId!==action.sourceId)fail('ACTION');return p;
}
export async function verifyWorkspaceObservation({response,prepared,context,contextPin,trustedKeys}){
 response=bounded(response);prepared=bounded(prepared);
 const p=await validatePrepared(prepared,context,contextPin,trustedKeys);
 if(!closed(response,['status','plan','planPin','receiptText','receiptPin','authority'])||response.status!=='OBSERVED'||response.authority!=='NONE'||response.planPin!==prepared.planPin||JSON.stringify(response.plan)!==JSON.stringify(p)||typeof response.receiptText!=='string'||new TextEncoder().encode(response.receiptText).length>131072||!PIN.test(response.receiptPin)||await casePin(response.receiptText)!==response.receiptPin)fail('RESPONSE');
 const receipt=parseUniqueJson(response.receiptText,{maxChars:131072,maxDepth:6});
 if(!closed(receipt,['version','keyId','bodyText','bodyPin','signature'])||receipt.version!=='sutra-authenticated-observation/v1'||!ID.test(receipt.keyId)||!PIN.test(receipt.bodyPin)||typeof receipt.bodyText!=='string'||await casePin(receipt.bodyText)!==receipt.bodyPin)fail('RECEIPT');
 const trusted=trustedKeys.find(x=>x.keyId===receipt.keyId);if(!trusted)fail('SIGNER');
 const keyBytes=Uint8Array.from(atob(trusted.publicKey.replace('-----BEGIN PUBLIC KEY-----','').replace('-----END PUBLIC KEY-----','').replace(/\s/g,'')),c=>c.charCodeAt(0));
 const key=await crypto.subtle.importKey('spki',keyBytes,'Ed25519',false,['verify']),signature=b64(receipt.signature);
 if(signature.length!==64||!await crypto.subtle.verify('Ed25519',key,signature,new TextEncoder().encode('SUTRA/authenticated-observation/v1\0'+receipt.keyId+'\0'+receipt.bodyPin)))fail('SIGNATURE');
 const body=parseUniqueJson(receipt.bodyText,{maxChars:65536,maxDepth:4}),intent=p.intent,preview=intent.preview;
 if(!closed(body,['version','challenge','actionId','outcome','sourceId','sourceText','sourcePin','start','end'])||body.version!=='sutra-authenticated-observation-body/v1'||!/^[A-Za-z0-9_-]{43}$/.test(body.challenge)||body.challenge!==preview?.challenge||body.actionId!==preview?.actionId||body.sourceId!==preview?.sourceId||!ID.test(body.actionId)||!ID.test(body.sourceId)||typeof body.sourceText!=='string'||body.sourceText.length>16384||!PIN.test(body.sourcePin)||await casePin(body.sourceText)!==body.sourcePin||body.sourceText.slice(body.start,body.end)!==body.outcome)fail('BODY');
 selectedSpan(body.sourceId,body.sourceText,body.start,body.end);
 const wireBody=JSON.stringify({version:1,challenge:body.challenge,actionId:body.actionId,sourceId:body.sourceId});
 if(intent.operation!=='observation_acquisition'||preview.version!=='1'||intent.planPin!==await casePin(JSON.stringify({schema:'sutra-observation-contact/v1',endpoint:intent.destination,body:wireBody})))fail('CONTACT_PIN');
 const policy=parseUniqueJson(context.policyText,{maxChars:262144,maxDepth:12}),action=policy.actions.find(a=>a.id===body.actionId);
 if(!action||action.sourceId!==body.sourceId)fail('POLICY');
 return Object.freeze({body:Object.freeze(body),receiptText:response.receiptText,receiptPin:response.receiptPin,plan:p,planPin:prepared.planPin,contextPin,authentication:'ED25519_SIGNER_AND_CHALLENGE_VERIFIED',authority:'NONE'});
}
export function createObservationHostClient(capability=globalThis.sutraObservationHost){
 if(!capability||capability.version!==1||typeof capability.call!=='function')return null;
 const trustedKeys=bounded(capability.trustedKeys);if(!Array.isArray(trustedKeys)||!trustedKeys.length||trustedKeys.length>16||trustedKeys.some(k=>!closed(k,['keyId','publicKey'])||!ID.test(k.keyId)||typeof k.publicKey!=='string'||k.publicKey.length>2048)||new Set(trustedKeys.map(k=>k.keyId)).size!==trustedKeys.length)fail('KEYS');
 const call=capability.call.bind(capability);let active=null,generation=0;
 return Object.freeze({
  async prepare(context){
   const ticket=++generation;active=null;const contextText=JSON.stringify(context),contextPin=await casePin(contextText);
   const prepared=bounded(await call('prepare',{contextText,contextPin}));
   await validatePrepared(prepared,context,contextPin,trustedKeys);if(ticket!==generation)fail('STALE_PLAN');
   active={context:bounded(context),contextPin,prepared};return Object.freeze({plan:prepared.plan,planPin:prepared.planPin});
  },
  async execute(approvedPlanPin){
   const a=active,ticket=generation;active=null;if(!a||a.prepared.planPin!==approvedPlanPin)fail('APPROVAL');
   const response=await call('execute',{planPin:approvedPlanPin,contextPin:a.contextPin});
   if(ticket!==generation)fail('STALE');
   if(response?.status!=='OBSERVED')return Object.freeze({status:response?.status==='STOPPED_BEFORE_CONTACT'?'STOPPED_BEFORE_CONTACT':'OUTCOME_UNKNOWN',authority:'NONE'});
   const receipt=await verifyWorkspaceObservation({response,prepared:a.prepared,context:a.context,contextPin:a.contextPin,trustedKeys});if(ticket!==generation)fail('STALE');return Object.freeze({status:'OBSERVED',receipt,authority:'NONE'});
  },
  cancel(){generation++;active=null;return Promise.resolve(call('cancel',{}));}
 });
}
