import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {livingFixture} from '../examples/living-investigation.mjs';
import {projectInvestigationObjectGraph} from '../investigation-revision.js';
import {incrementalKnowledgeInvalidation} from '../knowledge-object-graph.js';
const verifier=fileURLToPath(new URL('../reference/verify_knowledge_object_graph.py',import.meta.url));
test('canonical replay projects source, evidence, quantity, interpretation, computation, claim and revision nodes',async()=>{
 const v=await livingFixture('finance'),p=await projectInvestigationObjectGraph(v.versionText,v.digest),kinds=new Set(p.graph.nodes.map(x=>x.kind));
 for(const kind of ['source','evidence','quantity','definition','candidate_interpretation','computation','claim','question','revision'])assert.equal(kinds.has(kind),true,kind);
 assert.equal(kinds.has('decision'),false);assert.equal(kinds.has('proof'),false);assert.equal(kinds.has('receipt'),false);
 assert.match(p.qualification,/No node grants truth/);assert.equal(p.graph.versionDigest,v.digest);
});
test('secondary source invalidation reaches only its admitted computation/claim plus current revision',async()=>{
 const v=await livingFixture('finance'),{graph}=await projectInvestigationObjectGraph(v.versionText,v.digest);
 const affected=incrementalKnowledgeInvalidation(graph,['source:secondary']).affected;
 for(const id of ['source:secondary','evidence:secondary','quantity:second','quantity:other','computation:secondary_view','claim:secondary_view','revision:current'])assert.ok(affected.includes(id),id);
 for(const id of ['quantity:first','quantity:baseline','computation:primary_view','claim:primary_view'])assert.equal(affected.includes(id),false,id);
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
 const v=await livingFixture('finance'),{graph}=await projectInvestigationObjectGraph(v.versionText,v.digest);
 const expected=incrementalKnowledgeInvalidation(graph,['source:secondary']).affected;
 const r=spawnSync('python3',[verifier],{input:JSON.stringify({graph,changedIds:['source:secondary']}),encoding:'utf8'});
 assert.equal(r.status,0,r.stderr);const out=JSON.parse(r.stdout);assert.equal(out.valid,true);assert.deepEqual(out.affected,expected);
});
