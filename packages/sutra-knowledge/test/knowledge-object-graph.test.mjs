import test from 'node:test';import assert from 'node:assert/strict';
import {KNOWLEDGE_OBJECT_KINDS,createKnowledgeObjectGraph,openKnowledgeObjectGraph,incrementalKnowledgeInvalidation,fullKnowledgeInvalidation} from '../knowledge-object-graph.js';
import {traceDependencies} from '../../../apps/sutra-v2/src/investigation-graph.js';
const pin=c=>'sha256:'+c.repeat(64),obj=(id,kind,n)=>({id,kind,contentDigest:pin(n),provenance:{authority:'REVIEWED_TEST_FIXTURE',sourceIds:['evidence','source'].includes(kind)?[]:['ev']},state:'reviewed'});
test('all required living-knowledge object kinds share one typed immutable graph contract',()=>{
 const objects=[obj('ev','evidence','1'),...KNOWLEDGE_OBJECT_KINDS.filter(k=>k!=='evidence').map((k,i)=>obj(k,k,((i+2)%16).toString(16)))];
 const edges=[
  {dependent:'claim',dependency:'ev',relation:'supports',executable:false,authority:'reviewed'},
  {dependent:'hypothesis',dependency:'definition',relation:'defines',executable:false,authority:'reviewed'},
  {dependent:'quantity',dependency:'observation',relation:'derives_from',executable:true,authority:'compiler'},
  {dependent:'computation',dependency:'quantity',relation:'computes',executable:true,authority:'compiler'},
  {dependent:'derived_value',dependency:'computation',relation:'derives_from',executable:true,authority:'compiler'},
  {dependent:'claim',dependency:'derived_value',relation:'derives_from',executable:true,authority:'compiler'},
  {dependent:'candidate_interpretation',dependency:'question',relation:'interprets',executable:false,authority:'reviewed'},
  {dependent:'decision',dependency:'candidate_interpretation',relation:'decides',executable:false,authority:'reviewed'},
  {dependent:'plan',dependency:'decision',relation:'plans_for',executable:false,authority:'reviewed'},
  {dependent:'proof',dependency:'claim',relation:'proves',executable:true,authority:'verifier'},
  {dependent:'receipt',dependency:'proof',relation:'records',executable:false,authority:'host'},
  {dependent:'revision',dependency:'claim',relation:'revises',executable:true,authority:'reviewed-compiler'},
  {dependent:'contradiction',dependency:'ev',relation:'refines',executable:false,authority:'reviewed'}
 ];
 const g=createKnowledgeObjectGraph({versionDigest:pin('f'),objects,edges});
 assert.equal(g.nodes.length,KNOWLEDGE_OBJECT_KINDS.length);assert.equal(Object.isFrozen(g),true);assert.equal(Object.isFrozen(g.nodes[0].provenance),true);
 assert.deepEqual(new Set(g.nodes.map(x=>x.kind)),new Set(KNOWLEDGE_OBJECT_KINDS));
 assert.deepEqual(traceDependencies(g,'proof'),new Set(['claim','derived_value','computation','quantity','observation','ev']));
 assert.deepEqual(traceDependencies(g,'revision'),new Set(['claim','derived_value','computation','quantity','observation','ev']));
});
test('informational contradiction/support cycles survive but executable dependency cycles fail closed',()=>{
 const base=[obj('ev','evidence','1'),obj('a','claim','2'),obj('b','claim','3'),obj('v','derived_value','4'),obj('w','derived_value','5')];
 const info=[
  {dependent:'a',dependency:'b',relation:'supports',executable:false,authority:'reviewed'},
  {dependent:'b',dependency:'a',relation:'contradicts',executable:false,authority:'reviewed'}
 ];
 assert.equal(createKnowledgeObjectGraph({versionDigest:pin('f'),objects:base,edges:info}).edges.length,2);
 const cycle=[
  {dependent:'v',dependency:'w',relation:'derives_from',executable:true,authority:'compiler'},
  {dependent:'w',dependency:'v',relation:'derives_from',executable:true,authority:'compiler'}
 ];
 assert.throws(()=>createKnowledgeObjectGraph({versionDigest:pin('f'),objects:base,edges:cycle}),/EXECUTABLE_CYCLE/);
});
test('incremental invalidation equals independent fixed-point recomputation and ignores informational cycles',()=>{
 const objects=[obj('ev','evidence','1'),obj('obs','observation','2'),obj('a','derived_value','3'),obj('b','derived_value','4'),obj('claim','claim','5'),obj('proof','proof','6'),obj('note','hypothesis','7')];
 const edges=[
  {dependent:'a',dependency:'obs',relation:'derives_from',executable:true,authority:'compiler'},
  {dependent:'b',dependency:'a',relation:'derives_from',executable:true,authority:'compiler'},
  {dependent:'claim',dependency:'b',relation:'derives_from',executable:true,authority:'compiler'},
  {dependent:'proof',dependency:'claim',relation:'proves',executable:true,authority:'verifier'},
  {dependent:'note',dependency:'claim',relation:'supports',executable:false,authority:'reviewed'},
  {dependent:'claim',dependency:'ev',relation:'supports',executable:false,authority:'reviewed'}
 ];
 const g=createKnowledgeObjectGraph({versionDigest:pin('f'),objects,edges}),inc=incrementalKnowledgeInvalidation(g,['obs']),full=fullKnowledgeInvalidation(g,['obs']);
 assert.deepEqual(inc.affected,full.affected);assert.deepEqual(inc.affected,['a','b','claim','obs','proof']);assert.ok(!inc.affected.includes('note'));
});
test('invalid provenance, relationship typing and executable informational edges are refused',()=>{
 const objects=[obj('ev','evidence','1'),obj('q','question','2'),obj('p','plan','3')];
 assert.throws(()=>createKnowledgeObjectGraph({versionDigest:pin('f'),objects:[{...objects[0],provenance:{authority:'x',sourceIds:['bad id']}}],edges:[]}),/PROVENANCE/);
 assert.throws(()=>createKnowledgeObjectGraph({versionDigest:pin('f'),objects,edges:[{dependent:'p',dependency:'ev',relation:'plans_for',executable:false,authority:'x'}]}),/EDGE/);
 assert.throws(()=>createKnowledgeObjectGraph({versionDigest:pin('f'),objects:[obj('a','claim','1'),obj('b','claim','2')],edges:[{dependent:'a',dependency:'b',relation:'supports',executable:true,authority:'x'}]}),/EXECUTABLE_RELATION/);
});

