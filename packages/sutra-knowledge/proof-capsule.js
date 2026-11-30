// Narrow offline capsule: exact bytes + independently retained digest + replay.
// No signer, timestamp, physical-truth, independence, or freshness claim.
import {parseUniqueJson} from '../sutra-consent/strict-json.js';
import {KERNEL,createVerifier,revisionDependencyClosure} from './index.js';
import {casePin} from './pinned-investigation.js';
import {openInvestigationHistory} from './investigation-history.js';
import {exportEvidenceRevision} from './evidence-revision-transaction.js';
import {DEBUGGER_VERSION,debuggerFixture,evaluateConclusionDebugger} from './conclusion-debugger.js';
export const CAPSULE_FORMAT='sutra-proof-capsule/v1';
export const MAX_CAPSULE_BYTES=262144;
export const CAPSULE_LIMITATIONS=Object.freeze([
 'Synthetic finite-world model and declared source lineage only.',
 'A digest must be retained independently of the capsule; a digest supplied only by an untrusted sender is not an authenticity guarantee.',
 'Replay does not establish external truth, observation independence, signer identity, or freshness.',
 'Older valid state with its older trusted digest remains verifiable; no monotonic witness is included.'
]);
const PAYLOAD_FORMAT='sutra-proof-payload/v1';
const computation=Object.freeze({debugger:DEBUGGER_VERSION,quantity:KERNEL,observationPolicy:'finite-minimax/v1'});
const HASH=/^sha256:[a-f0-9]{64}$/;
const encode=s=>new TextEncoder().encode(s);
const decode=b=>new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b);
const keys=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const reject=reason=>({status:'REFUSED',reason});
function snapshot(input){
 if(!(input instanceof Uint8Array)||input.byteLength<1||input.byteLength>MAX_CAPSULE_BYTES)throw TypeError('CAPSULE_SIZE');
 return Uint8Array.from(input);
}
async function hashOwned(bytes){
 if(bytes.byteLength<1||bytes.byteLength>MAX_CAPSULE_BYTES)throw TypeError('CAPSULE_SIZE');
 return 'sha256:'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
}
export async function capsuleDigest(bytes){return hashOwned(snapshot(bytes));}
// The closed fixture profile uses finite safe integers, well-formed strings,
// arrays, and ordinary JSON objects. Reject values that stringify ambiguously.
function validateProfile(x){
 if(x===null||typeof x==='boolean')return;
 if(typeof x==='number'){if(!Number.isSafeInteger(x)||Object.is(x,-0))throw TypeError('CAPSULE_NUMBER');return;}
 if(typeof x==='string'){if(/[\ud800-\udfff]/u.test(x))throw TypeError('CAPSULE_UNICODE');return;}
 if(typeof x!=='object')throw TypeError('CAPSULE_PROFILE');
 if(Array.isArray(x)){x.forEach(validateProfile);return;}
 for(const [k,v] of Object.entries(x)){validateProfile(k);validateProfile(v);}
}
function canonical(x){
 if(x===null||typeof x!=='object')return JSON.stringify(x);
 if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';
 return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
}
function parse(text,depth=32){const x=parseUniqueJson(text,{maxChars:MAX_CAPSULE_BYTES,maxDepth:depth});validateProfile(x);return x;}
export async function createProofCapsule(eventText){
 // Capture immutable wire input before the first await. Never return a caller's
 // mutable event object paired with a result derived from an earlier version.
 const events=parse(eventText,8);
 const result=await evaluateConclusionDebugger(eventText);
 const f=await debuggerFixture();
 const payloadText=JSON.stringify({format:PAYLOAD_FORMAT,computation,caseText:f.caseText,caseDigest:f.caseDigest,
  state:{version:DEBUGGER_VERSION,events,result},limitations:CAPSULE_LIMITATIONS});
 const payloadDigest=await hashOwned(encode(payloadText));
 const bytes=encode(JSON.stringify({format:CAPSULE_FORMAT,payloadDigest,payloadText}));
 const expectedDigest=await hashOwned(bytes);
 return {bytes,expectedDigest,payloadDigest,historyDigest:result.historyDigest};
}
export async function verifyProofCapsule(input,expectedDigest){
 // An external pin is mandatory. Never read it from the untrusted envelope.
 if(typeof expectedDigest!=='string'||!HASH.test(expectedDigest))return reject('PIN_REQUIRED');
 let bytes;
 try{bytes=snapshot(input);}catch{return reject('SIZE_OR_TYPE');}
 let actualDigest;
 try{actualDigest=await hashOwned(bytes);}catch{return reject('HASH_FAILED');}
 if(actualDigest!==expectedDigest)return reject('PIN_MISMATCH');
 let envelope,payload;
 try{
  envelope=parse(decode(bytes),4);
  if(!keys(envelope,['format','payloadDigest','payloadText'])||envelope.format!==CAPSULE_FORMAT||typeof envelope.payloadDigest!=='string'||!HASH.test(envelope.payloadDigest)||typeof envelope.payloadText!=='string')return reject('ENVELOPE_SCHEMA');
  if(await hashOwned(encode(envelope.payloadText))!==envelope.payloadDigest)return reject('PAYLOAD_MISMATCH');
  payload=parse(envelope.payloadText);
  if(!keys(payload,['format','computation','caseText','caseDigest','state','limitations'])||payload.format!==PAYLOAD_FORMAT||canonical(payload.computation)!==canonical(computation)||canonical(payload.limitations)!==canonical(CAPSULE_LIMITATIONS)||!keys(payload.state,['version','events','result'])||payload.state.version!==DEBUGGER_VERSION||!Array.isArray(payload.state.events))return reject('PAYLOAD_SCHEMA');
 }catch{return reject('WIRE_REFUSED');}
 try{
  const f=await debuggerFixture();
  if(payload.caseText!==f.caseText||payload.caseDigest!==f.caseDigest)return reject('CASE_ANCHOR_MISMATCH');
  const result=await evaluateConclusionDebugger(JSON.stringify(payload.state.events));
  if(canonical(result)!==canonical(payload.state.result))return reject('REPLAY_MISMATCH');
  return {status:'VERIFIED',capsuleDigest:actualDigest,payloadDigest:envelope.payloadDigest,caseDigest:f.caseDigest,historyDigest:result.historyDigest,result,
   qualification:'Verified exact snapshot and deterministic replay against the installed synthetic fixture; freshness and external truth are not established.'};
 }catch{return reject('REPLAY_REFUSED');}
}
export function mutateCapsuleByte(input){
 const bytes=snapshot(input),text=decode(bytes),match=/[01]\/1/.exec(text);
 if(match){const position=encode(text.slice(0,match.index)).byteLength;bytes[position]=bytes[position]===48?49:48;}
 else bytes[bytes.length-1]^=1;
 return bytes;
}


