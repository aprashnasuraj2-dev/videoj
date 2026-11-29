import {casePin} from './pinned-investigation.js';
import {validateReviewedContract} from './reviewed-claim-compiler.js';
import {reviewSpecialistExtract} from './specialist-extract-review.js';
import {parseUniqueJson} from '../sutra-consent/strict-json.js';
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const domains=new Set(['finance','engineering','general_research','medical_research']);
const keys=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const stamp=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const bounded=s=>typeof s==='string'&&s.trim()&&s.length<=2000;
export async function reviewSpecialistContract({contractText,contractPin,reviewText,reviewPin}={}){
 if(await casePin(reviewText)!==reviewPin)throw Error('SPECIALIST_BUNDLE_PIN');
 await validateReviewedContract(contractText,contractPin);
 const c=parseUniqueJson(contractText,{maxChars:262144,maxDepth:12}),r=parseUniqueJson(reviewText,{maxChars:262144,maxDepth:12});
 if(!keys(r,['version','domain','objective','contractPin','asOf','maxAgeDays','reviews'])||!stamp(r.asOf)||!Number.isSafeInteger(r.maxAgeDays)||r.maxAgeDays<0||r.maxAgeDays>36500||r.version!==1||r.contractPin!==contractPin||!domains.has(r.domain)||!bounded(r.objective)||!Array.isArray(r.reviews)||r.reviews.length!==c.sources.length||new Set(r.reviews.map(x=>x.sourceId)).size!==r.reviews.length)throw Error('SPECIALIST_BUNDLE_SCHEMA');
 const assessments=[];
 for(const s of c.sources){
  const row=r.reviews.find(x=>x.sourceId===s.id);
  if(!keys(row,['sourceId','review'])||row.review?.sourceDigest!==s.digest)throw Error('SPECIALIST_BUNDLE_SOURCE');
  if(!s.provenance){assessments.push({sourceId:s.id,sourceDigest:s.digest,state:'UNVERIFIED_EXTRACT_PROVENANCE',decisionAuthority:'NONE'});continue;}
  const assessment=await reviewSpecialistExtract({text:s.text,sourceDigest:s.digest,provenance:s.provenance,review:row.review,asOf:r.asOf,maxAgeDays:r.maxAgeDays});
  const covered=c.bindings.filter(b=>b.span.sourceId===s.id);const uncoveredBindingIds=covered.filter(b=>!s.provenance.passages.some(p=>p.byteStart<=b.span.start&&p.byteEnd>=b.span.end)).map(b=>b.id);
  assessments.push({sourceId:s.id,...assessment,uncoveredBindingIds,state:uncoveredBindingIds.length?'BINDINGS_OUTSIDE_REVIEWED_PASSAGES':assessment.state});
 }
 const pending=assessments.filter(x=>x.state!=='DECLARED_REVIEW_COMPLETE').map(x=>x.sourceId);
 const lineageGroups=Object.entries(Object.groupBy(c.sources,s=>s.lineage)).map(([lineage,rows])=>({lineage,sourceIds:rows.map(s=>s.id)}));
 return freeze({schema:'sutra-specialist-contract-review/v1',domain:r.domain,contractPin,reviewPin,sourceCount:c.sources.length,assessments,lineageGroups,pending,state:pending.length?'SOURCE_REVIEW_INCOMPLETE':'DECLARED_SOURCE_REVIEW_COMPLETE',clinicalAuthority:'NONE',professionalAuthority:'NONE',decisionAuthority:'NONE',qualification:'All retained sources accounted for; common declared lineage is not independent corroboration. No source truth, specialist qualification, clinical care or external action authority.'});
}
