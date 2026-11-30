// Data-only fixtures for the extended operations; no live data or provider calls.
import {casePin} from '../pinned-investigation.js';
import {payloads} from './reviewed-pathways.mjs';
import {fixture} from './robust-acquisition.mjs';
import {economicsFixture} from './source-economics.mjs';
import {scopeFixture} from './scopes.mjs';
import {livingFixture} from './living-investigation.mjs';
import {debuggerBaseline} from '../conclusion-debugger.js';
import {createProofCapsule} from '../proof-capsule.js';
import {exportEvidenceRevision} from '../evidence-revision-transaction.js';
export const extendedOperations=Object.freeze(['compile_reviewed_pathway','explain_investigation','plan_clarifications','plan_source_economics','plan_robust_acquisition','compare_scoped_quantities','export_evidence_revision','open_evidence_revision','create_proof_capsule','verify_proof_capsule']);
export async function extendedSample(operation){
 if(operation==='compile_reviewed_pathway'){const pathway='model_proposal',payloadText=JSON.stringify(payloads()[pathway]);return {pathway,payloadText,payloadPin:await casePin(payloadText)};}
 if(operation==='compare_scoped_quantities')return {comparisonText:scopeFixture('unit_equivalent')};
 if(operation==='plan_source_economics'){const f=await economicsFixture(),r=await f.run();return {caseText:f.caseText,casePin:f.pin,eventText:r.eventText,economicText:r.economicText,economicPin:r.economicDigest};}
 if(operation==='plan_robust_acquisition'){const f=await fixture(),policyText=JSON.stringify(f.policy);return {versionText:f.v.versionText,versionPin:f.v.digest,gridText:f.gridText,gridPin:f.gridPin,policyText,policyPin:await casePin(policyText)};}
 if(operation==='create_proof_capsule'||operation==='verify_proof_capsule'){
  const eventText=JSON.stringify(await debuggerBaseline());if(operation==='create_proof_capsule')return {eventText};
  const c=await createProofCapsule(eventText);return {capsuleText:new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(c.bytes),expectedDigest:c.expectedDigest};
 }
 const v=await livingFixture('finance',{revised:true}),versionText=v.versionText,versionPin=v.digest;
 if(operation==='explain_investigation'||operation==='plan_clarifications')return {versionText,versionPin};
 if(operation==='export_evidence_revision'||operation==='open_evidence_revision'){
  const contract=JSON.parse(JSON.parse(versionText).contractText),source=contract.sources.find(s=>s.id==='secondary');
  const planText=JSON.stringify({version:1,parentDigest:versionPin,operations:[{kind:'withdraw',sourceId:source.id,previousDigest:source.digest}]}),planPin=await casePin(planText);
  if(operation==='export_evidence_revision')return {versionText,versionPin,planText,planPin};
  const r=await exportEvidenceRevision(versionText,versionPin,planText,planPin);if(!r.portable)throw Error('SAMPLE_EXPORT_LIMIT');
  return {bundleText:r.bundleText,snapshotPin:r.snapshotPin,parentPin:versionPin,planPin,childPin:r.revision.child.digest};
 }
 throw Error('CORE_SAMPLE_OPERATION');
}
