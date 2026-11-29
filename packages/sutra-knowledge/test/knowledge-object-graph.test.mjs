import test from 'node:test';import assert from 'node:assert/strict';
import {KNOWLEDGE_OBJECT_KINDS,createKnowledgeObjectGraph,incrementalKnowledgeInvalidation,fullKnowledgeInvalidation} from '../knowledge-object-graph.js';
import {traceDependencies} from '../../../apps/sutra-v2/src/investigation-graph.js';
const pin=c=>'sha256:'+c.repeat(64),obj=(id,kind,n)=>({id,kind,contentDigest:pin(n),provenance:{authority:'REVIEWED_TEST_FIXTURE',sourceIds:kind==='evidence'?[]:['ev']},state:'reviewed'});
test('all required living-knowledge object kinds share one typed immutable graph contract',()=>{
 const objects=[obj('ev','evidence','1'),...KNOWLEDGE_OBJECT_KINDS.filter(k=>k!=='evidence').map((k,i)=>obj(k,k,(i+2).toString(16).slice(-1)))];
 const edges=[
  {dependent:'claim',dependency:'ev',relation:'supports',executable:false,authority:'reviewed'},
  {dependent:'hypothesis',dependency:'definition',relation:'defines',executable:false,authority:'reviewed'},
  {dependent:'derived_value',dependency:'observation',relation:'derives_from',executable:true,authority:'compiler'},
  {dependent:'claim',dependency:'derived_value',relation:'derives_from',executable:true,authority:'compiler'},
  {dependent:'decision',dependency:'question',relation:'decides',executable:false,authority:'reviewed'},
  {dependent:'plan',dependency:'decision',relation:'plans_for',executable:false,authority:'reviewed'},
  {dependent:'proof',dependency:'claim',relation:'proves',executable:true,authority:'verifier'},
  {dependent:'contradiction',dependency:'ev',relation:'refines',executable:false,authority:'reviewed'}
 ];
 const g=createKnowledgeObjectGraph({versionDigest:pin('f'),objects,edges});
 assert.equal(g.nodes.length,12);assert.equal(Object.isFrozen(g),true);assert.equal(Object.isFrozen(g.nodes[0].provenance),true);
 assert.deepEqual(new Set(g.nodes.map(x=>x.kind)),new Set(KNOWLEDGE_OBJECT_KINDS));
 assert.deepEqual(traceDependencies(g,'proof'),new Set(['claim','derived_value','observation','ev']));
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
