// Identification assumptions are separate from deterministic computations.
// References must be to exact admitted sources, not arbitrary digest strings.
import {casePin} from './pinned-investigation.js';
import {validateReviewedContract} from './reviewed-claim-compiler.js';
import {parseUniqueJson} from '../sutra-consent/strict-json.js';
const obligations=['consistency','exchangeability','positivity','interference','temporalOrdering','measurement','missingness','transportability'];
const statuses=new Set(['SUPPORTED','VIOLATED','UNKNOWN']);
const text=s=>typeof s==='string'&&s.trim()&&s.length<=2000;
export async function reviewCausalAssumptions({contractText,contractPin,profileText,profilePin}={}){
 if(await casePin(profileText)!==profilePin)throw Error('CAUSAL_PROFILE_PIN');
 await validateReviewedContract(contractText,contractPin);
 const c=parseUniqueJson(contractText,{maxChars:262144,maxDepth:12}),p=parseUniqueJson(profileText,{maxChars:262144,maxDepth:12});
 if(p.version!==1||p.contractPin!==contractPin||!['randomized','observational','quasi_experimental'].includes(p.design)||![p.estimand,p.exposure,p.comparator,p.outcome,p.population,p.timeHorizon,p.identificationStrategy].every(text)||!p.obligations||Object.keys(p.obligations).length!==obligations.length)throw Error('CAUSAL_PROFILE_SCHEMA');
 const rows=[];
 for(const key of obligations){
  const x=p.obligations[key];
  if(!x||!statuses.has(x.status)||!text(x.reason)||!Array.isArray(x.sourceRefs)||x.sourceRefs.length>16||new Set(x.sourceRefs.map(s=>s.sourceId)).size!==x.sourceRefs.length)throw Error('CAUSAL_PROFILE_OBLIGATION');
  for(const ref of x.sourceRefs){const source=c.sources.find(s=>s.id===ref.sourceId);if(!source||source.digest!==ref.digest)throw Error('CAUSAL_PROFILE_SOURCE');}
  if(x.status==='SUPPORTED'&&!x.sourceRefs.length)throw Error('CAUSAL_PROFILE_SOURCE_REQUIRED');
  rows.push({key,status:x.status,reason:x.reason,sourceRefs:x.sourceRefs});
 }
 const pending=rows.filter(x=>x.status!=='SUPPORTED').map(x=>x.key);
 return {schema:'sutra-causal-assumption-review/v1',contractPin,profilePin,design:p.design,estimand:p.estimand,identificationStrategy:p.identificationStrategy,rows,pending,state:pending.length?'IDENTIFICATION_OBLIGATIONS_REMAIN':'DECLARATIONS_COMPLETE_UNVERIFIED',causalAuthority:'NONE',clinicalAuthority:'NONE',decisionAuthority:'NONE',qualification:'Randomization does not establish measurement validity, adherence, no interference, or transportability. Source references are not independent validation of assumptions.'};
}
