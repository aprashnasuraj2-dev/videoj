import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {livingFixture} from '../examples/living-investigation.mjs';
import {projectInvestigationObjectGraph} from '../investigation-revision.js';
import {incrementalKnowledgeInvalidation} from '../knowledge-object-graph.js';
const verifier=fileURLToPath(new URL('../reference/verify_knowledge_object_graph.py',import.meta.url));
test('canonical replay projects the full typed investigation object vocabulary without granting truth authority',async()=>{
 const v=await livingFixture('finance'),p=await projectInvestigationObjectGraph(v.versionText,v.digest),kinds=new Set(p.graph.nodes.map(x=>x.kind));
 for(const kind of ['source','evidence','observation','quantity','derived_value','definition','claim','assumption','hypothesis','candidate_interpretation','decision','plan','computation','proof','receipt','question','revision'])assert.equal(kinds.has(kind),true,kind);
 assert.equal(kinds.has('contradiction'),false,'non-divergent fixture must not invent a contradiction');
 const decision=p.graph.nodes.find(x=>x.id==='decision:triage'),proofs=p.graph.nodes.filter(x=>x.kind==='proof');
 assert.equal(decision.provenance.authority,'SYSTEM_TRIAGE_NO_DECISION_AUTHORITY');assert.equal(decision.state,'classification_only');
 assert.ok(proofs.length>0&&proofs.every(x=>x.provenance.authority==='DETERMINISTIC_CONDITIONAL_REPLAY'&&x.state==='conditional_only'));
 assert.match(p.qualification,/No node grants empirical truth, consent, permission or execution authority/);assert.equal(p.graph.versionDigest,v.digest);
});
test('secondary source invalidation crosses evidence/observation into only dependent conditional calculations and triage',async()=>{
 const v=await livingFixture('finance'),{graph}=await projectInvestigationObjectGraph(v.versionText,v.digest);
 const affected=incrementalKnowledgeInvalidation(graph,['source:secondary']).affected;
 for(const id of ['source:secondary','evidence:secondary','observation:second','observation:other','quantity:second','quantity:other','computation:secondary_view','derived_value:secondary_view','receipt:secondary_view','proof:secondary_view','claim:secondary_view','decision:triage','revision:current'])assert.ok(affected.includes(id),id);
 for(const id of ['quantity:first','quantity:baseline','computation:primary_view','derived_value:primary_view','receipt:primary_view','proof:primary_view','claim:primary_view'])assert.equal(affected.includes(id),false,id);
});
test('question-byte invalidation reaches plan, interpretations, hypotheses, computations and current revision',async()=>{
 const v=await livingFixture('finance'),{graph}=await projectInvestigationObjectGraph(v.versionText,v.digest),affected=incrementalKnowledgeInvalidation(graph,['source:question']).affected;
 for(const id of ['source:question','question','plan:candidate_batch','decision:triage','revision:current'])assert.ok(affected.includes(id),id);
 for(const kind of ['candidate_interpretation','hypothesis','computation','derived_value','receipt','proof','claim'])for(const node of graph.nodes.filter(x=>x.kind===kind))assert.ok(affected.includes(node.id),node.id);
});
test('conditional outcome divergence materializes a bounded contradiction object without inventing empirical conflict',async()=>{
 const base=await livingFixture('engineering'),v=await livingFixture('engineering',{revised:true,previousDigest:base.digest}),{graph}=await projectInvestigationObjectGraph(v.versionText,v.digest);
 const contradiction=graph.nodes.find(x=>x.id==='contradiction:conditional_outcomes');assert.ok(contradiction);assert.equal(contradiction.kind,'contradiction');assert.equal(contradiction.provenance.authority,'SYSTEM_CONDITIONAL_DIVERGENCE');
 const values=graph.nodes.filter(x=>x.kind==='derived_value');assert.deepEqual(values.map(x=>x.state).sort(),['CONDITIONALLY_REFUTED','CONDITIONALLY_SATISFIED']);
 const dependencies=graph.edges.filter(x=>x.dependent===contradiction.id&&x.relation==='derives_from'&&x.executable).map(x=>x.dependency).sort();
 assert.deepEqual(dependencies,['derived_value:primary_view','derived_value:secondary_view']);
 assert.ok(graph.edges.some(x=>x.dependent==='decision:triage'&&x.dependency===contradiction.id&&x.relation==='derives_from'&&x.executable));
 const affected=incrementalKnowledgeInvalidation(graph,['source:secondary']).affected;
 for(const id of ['derived_value:secondary_view',contradiction.id,'decision:triage','revision:current'])assert.ok(affected.includes(id),id);
 assert.equal(affected.includes('derived_value:primary_view'),false,'unaffected primary result remains reusable even though the contradiction summary invalidates');
});

test('revised version carries pinned parent revision without pretending parent replay',async()=>{
 const parent=await livingFixture('engineering'),child=await livingFixture('engineering',{revised:true,previousDigest:parent.digest});
 const {graph}=await projectInvestigationObjectGraph(child.versionText,child.digest),previous=graph.nodes.find(x=>x.id==='revision:previous');
 assert.equal(previous.contentDigest,parent.digest);assert.equal(previous.state,'historical_parent_unreplayed');
 assert.ok(graph.edges.some(x=>x.dependent==='revision:current'&&x.dependency==='revision:previous'&&x.relation==='revises'&&x.executable));
});
test('projection refuses stale version pins before constructing any graph',async()=>{
 const v=await livingFixture('finance');
 await assert.rejects(projectInvestigationObjectGraph(v.versionText,'sha256:'+'0'.repeat(64)),/REVISION_PIN/);
});
test('independent Python verifier accepts the replay-derived graph and agrees on invalidation',async()=>{
 const base=await livingFixture('engineering'),v=await livingFixture('engineering',{revised:true,previousDigest:base.digest}),{graph}=await projectInvestigationObjectGraph(v.versionText,v.digest);
 const expected=incrementalKnowledgeInvalidation(graph,['source:secondary']).affected;
 const r=spawnSync('python3',[verifier],{input:JSON.stringify({graph,changedIds:['source:secondary']}),encoding:'utf8'});
 assert.equal(r.status,0,r.stderr);const out=JSON.parse(r.stdout);assert.equal(out.valid,true);assert.deepEqual(out.affected,expected);
});
