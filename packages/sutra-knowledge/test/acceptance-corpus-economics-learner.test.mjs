import test from 'node:test';import assert from 'node:assert/strict';
import {auditCorpusBoundary,corpusTextDigest} from '../evaluation/corpus-boundary.mjs';
import {casePin} from '../pinned-investigation.js';
import {compareDecisionEconomics} from '../decision-economics.mjs';
import {livingFixture} from '../examples/living-investigation.mjs';
import {prepareInvestigationLesson,assessInvestigationLesson} from '../investigation-learner.js';
function row(id,question,split,kind='public',source='source-'+id,scenario='scenario-'+id){return {id,question,questionDigest:corpusTextDigest(question),split,kind,sourceDigests:[corpusTextDigest(source)],scenarioGroup:scenario,annotation:'published_human',annotationDigest:corpusTextDigest('annotation-'+id)};}
test('cross-split normalized text, source and scenario leakage detected even with different IDs',()=>{
 const a=row('a','What is revenue?','development'),b=row('b','WHAT IS REVENUE!','held_out','public','source-a','scenario-a');
 const out=auditCorpusBoundary([a,b]);assert.equal(out.status,'REFUSED');assert.deepEqual(out.collisions.map(x=>x.kind).sort(),['normalized','scenario','source']);
});
test('synthetic held-out and unknown lineage never produce a clean audit',()=>{
 const a=row('a','Question a','development','synthetic'),b=row('b','Question b','held_out','synthetic');assert.equal(auditCorpusBoundary([a,b]).status,'REFUSED');
 const c=row('c','Question c','held_out','expert');c.sourceDigests=[];assert.equal(auditCorpusBoundary([a,c]).status,'UNKNOWN_ANCESTRY');
 c.sourceDigests=[corpusTextDigest('different')];assert.equal(auditCorpusBoundary([a,c]).status,'NO_DECLARED_COLLISION');
});
async function econ(costs,budget=200){
 const p={version:1,currency:'USD',investigationDigest:await casePin('fixture investigation'),budget,lossWithoutEvidence:{lower:600,upper:900},lossWithEvidence:{lower:200,upper:350},costs};const text=JSON.stringify(p);return compareDecisionEconomics({text,digest:await casePin(text)});
}
test('dated quote and invoice cost bounds distinguish robust value from budget feasibility',async()=>{
 const evidenceText='Illustrative quote 100 to 150 cents',evidenceDigest=await casePin(evidenceText),quote={id:'source',basis:'dated_quote',amount:{lower:100,upper:150},evidenceText,evidenceDigest};
 const r=await econ([quote]);assert.deepEqual(r.netValue,{lower:100,upper:600});assert.equal(r.budgetState,'WITHIN_DECLARED_BOUND');assert.equal(r.comparison,'POSITIVE_UNDER_ALL_DECLARED_BOUNDS');
 assert.equal((await econ([quote],120)).budgetState,'POSSIBLY_INFEASIBLE');
 assert.equal((await econ([quote],90)).budgetState,'INFEASIBLE');
 await assert.rejects(econ([{...quote,evidenceDigest:'sha256:'+'0'.repeat(64)}]),/DECISION_ECON_RECEIPT/);
});
test('unknown source charge cannot masquerade as zero or positive robust value',async()=>{
 const r=await econ([{id:'unknown',basis:'unknown',amount:null}]);assert.equal(r.netValue,null);assert.equal(r.budgetState,'UNKNOWN');assert.equal(r.comparison,'UNKNOWN');
});
test('learner feedback follows exact conditional replay, changes after revision, rejects stale lesson',async()=>{
 const a=await livingFixture('engineering'),b=await livingFixture('engineering',{revised:true,previousDigest:a.digest}),c=await livingFixture('engineering',{withdraw:true,previousDigest:b.digest});
 for(const [v,expected] of [[a,'satisfied'],[b,'refuted'],[c,'unresolved']]){const lesson=await prepareInvestigationLesson(v.versionText,v.digest,'secondary_view');const r=await assessInvestigationLesson(v.versionText,v.digest,'secondary_view',lesson.lessonPin,expected);assert.equal(r.feedback,'MATCHES_REPLAY');assert.equal(r.decisionAuthority,'NONE');}
 const lesson=await prepareInvestigationLesson(a.versionText,a.digest,'secondary_view');await assert.rejects(assessInvestigationLesson(b.versionText,b.digest,'secondary_view',lesson.lessonPin,'satisfied'),/INVESTIGATION_LESSON_STALE/);
});
