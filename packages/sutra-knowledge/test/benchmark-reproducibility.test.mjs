import test from 'node:test';
import assert from 'node:assert/strict';
import {casePin} from '../pinned-investigation.js';
import {auditComparativeEvaluation,REQUIRED_COMPARATIVE_ARMS} from '../benchmark-reproducibility.js';

const groups=[['semantic',40],['assumption',40],['revision',40],['ancestry',30],['acquisition',30],['replay',20]];
async function fixture({external=false,evidence='expected'}={}){
 const cases=[];for(const [group,n] of groups)for(let i=0;i<n;i++){const k=cases.length;cases.push({id:group+'_'+i,group,split:external&&k%5===0?'held_out':'development',provenance:external&&k%3===0?'public':'synthetic',annotation:external&&k%7===0?'independent':'developer',contentPin:'sha256:'+(k+1).toString(16).padStart(64,'0'),gold:k%3===0?'supported':k%3===1?'refuted':'underdetermined'});}
 const manifestText=JSON.stringify({version:1,cases}),caseManifestPin=await casePin(manifestText);
 const arms=REQUIRED_COMPARATIVE_ARMS.map((spec,a)=>({id:spec.id,evidenceClass:evidence==='expected'?spec.requiredEvidence:'scripted',implementation:'fixture-'+spec.id,revision:'fixture-revision',provider:spec.requiredEvidence==='live_metered'?'fixture-provider':null,model:spec.requiredEvidence==='live_metered'?'fixture-model':null,cases:cases.map((c,i)=>({id:c.id,label:i%17===0?'abstain':c.gold,usage:{calls:spec.requiredEvidence==='live_metered'?1:0,inputTokens:spec.requiredEvidence==='live_metered'?100:0,outputTokens:spec.requiredEvidence==='live_metered'?20:0,latencyMs:5,costMicros:spec.requiredEvidence==='live_metered'?2:0,reviewMs:external?10:0},failureId:null}))}));
 const runText=JSON.stringify({version:1,caseManifestPin,arms}),runPin=await casePin(runText);return {caseManifestText:manifestText,caseManifestPin,runText,runPin};
}
test('exact 200-case staged matrix and all seven arms are structurally required',async()=>{
 const f=await fixture(),r=await auditComparativeEvaluation(f);assert.equal(r.structuralStatus,'COMPLETE');assert.equal(r.cases,200);assert.deepEqual(r.groupCounts,Object.fromEntries(groups));assert.equal(r.arms.length,7);assert.equal(r.paired.length,6);
 assert.equal(r.externalEvidenceStatus,'EVIDENCE_INCOMPLETE');assert.ok(r.gaps.includes('no_held_out_cases'));assert.ok(r.gaps.includes('no_non_synthetic_cases'));assert.ok(r.gaps.includes('no_independent_annotations'));assert.ok(r.gaps.includes('review_time_incomplete'));
});
test('scripted substitutes cannot satisfy arms that require live measured execution',async()=>{
 const f=await fixture({evidence:'scripted'}),r=await auditComparativeEvaluation(f);for(const id of ['llm_only','llm_search_execution','llm_solver','multi_agent_critique','sutra_matched_model'])assert.ok(r.gaps.includes('evidence_class:'+id+':scripted'));
});
test('release-shaped declared external evidence clears structural gaps without authenticating it',async()=>{
 const f=await fixture({external:true}),r=await auditComparativeEvaluation(f);assert.equal(r.externalEvidenceStatus,'DECLARED_EVIDENCE_COMPLETE');assert.deepEqual(r.gaps,[]);
 assert.match(r.qualification,/does not authenticate annotation independence/);assert.equal(r.decisionAuthority,'NONE');
});
test('missing case, duplicated arm, wrong stage count and repinned text are refused',async()=>{
 const f=await fixture({external:true});
 const run=JSON.parse(f.runText);run.arms[0].cases.pop();let text=JSON.stringify(run);await assert.rejects(auditComparativeEvaluation({...f,runText:text,runPin:await casePin(text)}),/BENCHMARK_CROSSWALK_ARM/);
 const dup=JSON.parse(f.runText);dup.arms[1].id=dup.arms[0].id;text=JSON.stringify(dup);await assert.rejects(auditComparativeEvaluation({...f,runText:text,runPin:await casePin(text)}),/ARM/);
 const manifest=JSON.parse(f.caseManifestText);manifest.cases[0].group='revision';const mt=JSON.stringify(manifest);await assert.rejects(auditComparativeEvaluation({...f,caseManifestText:mt,caseManifestPin:await casePin(mt)}),/GROUP_COUNTS/);
 await assert.rejects(auditComparativeEvaluation({...f,runPin:'sha256:'+'0'.repeat(64)}),/PIN/);
});
