// Authenticated external observation receipt. Authentication binds a signer
// identity, challenge and exact source bytes; it does not certify measurement
// accuracy, independence, causal relevance or applicability.
import {createHash,createPublicKey,randomBytes as systemRandom,verify as edVerify} from 'node:crypto';
import {parseUniqueJson} from '../sutra-consent/strict-json.js';
import {casePin} from './pinned-investigation.js';
import {replaySourceBoundAcquisitionPath} from './acquisition-path.js';
import {pinConsentInspector} from '../sutra-consent/index.js';
import {readBoundedObservationResponse,isFullJson} from '../sutra-runtime/bounded-response.js';
const MAX_RECEIPT_BYTES=131072;
// Process-local verification brand. Imported JSON must be verified again;
// a caller cannot manufacture host-observed endpoint provenance by copying a receipt.
const verifiedObservations=new WeakSet();
function markVerified(value){const frozen=Object.freeze(value);verifiedObservations.add(frozen);return frozen;}
const VERSION='sutra-authenticated-observation/v1',BODY='sutra-authenticated-observation-body/v1',ID=/^[A-Za-z][A-Za-z0-9_-]{0,63}$/,PIN=/^sha256:[a-f0-9]{64}$/;
const fail=c=>{throw TypeError('AUTH_ACQUISITION_'+c);};
const keys=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const b64=b=>Buffer.from(b).toString('base64url');
const message=(bodyPin,keyId)=>Buffer.from('SUTRA/authenticated-observation/v1\0'+keyId+'\0'+bodyPin,'utf8');
function endpoint(value){let u;try{u=new URL(value);}catch{fail('ENDPOINT');}const local=['127.0.0.1','localhost','[::1]'].includes(u.hostname);if(u.username||u.password||u.hash||u.search||u.protocol!=='https:'&&!(u.protocol==='http:'&&local))fail('ENDPOINT');return u;}
function keyMap(trustedKeys){if(!Array.isArray(trustedKeys)||!trustedKeys.length||trustedKeys.length>16)fail('KEYS');const m=new Map();for(const x of trustedKeys){if(!keys(x,['keyId','publicKey'])||!ID.test(x.keyId)||m.has(x.keyId)||typeof x.publicKey!=='string')fail('KEYS');const k=createPublicKey(x.publicKey);if(k.asymmetricKeyType!=='ed25519')fail('KEYS');m.set(x.keyId,k);}return m;}
// A signer key fingerprint is stable across host-configured key aliases.
// These are observable overlap flags, not a statistical dependency model.
// Distinct keys, endpoints and bytes never establish independent origin.
export function observationAncestry(verified){
 if(!Array.isArray(verified)||verified.length>6)fail('ANCESTRY_LIMIT');
 // Array.from checks sparse slots as well; never let an unverified row enter the report.
 if(Object.getPrototypeOf(verified)!==Array.prototype||Reflect.ownKeys(verified).length!==verified.length+1)fail('ANCESTRY_UNVERIFIED');
 const rows=[];
 for(let i=0;i<verified.length;i++){
  const d=Object.getOwnPropertyDescriptor(verified,String(i));
  if(!d?.enumerable||!Object.hasOwn(d,'value')||!verifiedObservations.has(d.value))fail('ANCESTRY_UNVERIFIED');
  rows.push(d.value);
 }
 const observations=rows.map((v,i)=>Object.freeze({index:i,actionId:v.body.actionId,sourceId:v.body.sourceId,sourcePin:v.body.sourcePin,signerKeyPin:v.signerKeyPin,receiptPin:v.receiptPin,contactEndpoint:v.contactEndpoint??null}));
 const pairs=[];
 for(let i=0;i<observations.length;i++)for(let j=i+1;j<observations.length;j++){
  const a=observations[i],b=observations[j],overlap=[];
  if(a.sourceId===b.sourceId)overlap.push('DECLARED_SOURCE_ID');
  if(a.sourcePin===b.sourcePin)overlap.push('EXACT_SOURCE_BYTES');
  if(a.signerKeyPin===b.signerKeyPin)overlap.push('SIGNER_KEY');
  if(a.contactEndpoint!==null&&a.contactEndpoint===b.contactEndpoint)overlap.push('HOST_OBSERVED_ENDPOINT');
  pairs.push(Object.freeze({left:i,right:j,overlap:Object.freeze(overlap),independence:'NOT_ESTABLISHED'}));
 }
 return Object.freeze({schema:'sutra-observation-ancestry/v1',observations:Object.freeze(observations),pairs:Object.freeze(pairs),independentEvidenceCount:null,qualification:'Pairwise identity overlaps only. No overlap is not independent origin; endpoint is host-observed, not signed receipt metadata. Common upstream ancestry and statistical dependence remain unknown.'});
}
export async function verifyAuthenticatedObservation({receiptText,receiptPin,trustedKeys,expectedChallenge=null,expectedActionId=null,expectedSourceId=null}={}){
 if(typeof receiptText!=='string'||receiptText.length>MAX_RECEIPT_BYTES||Buffer.byteLength(receiptText,'utf8')>MAX_RECEIPT_BYTES||typeof receiptPin!=='string'||!PIN.test(receiptPin)||await casePin(receiptText)!==receiptPin)fail('PIN');
 const r=parseUniqueJson(receiptText,{maxChars:131072,maxDepth:6}),km=keyMap(trustedKeys);
 if(!keys(r,['version','keyId','bodyText','bodyPin','signature'])||r.version!==VERSION||!ID.test(r.keyId)||!km.has(r.keyId)||typeof r.bodyText!=='string'||!PIN.test(r.bodyPin)||await casePin(r.bodyText)!==r.bodyPin||typeof r.signature!=='string')fail('RECEIPT');
 let sig;try{sig=Buffer.from(r.signature,'base64url');}catch{fail('SIGNATURE');}if(sig.length!==64||b64(sig)!==r.signature||!edVerify(null,message(r.bodyPin,r.keyId),km.get(r.keyId),sig))fail('SIGNATURE');
 const b=parseUniqueJson(r.bodyText,{maxChars:65536,maxDepth:4});
 if(!keys(b,['version','challenge','actionId','outcome','sourceId','sourceText','sourcePin','start','end'])||b.version!==BODY||typeof b.challenge!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(b.challenge)||!ID.test(b.actionId)||!ID.test(b.sourceId)||typeof b.outcome!=='string'||typeof b.sourceText!=='string'||b.sourceText.length>16384||!PIN.test(b.sourcePin)||await casePin(b.sourceText)!==b.sourcePin||!Number.isInteger(b.start)||!Number.isInteger(b.end)||b.start<0||b.end<=b.start||b.end>b.sourceText.length||b.sourceText.slice(b.start,b.end)!==b.outcome)fail('BODY');
 if(expectedChallenge!==null&&b.challenge!==expectedChallenge)fail('CHALLENGE');
 if(expectedActionId!==null&&b.actionId!==expectedActionId)fail('ACTION');
 if(expectedSourceId!==null&&b.sourceId!==expectedSourceId)fail('SOURCE');
 const signerKeyPin='sha256:'+createHash('sha256').update(km.get(r.keyId).export({format:'der',type:'spki'})).digest('hex');
 return markVerified({keyId:r.keyId,signerKeyPin,body:Object.freeze(b),receiptText,receiptPin,authentication:expectedChallenge===null?'ED25519_SIGNER_VERIFIED':'ED25519_SIGNER_AND_CHALLENGE_VERIFIED',decisionAuthority:'NONE',qualification:'Signer identity and exact challenged bytes verified under caller-pinned public key. Measurement accuracy, independence, calibration, applicability and truth are not established.'});
}
// The host owns egress and signer enrollment. Remote HTTPS requires an
// explicitly injected, independently egress-screened transport; the native
// default is only for local loopback development. Each request is one-time.
export function createAuthenticatedObservationClient({trustedKeys,fetchImpl,randomBytes=systemRandom,consentInspector,timeoutMs=5000}={}){
 const km=keyMap(trustedKeys),inspector=pinConsentInspector(consentInspector);
 if(fetchImpl!==undefined&&typeof fetchImpl!=='function'||typeof randomBytes!=='function'||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>5000)fail('CONFIG');
 const keys=[...km].map(([keyId,key])=>({keyId,publicKey:key.export({format:'pem',type:'spki'}).toString()}));
 const used=new Set();
 return Object.freeze({async collect({endpointUrl,actionId,sourceId,signal}={}){
  if(signal?.aborted)fail('CANCELLED');
  if(typeof actionId!=='string'||typeof sourceId!=='string'||!ID.test(actionId)||!ID.test(sourceId)||typeof endpointUrl!=='string'||endpointUrl.length>1024)fail('REQUEST');
  const u=endpoint(endpointUrl),local=['127.0.0.1','localhost','[::1]'].includes(u.hostname);
  if(!local&&!fetchImpl)fail('EGRESS_TRANSPORT_REQUIRED');
  if(used.size>=256)fail('CHALLENGE_LIMIT');
  const nonce=Buffer.from(randomBytes(32));if(nonce.length!==32||nonce.equals(Buffer.alloc(32)))fail('RANDOM');
  const challenge=b64(nonce);if(used.has(challenge))fail('CHALLENGE_REUSE');used.add(challenge);
  const body=JSON.stringify({version:1,challenge,actionId,sourceId});
  const planPin=await casePin(JSON.stringify({schema:'sutra-observation-contact/v1',endpoint:u.href,body}));
  const intent={operation:'observation_acquisition',destination:u.href,purpose:'Collect one signed observation for the exact declared action and source.',disclosure:['version','challenge','actionId','sourceId'],planPin,preview:{version:'1',challenge,actionId,sourceId}};
  return inspector.perform(intent,async(_intent,grantSignal)=>{
   const deadline=AbortSignal.timeout(timeoutMs),active=AbortSignal.any([deadline,...[signal,grantSignal].filter(Boolean)]);
   if(active.aborted)fail('CANCELLED');
   let raw;
   try{
    const result=await readBoundedObservationResponse({url:u.href,fetchImpl:fetchImpl??globalThis.fetch,signal:active,maxBytes:MAX_RECEIPT_BYTES,init:{method:'POST',headers:{'content-type':'application/json','accept':'application/json','cache-control':'no-store'},body},inspect:response=>{if(!isFullJson(response))fail('TRANSPORT');return true;}});
    raw=result.bytes;if(!raw?.length)fail('TRANSPORT');
   }catch{fail(active.aborted?'CANCELLED':'TRANSPORT');}
   const receiptText=new TextDecoder('utf-8',{fatal:true}).decode(raw),receiptPin=await casePin(receiptText);
   const verified=await verifyAuthenticatedObservation({receiptText,receiptPin,trustedKeys:keys,expectedChallenge:challenge,expectedActionId:actionId,expectedSourceId:sourceId});
   if(active.aborted)fail('CANCELLED');return markVerified({...verified,contactEndpoint:u.href});
  },{signal});
 }});
}
export async function replayAuthenticatedAcquisitionPath(input={}){
 const {authenticatedReceiptsText,authenticatedReceiptsPin,trustedKeys}=input;
 if(typeof authenticatedReceiptsText!=='string'||authenticatedReceiptsText.length>262144||Buffer.byteLength(authenticatedReceiptsText,'utf8')>262144||typeof authenticatedReceiptsPin!=='string'||!PIN.test(authenticatedReceiptsPin)||await casePin(authenticatedReceiptsText)!==authenticatedReceiptsPin)fail('BUNDLE_PIN');
 const x=parseUniqueJson(authenticatedReceiptsText,{maxChars:262144,maxDepth:8});
 if(!keys(x,['version','tracePin','receipts'])||x.version!==1||x.tracePin!==input.tracePin||!Array.isArray(x.receipts)||x.receipts.length>6)fail('BUNDLE');
 const verified=[],challenges=new Set();for(const row of x.receipts){if(!keys(row,['receiptText','receiptPin']))fail('BUNDLE');const v=await verifyAuthenticatedObservation({receiptText:row.receiptText,receiptPin:row.receiptPin,trustedKeys});if(challenges.has(v.body.challenge))fail('CHALLENGE_REUSE');challenges.add(v.body.challenge);verified.push(v);}
 const sourceEnvelope={version:1,tracePin:x.tracePin,receipts:verified.map(v=>({actionId:v.body.actionId,outcome:v.body.outcome,sourceId:v.body.sourceId,sourceText:v.body.sourceText,sourcePin:v.body.sourcePin,start:v.body.start,end:v.body.end}))};
 const receiptsText=JSON.stringify(sourceEnvelope),receiptsPin=await casePin(receiptsText),path=await replaySourceBoundAcquisitionPath({...input,receiptsText,receiptsPin});
 return Object.freeze({version:1,authenticatedReceiptsPin,path,ancestry:observationAncestry(verified),signers:[...new Set(verified.map(v=>v.keyId))].sort(),observationAuthentication:'ED25519_SIGNER_VERIFIED',challengeFreshness:'NOT_ESTABLISHED_BY_REPLAY',measurementCalibration:'NOT_ESTABLISHED',applicability:'NOT_ESTABLISHED',independence:'NOT_ESTABLISHED',empiricalTruth:'NOT_ESTABLISHED',decisionAuthority:'NONE',qualification:'Every declared path observation has a valid signer-bound receipt over exact challenged source bytes. This authenticates the configured signer, not the real-world correctness, independence or applicability of the measurement.'});
}
