// Local host-owned review admission over the existing five sealed pathways.
// This never dispatches an external model or retrospectively authorizes disclosure.
import {casePin} from './pinned-investigation.js';
import {sealAndCompileSemanticPathway,proveSealedPathwayConvergence} from './semantic-pathway-sealing.js';
import {PATHWAYS} from './semantic-input-pathways.js';
const sha=s=>typeof s==='string'&&/^sha256:[0-9a-f]{64}$/.test(s);
const amount=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e12;
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
export function createPathwayReviewHost({decide,now=Date.now,ttlMs=120000,maxReviews=64}={}){
 if(typeof decide!=='function'||typeof now!=='function'||!Number.isSafeInteger(ttlMs)||ttlMs<1||ttlMs>600000||!Number.isSafeInteger(maxReviews)||maxReviews<1||maxReviews>256)throw TypeError('PATHWAY_HOST_CONFIG');
 const plans=new WeakMap(),approvals=new WeakMap(),issued=new WeakSet(),results=new WeakSet();let prepared=0,generation=0;
 async function prepare(input,{providerReceiptDigest=null,knownCostMicros=0,maximumCostMicros=0}={}){
  if(!input||!PATHWAYS.includes(input.pathway)||!amount(knownCostMicros)||!amount(maximumCostMicros)||knownCostMicros>maximumCostMicros)throw TypeError('PATHWAY_HOST_COST');
  const snapshot=Object.freeze({pathway:input.pathway,payloadText:input.payloadText,payloadPin:input.payloadPin});
  const remote=snapshot.pathway==='model_proposal';
  if(remote?!sha(providerReceiptDigest):providerReceiptDigest!==null||knownCostMicros!==0||maximumCostMicros!==0)throw TypeError('PATHWAY_HOST_RECEIPT');
  if(prepared>=maxReviews)throw Error('PATHWAY_HOST_LIMIT');
  prepared++;const startGeneration=generation;
  const compiled=await sealAndCompileSemanticPathway(snapshot);
  if(startGeneration!==generation)throw Error('PATHWAY_HOST_REVOKED');
  const body={schema:'sutra-pathway-review-plan/v1',pathway:snapshot.pathway,payloadPin:snapshot.payloadPin,contractPin:compiled.contractPin,proposalDigest:compiled.proposalDigest,expression:compiled.expression,providerReceiptDigest,knownCostMicros,maximumCostMicros,costBasis:remote?'CALLER_DECLARED_RETAINED_RECEIPT':'LOCAL_NO_EXTERNAL_CONTACT',decisionAuthority:'NONE'};
  const plan=freeze({...body,planDigest:await casePin(JSON.stringify(body))});
  if(startGeneration!==generation)throw Error('PATHWAY_HOST_REVOKED');
  plans.set(plan,{compiled,generation,reviewing:false});return plan;
 }
 async function review(plan){
  const p=plans.get(plan);if(!p||p.generation!==generation||issued.has(plan)||p.reviewing)throw Error('PATHWAY_HOST_PLAN');
  p.reviewing=true;const g=generation;let answer;
  try{answer=await decide(plan);}finally{p.reviewing=false;}
  if(g!==generation)throw Error('PATHWAY_HOST_REVOKED');
  issued.add(plan);if(answer!=='allow')return freeze({status:'REFUSED',decisionAuthority:'NONE'});
  const t=now();if(!Number.isSafeInteger(t)||t<0||t>Number.MAX_SAFE_INTEGER-ttlMs)throw Error('PATHWAY_HOST_CLOCK');
  const token=Object.freeze({});approvals.set(token,{plan,expires:t+ttlMs,generation:g});return token;
 }
 function execute(token){
  const a=approvals.get(token);if(!a)throw Error('PATHWAY_HOST_APPROVAL');
  approvals.delete(token);const t=now();
  if(a.generation!==generation||!Number.isSafeInteger(t)||t>=a.expires||t<a.expires-ttlMs)throw Error('PATHWAY_HOST_STALE');
  const result=freeze({status:'REVIEWED_LOCAL_COMPUTATION',planDigest:a.plan.planDigest,receiptDigest:a.plan.providerReceiptDigest,knownCostMicros:a.plan.knownCostMicros,compiled:plans.get(a.plan).compiled,decisionAuthority:'NONE'});results.add(result);return result;
 }
 function compare(receipts){if(!Array.isArray(receipts)||receipts.some(r=>!results.has(r)))throw TypeError('PATHWAY_HOST_REVIEW_REQUIRED');return proveSealedPathwayConvergence(receipts.map(r=>r.compiled));}
 return Object.freeze({prepare,review,execute,compare,revoke(){generation++;}});
}
