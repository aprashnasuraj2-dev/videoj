// Browser-safe operations over exact portable SUTRA investigation versions.
// These operations replay existing reviewed kernels; they never grant truth or action authority.
import {parseUniqueJson} from '../sutra-consent/strict-json.js';
import {casePin} from './pinned-investigation.js';
import {replayInvestigationVersion,compareInvestigationVersions,sealInvestigationVersion} from './investigation-revision.js';
import {searchSemanticWitnesses} from './semantic-witness-search.js';
import {auditStructuralExposure} from './structural-exposure.js';

export const PORTABLE_INVESTIGATION_PROFILE='sutra-portable-investigation/v2';
const HASH=/^sha256:[a-f0-9]{64}$/;
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const fail=code=>{throw new TypeError('PORTABLE_KNOWLEDGE_'+code);};
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const text=(x,max)=>typeof x==='string'&&x.trim().length>0&&x.length<=max&&!/[\u0000-\u001f\u007f]/.test(x)&&!/[\ud800-\udfff]/u.test(x);
async function admit(value){
 if(!plain(value)||Object.keys(value).some(k=>!['profile','domain','title','versionText','versionDigest','qualification','sourceManifest','change'].includes(k)))fail('SHAPE');
 if(value.profile!==PORTABLE_INVESTIGATION_PROFILE||!text(value.domain,64)||!text(value.title,200)||!text(value.qualification,1000))fail('IDENTITY');
 if(typeof value.versionText!=='string'||new TextEncoder().encode(value.versionText).byteLength>262144||!HASH.test(value.versionDigest)||await casePin(value.versionText)!==value.versionDigest)fail('PIN');
 if(value.change!==undefined&&!text(value.change,500))fail('CHANGE');
 if(value.sourceManifest!==undefined&&(!Array.isArray(value.sourceManifest)||value.sourceManifest.length>32))fail('SOURCES');
 return value;
}
export async function replayPortableKnowledge(value){
 const v=await admit(value),report=await replayInvestigationVersion(v.versionText,v.versionDigest);
 return freeze({profile:'sutra-portable-replay/v1',domain:v.domain,title:v.title,versionDigest:v.versionDigest,previousDigest:report.previousDigest,
  triage:report.investigation.triage,candidates:report.investigation.candidates.map(c=>({id:c.id,meaning:c.meaning,admission:c.admission,status:c.computation?.status??'REFUSED'})),
  decisionAuthority:'NONE',qualification:'Exact deterministic replay of the published reviewed investigation. It does not establish source truth, publisher identity, semantic correctness or empirical applicability.'});
}
export async function challengePortableKnowledge(value,{maxScenarios=8}={}){
 const v=await admit(value);
 const [witness,exposure]=await Promise.all([
  searchSemanticWitnesses(v.versionText,v.versionDigest,{maxScenarios}),
  auditStructuralExposure(v.versionText,v.versionDigest)
 ]);
 return freeze({profile:'sutra-portable-challenge/v1',domain:v.domain,versionDigest:v.versionDigest,
  status:witness.status,eligiblePairs:witness.eligiblePairs,rankedBindings:witness.rankedBindings,witnesses:witness.witnesses,
  evaluatedScenarioCount:witness.evaluatedScenarioCount,possibleScenarioCount:witness.possibleScenarioCount,truncated:witness.truncated,
  ancestry:{cohorts:exposure.cohorts,joins:exposure.joins,cut:exposure.cut,counts:exposure.counts},
  decisionAuthority:'NONE',
  qualification:'Finite synthetic perturbation search over admitted reviewed programs plus declared-lineage exposure. A witness distinguishes supplied computations; it is not evidence that the hypothetical value is feasible or true.'});
}
export async function previewPortableRevision(parentValue,childValue){
 const [parent,child]=await Promise.all([admit(parentValue),admit(childValue)]);
 if(parent.domain!==child.domain)fail('DOMAIN');
 const childReplay=await replayInvestigationVersion(child.versionText,child.versionDigest);
 if(childReplay.previousDigest!==parent.versionDigest)fail('PARENT');
 const impact=await compareInvestigationVersions(parent.versionText,parent.versionDigest,child.versionText,child.versionDigest);
 return freeze({profile:'sutra-portable-revision-preview/v1',domain:parent.domain,parentDigest:parent.versionDigest,childDigest:child.versionDigest,
  change:child.change??null,sourceChanges:impact.sourceChanges,bindingChanges:impact.bindingChanges,candidates:impact.candidates,triage:impact.triage,
  affectedDependencyNodes:impact.affectedDependencyNodes,nextReview:impact.nextReview,missing:impact.missing,
  decisionAuthority:'NONE',qualification:impact.qualification});
}

// Create a distinct, replayable child of the exact reviewed parent without changing its evidence or semantics.
// The child is a local starting point for future revisions, not a new factual conclusion.
export async function forkPortableKnowledge(value){
 const parent=await admit(value);
 await replayInvestigationVersion(parent.versionText,parent.versionDigest);
 const wire=parseUniqueJson(parent.versionText,{maxChars:262144,maxDepth:6});
 const child=await sealInvestigationVersion({previousDigest:parent.versionDigest,contractText:wire.contractText,contractPin:wire.contractPin,batchText:wire.batchText,annotationText:wire.annotationText,annotationPin:wire.annotationPin});
 const fork=await admit({...parent,versionText:child.versionText,versionDigest:child.digest,change:'Local fork of exact reviewed parent; evidence and semantics unchanged.'});
 return freeze({profile:'sutra-portable-fork/v1',parentDigest:parent.versionDigest,childDigest:child.digest,artifact:fork,decisionAuthority:'NONE'});
}
