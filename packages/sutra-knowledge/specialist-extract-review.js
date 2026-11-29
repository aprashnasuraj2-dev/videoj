// Bounded specialist source review. A retained extract is not a complete document,
// and reviewer declarations are not publisher authentication.
import {casePin} from './pinned-investigation.js';
import {validateSourceProvenance} from './source-provenance.js';
const isPin=x=>typeof x==='string'&&/^sha256:[a-f0-9]{64}$/.test(x);
const stamp=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const nonempty=x=>typeof x==='string'&&x.trim().length>0&&x.length<=2000;
const states=new Set(['SUPPORTED','CONTRADICTED','UNKNOWN','NOT_APPLICABLE']);
const dimensions=['applicability','extraction','methodology','authenticity'];
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
export async function reviewSpecialistExtract({text,sourceDigest,provenance,review,asOf,maxAgeDays}={}){
 if(typeof text!=='string'||!text.length||text.length>262144||!isPin(sourceDigest)||await casePin(text)!==sourceDigest)throw TypeError('SPECIALIST_EXTRACT_PIN');
 validateSourceProvenance(provenance,text,sourceDigest);
 if(!stamp(asOf)||!Number.isSafeInteger(maxAgeDays)||maxAgeDays<0||maxAgeDays>36500||!review||review.sourceDigest!==sourceDigest||!nonempty(review.reviewer)||!nonempty(review.scope)||!nonempty(review.omissions))throw TypeError('SPECIALIST_REVIEW_SCOPE');
 const assessment={};
 for(const key of dimensions){
  const row=review[key];
  if(!row||!states.has(row.state)||!nonempty(row.reason))throw TypeError('SPECIALIST_REVIEW_DIMENSION');
  assessment[key]={state:row.state,reason:row.reason};
 }
 // Publication/effective time is distinct from download time. Retrieval cannot refresh a stale claim.
 if(review.effectiveAt!==null&&!stamp(review.effectiveAt))throw TypeError('SPECIALIST_REVIEW_DATE');
 const age=review.effectiveAt===null?null:(Date.parse(asOf)-Date.parse(review.effectiveAt))/86400000;
 const freshness=age===null?'UNKNOWN':age<0?'FUTURE_EFFECTIVE_DATE':age>maxAgeDays?'STALE':'WITHIN_DECLARED_WINDOW';
 const issues=dimensions.filter(k=>assessment[k].state!=='SUPPORTED').map(k=>k+':'+assessment[k].state);
 if(freshness!=='WITHIN_DECLARED_WINDOW')issues.push('freshness:'+freshness);
 if(Date.parse(provenance.retrievedAt)>Date.parse(asOf))issues.push('retrieval:AFTER_AS_OF');
 const payload={version:'sutra-specialist-extract-review/v1',sourceDigest,rawDigest:provenance.rawDigest,reportPin:provenance.reportPin,scope:'BOUNDED_RETAINED_EXTRACT_ONLY',declaredScope:review.scope,omissions:review.omissions,extractionTruncated:provenance.extractionTruncated,passageCount:provenance.passages.length,reviewer:review.reviewer,reviewerIdentity:'SELF_DECLARED',effectiveAt:review.effectiveAt,asOf,maxAgeDays,ageDays:age,freshness,assessment,issues,state:issues.length?'REVIEW_OBLIGATIONS_REMAIN':'DECLARED_REVIEW_COMPLETE',decisionAuthority:'NONE',qualification:'The exact retained extract is pinned. Full-document completeness, reviewer qualification, source authenticity and empirical validity are not independently established.'};
 return freeze({...payload,reviewDigest:await casePin(JSON.stringify(payload))});
}
