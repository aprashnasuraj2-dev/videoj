// Connect a pinned, freshly replayed streaming counterfactual record to
// explicit candidate declarations. This never changes the reviewed version.
import {parseUniqueJson} from '../sutra-consent/strict-json.js';
import {casePin} from './pinned-investigation.js';
import {replaySemanticCounterfactualChunks} from './streaming-counterfactual-search.js';
import {replayInvestigationVersion} from './investigation-revision.js';
import {FACETS} from './semantic-investigation.js';
export const VERSION='sutra-streaming-review-evidence/v1';
const MAX=262144,enc=new TextEncoder();
const fail=c=>{throw TypeError('COUNTERFACTUAL_REVIEW_'+c);};
const keys=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const pin=s=>typeof s==='string'&&/^sha256:[a-f0-9]{64}$/.test(s);
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const QUAL='Review workload counts are structural proxies, not measured human time or error. Witnesses distinguish supplied conditional programs only; declared facets are not independently validated. No automatic semantic adoption, empirical truth, or decision authority.';
export async function exportStreamingReviewEvidence({streamText,streamPin,versionPin,domainPin,chunksPin,signal}={}){
 if(typeof streamText!=='string'||streamText.length>MAX||enc.encode(streamText).length>MAX||![streamPin,versionPin,domainPin,chunksPin].every(pin)||await casePin(streamText)!==streamPin)fail('PIN');
 const s=parseUniqueJson(streamText,{maxChars:MAX,maxDepth:8});
 if(!keys(s,['schema','versionText','versionPin','domainText','domainPin','chunksText','chunksPin'])||s.schema!=='sutra-streaming-review/v1'||s.versionPin!==versionPin||s.domainPin!==domainPin||s.chunksPin!==chunksPin)fail('IDENTITY');
 const merged=await replaySemanticCounterfactualChunks({...s,maxEvaluations:4096,signal});
 const v=await replayInvestigationVersion(s.versionText,versionPin),candidates=new Map(v.investigation.candidates.map(x=>[x.id,x]));
 if(signal?.aborted)fail('CANCELLED');
 const pairRows=merged.pairCoverage.map(p=>{
  const l=candidates.get(p.left),r=candidates.get(p.right),w=merged.witnesses.find(x=>x.left===p.left&&x.right===p.right)??null;
  if(!l||!r)fail('PAIR');
  const distinctions=w?FACETS.filter(k=>l.facets[k].statement!==null&&r.facets[k].statement!==null&&l.facets[k].statement!==r.facets[k].statement).map(k=>({facet:k,leftStatement:l.facets[k].statement,rightStatement:r.facets[k].statement,leftLink:l.facets[k].status,rightLink:r.facets[k].status})):[];
  return {left:p.left,right:p.right,status:p.status,decisive:p.decisive,unresolved:p.unresolved,witness:w,distinctions,reviewStatus:w?(distinctions.length?'DECLARED_DISTINCTIONS_TO_REVIEW':'WITNESS_WITHOUT_DECLARED_DISTINCTION'):'NO_WITNESS_REVIEW_UNRESOLVED'};
 });
 const witnessed=pairRows.filter(p=>p.witness!==null),linked=witnessed.filter(p=>p.distinctions.length>0);
 const result={version:VERSION,versionPin,streamPin,domainPin,chunksPin,coverage:merged.coverage,pairs:pairRows,counts:{candidateCount:candidates.size,eligiblePairs:pairRows.length,witnessedPairs:witnessed.length,linkedWitnessPairs:linked.length,unlinkedWitnessPairs:witnessed.length-linked.length,unwitnessedPairs:pairRows.length-witnessed.length,declaredDistinctionItems:linked.reduce((n,p)=>n+p.distinctions.length,0),distinctFacets:new Set(linked.flatMap(p=>p.distinctions.map(d=>d.facet))).size},humanElapsedReviewTime:'NOT_MEASURED',humanReviewError:'NOT_MEASURED',decisionAuthority:'NONE',qualification:QUAL};
 const bundleText=JSON.stringify({schema:VERSION,streamText,streamPin,versionPin,domainPin,chunksPin,result});
 if(enc.encode(bundleText).length>MAX)fail('SIZE');
 return freeze({bundleText,bundlePin:await casePin(bundleText),result});
}
