import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {createKnowledgeObjectGraph,incrementalKnowledgeInvalidation} from '../knowledge-object-graph.js';
const pin=c=>'sha256:'+c.repeat(64),obj=(id,kind,c)=>({id,kind,contentDigest:pin(c),provenance:{authority:'fixture',sourceIds:['source','evidence'].includes(kind)?[]:['ev']},state:'reviewed'});
const verifier=fileURLToPath(new URL('../reference/verify_knowledge_object_graph.py',import.meta.url));
function run(graph,changedIds=['obs']){return spawnSync('python3',[verifier],{input:JSON.stringify({graph,changedIds}),encoding:'utf8'});}
function fixture(){
 const objects=[obj('ev','evidence','1'),obj('obs','observation','2'),obj('qty','quantity','3'),obj('calc','computation','4'),obj('claim','claim','5'),obj('proof','proof','6'),obj('rev','revision','7')];
 const edges=[
  {dependent:'qty',dependency:'obs',relation:'derives_from',executable:true,authority:'compiler'},
  {dependent:'calc',dependency:'qty',relation:'computes',executable:true,authority:'compiler'},
  {dependent:'claim',dependency:'calc',relation:'derives_from',executable:true,authority:'compiler'},
  {dependent:'proof',dependency:'claim',relation:'proves',executable:true,authority:'verifier'},
  {dependent:'rev',dependency:'claim',relation:'revises',executable:true,authority:'reviewed-compiler'}
 ];
 return createKnowledgeObjectGraph({versionDigest:pin('f'),objects,edges});
}
test('independent Python verifier reconstructs typed graph invalidation exactly',()=>{
 const graph=fixture(),r=run(graph);assert.equal(r.status,0,r.stderr);const out=JSON.parse(r.stdout);
 assert.equal(out.valid,true);assert.deepEqual(out.affected,incrementalKnowledgeInvalidation(graph,['obs']).affected);assert.equal(out.nodeCount,7);assert.equal(out.edgeCount,5);
});
test('independent verifier rejects executable cycles, kind forgery and version drift',()=>{
 const graph=fixture();
 const cycle=structuredClone(graph),baseRevision=cycle.nodes.find(x=>x.id==='rev');cycle.nodes.push({...baseRevision,id:'rev2',contentDigest:pin('8')});cycle.edges.push({dependent:'rev',dependency:'rev2',relation:'revises',executable:true,authority:'attacker'},{dependent:'rev2',dependency:'rev',relation:'revises',executable:true,authority:'attacker'});let r=run(cycle);assert.equal(r.status,2);assert.match(r.stderr,/CYCLE/);
 const kind=structuredClone(graph);kind.nodes[0].kind='execution_authority';r=run(kind);assert.equal(r.status,2);assert.match(r.stderr,/NODE/);
 const drift=structuredClone(graph);drift.nodes[0].versionDigest=pin('e');r=run(drift);assert.equal(r.status,2);assert.match(r.stderr,/NODE/);
});

test('independent verifier rejects duplicate JSON keys and matches JS UTF-16 admission limits',()=>{
 const graph=fixture(),wire=JSON.stringify({graph,changedIds:['obs']});
 const duplicate=spawnSync('python3',[verifier],{input:'{"graph":null,'+wire.slice(1),encoding:'utf8'});
 assert.equal(duplicate.status,2);assert.match(duplicate.stderr,/DUPLICATE_KEY/);
 const exact=structuredClone(graph);exact.nodes[0].state='😀'.repeat(32);assert.equal(run(exact).status,0);
 exact.nodes[0].state+='😀';const over=run(exact);assert.equal(over.status,2);assert.match(over.stderr,/NODE/);
 assert.equal(run(graph,Array(4097).fill('obs')).status,2);
});