test('candidate interpretation, computation, receipt and revision relationships stay typed and do not become truth authority',()=>{
 const objects=[obj('src','source','1'),obj('q','question','2'),obj('obs','observation','3'),obj('qty','quantity','4'),obj('calc','computation','5'),obj('cand','candidate_interpretation','6'),obj('claim','claim','7'),obj('proof','proof','8'),obj('receipt','receipt','9'),obj('rev','revision','a')];
 const edges=[
  {dependent:'qty',dependency:'obs',relation:'derives_from',executable:true,authority:'compiler'},
  {dependent:'calc',dependency:'qty',relation:'computes',executable:true,authority:'compiler'},
  {dependent:'cand',dependency:'q',relation:'interprets',executable:false,authority:'reviewed'},
  {dependent:'cand',dependency:'src',relation:'interprets',executable:false,authority:'reviewed'},
  {dependent:'claim',dependency:'calc',relation:'derives_from',executable:true,authority:'compiler'},
  {dependent:'proof',dependency:'claim',relation:'proves',executable:true,authority:'verifier'},
  {dependent:'receipt',dependency:'proof',relation:'records',executable:false,authority:'host'},
  {dependent:'rev',dependency:'claim',relation:'revises',executable:true,authority:'reviewed-compiler'}
 ];
 const graph=createKnowledgeObjectGraph({versionDigest:pin('f'),objects,edges});
 assert.equal(graph.nodes.find(x=>x.id==='cand').kind,'candidate_interpretation');assert.match(graph.qualification,/does not establish truth/);
 assert.deepEqual(incrementalKnowledgeInvalidation(graph,['obs']).affected,['calc','claim','obs','proof','qty','rev']);
 assert.throws(()=>createKnowledgeObjectGraph({versionDigest:pin('f'),objects,edges:[...edges,{dependent:'receipt',dependency:'proof',relation:'records',executable:true,authority:'host'}]}),/EXECUTABLE_RELATION/);
});

test('graph admission refuses accessors, sparse arrays and digest coercion without executing hostile payloads',()=>{
 let reads=0;const n=obj('ev','evidence','1'),request={versionDigest:pin('a'),objects:[n],edges:[]};
 assert.throws(()=>createKnowledgeObjectGraph({...request,get versionDigest(){reads++;return pin('a');}}),/SHAPE/);
 assert.throws(()=>createKnowledgeObjectGraph({...request,objects:[{...n,contentDigest:{toString(){reads++;return pin('a');}}}]}),/OBJECT/);
 assert.throws(()=>createKnowledgeObjectGraph({...request,objects:[{...n,provenance:{authority:'fixture',sourceIds:Array(1)}}]}),/PROVENANCE/);
 assert.equal(reads,0);assert.equal(createKnowledgeObjectGraph(request).nodes.length,1);
});
test('graph admission snapshots provenance without mutating caller-owned records',()=>{
 const n=obj('a','claim','1'),g=createKnowledgeObjectGraph({versionDigest:pin('f'),objects:[n],edges:[]});
 assert.equal(Object.isFrozen(n.provenance),false);n.provenance.sourceIds.push('changed');
 assert.deepEqual(g.nodes[0].provenance.sourceIds,['ev']);assert.equal(Object.isFrozen(g.nodes[0].provenance),true);
});
test('portable graph invalidation requires re-admission, exact version and bounded unique roots',()=>{
 const g=createKnowledgeObjectGraph({versionDigest:pin('f'),objects:[obj('ev','evidence','1'),obj('a','claim','2')],edges:[{dependent:'a',dependency:'ev',relation:'derives_from',executable:true,authority:'fixture'}]});
 const copy=JSON.parse(JSON.stringify(g));assert.deepEqual(openKnowledgeObjectGraph(copy),g);
 assert.deepEqual(incrementalKnowledgeInvalidation(copy,['ev']).affected,['a','ev']);
 const tampered=JSON.parse(JSON.stringify(g));tampered.nodes[0].versionDigest=pin('e');
 assert.throws(()=>incrementalKnowledgeInvalidation(tampered,['ev']),/OBJECT/);
 assert.throws(()=>fullKnowledgeInvalidation(g,['ev','ev']),/INVALIDATION_INPUT/);
 assert.throws(()=>incrementalKnowledgeInvalidation(g,Array(4097).fill('ev')),/INVALIDATION_INPUT/);
});