// Compatible successor of the exact-byte envelope. V1 remains unchanged.
// V2 reconstructs every admitted transition from its root instead of accepting
// sender-supplied results, permissions or unverified parent assertions.
export const COMPUTATIONAL_CAPSULE_FORMAT='sutra-proof-capsule/v2';
const V2_PAYLOAD='sutra-proof-payload/v2',MAX_STEPS=4;
const CAPABILITY='sutra-core/v1';
const DISCLOSURE=Object.freeze({authority:'NONE',externalContact:false,permissionsRestored:false,containsCallerData:true,sharing:'EXPLICIT_REVIEW_REQUIRED'});
const QUALIFICATION='Exact caller-pinned deterministic replay of supplied declarations. Embedded inputs may be private. No source truth, freshness, identity, semantic validity, external contact or permission restoration.';
const freezeV2=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freezeV2);Object.freeze(x);}return x;};
const failV2=c=>{throw Error('COMPUTATIONAL_CAPSULE_'+c);};
const isPin=x=>typeof x==='string'&&HASH.test(x);
const wireText=x=>typeof x==='string'&&x.length>0&&x.length<=MAX_CAPSULE_BYTES&&encode(x).length<=MAX_CAPSULE_BYTES;
function readV2(text,depth=12){if(!wireText(text))failV2('SIZE');return parse(text,depth);}
async function graphState(graphText){
 if(!wireText(graphText))failV2('GRAPH');
 const r=await createVerifier().evaluate(graphText),graph=readV2(graphText);
 const byId=new Map(r.report.receipts.map(x=>[x.id,x]));
 return {kind:'exact_graph',graphText,result:{graphDigest:r.report.graphDigest,reportText:r.reportText},
  evidencePins:graph.nodes.filter(n=>n.kind==='input').map(n=>({id:n.id,digest:byId.get(n.id).nodeDigest,authority:'DECLARED_INPUT'})),
  operations:graph.nodes.map(n=>({id:n.id,kind:n.kind,dependencies:n.args??[],receiptDigest:byId.get(n.id).receiptDigest})),
  obligations:r.report.receipts.filter(r=>['blocked','incompatible','indeterminate'].includes(r.outcome.status)).map(r=>({id:r.id,status:r.outcome.status,reason:r.outcome.reason}))};
}
async function historyState(historyText,historyPin){
 if(!wireText(historyText)||!isPin(historyPin))failV2('HISTORY');
 const h=await openInvestigationHistory(historyText,historyPin),snapshot=h.snapshot(),wire=readV2(snapshot.historyText);
 const evidencePins=[],operations=[],obligations=[];
 for(const v of wire.versions){
  const version=h.restore(v.digest),raw=readV2(v.versionText),contract=readV2(raw.contractText);
  for(const source of contract.sources)evidencePins.push({versionDigest:v.digest,id:source.id,digest:source.digest,authority:'REVIEWED_SOURCE_BYTES'});
  for(const c of version.report.investigation.candidates){
   operations.push({versionDigest:v.digest,id:c.id,kind:'reviewed_candidate',dependencies:c.computation?.bindingIds??[],proposalDigest:c.computation?.proposalDigest??null});
   if(!['CONDITIONALLY_SATISFIED','CONDITIONALLY_REFUTED'].includes(c.computation?.status))obligations.push({versionDigest:v.digest,id:c.id,status:c.computation?.status??'REFUSED'});
  }
 }
 return {kind:'reviewed_history',historyText:snapshot.historyText,historyPin:snapshot.digest,result:snapshot.view,evidencePins,operations,obligations};
}
async function initialState(rootText){
 const r=readV2(rootText);
 if(r.kind==='exact_graph'&&keys(r,['kind','graphText']))return graphState(r.graphText);
 if(r.kind==='reviewed_history'&&keys(r,['kind','historyText','historyPin']))return historyState(r.historyText,r.historyPin);
 failV2('ROOT');
}
async function nextState(state,changeText){
 const c=readV2(changeText);
 if(state.kind==='exact_graph'){
  if(c.kind==='fork'&&keys(c,['kind']))return graphState(state.graphText);
  if(c.kind==='correct'&&keys(c,['kind','graphText']))return graphState(c.graphText);
 }else{
  const h=await openInvestigationHistory(state.historyText,state.historyPin);
  if(c.kind==='fork'&&keys(c,['kind','branch','fromDigest'])){
   const s=await h.fork({expectedHistoryPin:state.historyPin,branch:c.branch,fromDigest:c.fromDigest});
   return historyState(s.historyText,s.digest);
  }
  if(c.kind==='correct'&&keys(c,['kind','branch','expectedHead','planText','planPin'])){
   const prior=h.restore(c.expectedHead),revision=await exportEvidenceRevision(prior.versionText,prior.digest,c.planText,c.planPin);
   const child=revision.revision.child;
   const s=await h.append({expectedHistoryPin:state.historyPin,branch:c.branch,expectedHead:c.expectedHead,versionText:child.versionText,versionPin:child.digest});
   return historyState(s.historyText,s.digest);
  }
 }
 failV2('CHANGE');
}
async function packV2(rootText,changes,state,parentDigest){
 const payloadText=JSON.stringify({format:V2_PAYLOAD,requiredCapability:CAPABILITY,rootText,changes,parentDigest,state,disclosure:DISCLOSURE,qualification:QUALIFICATION});
 const payloadDigest=await hashOwned(encode(payloadText));
 const capsuleText=JSON.stringify({format:COMPUTATIONAL_CAPSULE_FORMAT,payloadDigest,payloadText});
 const expectedDigest=await hashOwned(encode(capsuleText));
 return {capsuleText,expectedDigest,payloadDigest};
}
async function rebuildV2(rootText,changes){
 if(!Array.isArray(changes)||changes.length>MAX_STEPS||changes.some(c=>!wireText(c)))failV2('HISTORY_LIMIT');
 let state=await initialState(rootText),packed=await packV2(rootText,[],state,null),parentDigest=null;
 for(let i=0;i<changes.length;i++){
  parentDigest=packed.expectedDigest;state=await nextState(state,changes[i]);
  packed=await packV2(rootText,changes.slice(0,i+1),state,parentDigest);
 }
 return {packed,state,parentDigest};
}
export async function createComputationalCapsule(rootText){
 return freezeV2((await rebuildV2(rootText,[])).packed);
}
export async function verifyComputationalCapsule(capsuleText,expectedDigest){
 if(!isPin(expectedDigest))return reject('PIN_REQUIRED');
 if(!wireText(capsuleText)||!capsuleText.isWellFormed())return reject('SIZE_OR_TYPE');
 try{
  if(await hashOwned(encode(capsuleText))!==expectedDigest)return reject('PIN_MISMATCH');
  const e=readV2(capsuleText,4);
  if(!keys(e,['format','payloadDigest','payloadText'])||e.format!==COMPUTATIONAL_CAPSULE_FORMAT||!isPin(e.payloadDigest)||!wireText(e.payloadText))return reject('ENVELOPE_SCHEMA');
  if(await hashOwned(encode(e.payloadText))!==e.payloadDigest)return reject('PAYLOAD_MISMATCH');
  const p=readV2(e.payloadText,40);
  if(!keys(p,['format','requiredCapability','rootText','changes','parentDigest','state','disclosure','qualification'])||p.format!==V2_PAYLOAD||p.requiredCapability!==CAPABILITY)return reject('PAYLOAD_SCHEMA');
  const r=await rebuildV2(p.rootText,p.changes);
  // Exact producer bytes, not just a matching caller-rehashed summary.
  if(r.packed.capsuleText!==capsuleText)return reject('REPLAY_MISMATCH');
  return freezeV2({status:'VERIFIED',capsuleDigest:expectedDigest,payloadDigest:e.payloadDigest,parentDigest:r.parentDigest,rootText:p.rootText,changes:p.changes,state:r.state,requiredCapability:CAPABILITY,disclosure:DISCLOSURE,qualification:QUALIFICATION});
 }catch{return reject('REPLAY_REFUSED');}
}
export async function previewComputationalRevision(parentText,parentPin,changeText){
 const parent=await verifyComputationalCapsule(parentText,parentPin);
 if(parent.status!=='VERIFIED')failV2('PARENT');
 const child=await rebuildV2(parent.rootText,[...parent.changes,changeText]);
 if(child.parentDigest!==parentPin)failV2('STALE_PARENT');
 const impact=parent.state.kind==='exact_graph'?revisionDependencyClosure(parent.state.graphText,child.state.graphText):{
  before:parent.state.result,after:child.state.result,qualification:'Compare replayed branch heads and conditional states; no automatic merge.'};
 return freezeV2({parentDigest:parentPin,child:child.packed,impact,before:parent.state.result,after:child.state.result,decisionAuthority:'NONE'});
}
// Host-local approval is unforgeable and single-use. Caller supplies the current
// trusted parent on adoption, not a digest read from an imported artifact.
export function createComputationalRevisionHost({decide,currentPin}={}){
 if(typeof decide!=='function'||typeof currentPin!=='function')failV2('HOST');
 const previews=new WeakMap(),tokens=new WeakMap();let generation=0;
 return Object.freeze({
  async preview(text,pin,change){const g=generation;if(currentPin()!==pin)failV2('STALE_PARENT');const p=await previewComputationalRevision(text,pin,change);if(g!==generation||currentPin()!==pin)failV2('STALE_PARENT');previews.set(p,g);return p;},
  async approve(p){if(previews.get(p)!==generation||currentPin()!==p.parentDigest)failV2('APPROVAL');previews.delete(p);const g=generation;const allowed=await decide(p);if(g!==generation||currentPin()!==p.parentDigest)failV2('STALE_PARENT');if(allowed!=='allow')return null;const token=Object.freeze({});tokens.set(token,{p,g});return token;},
  apply(token){const a=tokens.get(token);if(!a)failV2('APPROVAL');tokens.delete(token);if(a.g!==generation||currentPin()!==a.p.parentDigest)failV2('STALE_PARENT');generation++;return a.p.child;},
  revoke(){generation++;}
 });
}
