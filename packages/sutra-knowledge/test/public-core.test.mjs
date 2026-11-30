import test from 'node:test';
import assert from 'node:assert/strict';
import {coreContract,executeCore} from '../public-core.js';
import {createVerifier,replayReport} from '../index.js';
import {evaluateFrontier} from '../frontier.js';
import {frontierCase} from '../examples/frontier.mjs';
import {publicResearchVersion} from '../examples/public-research-journeys.mjs';
import {replayPortableKnowledge,challengePortableKnowledge,previewPortableRevision,forkPortableKnowledge,PORTABLE_INVESTIGATION_PROFILE} from '../portable-knowledge-operation.js';
import {triageReviewedInterpretations} from '../semantic-triage.js';
const request=(operation,input)=>JSON.stringify({profile:coreContract.profile,operation,input});
const call=async(operation,input)=>{
 const r=await executeCore(request(operation,input));
 assert.equal(r.status,'completed',JSON.stringify(r));assert.equal(r.authority,'NONE');assert.equal(r.operation,operation);return r.result;
};
const graphText=JSON.stringify({schemaVersion:1,nodes:[
 {id:'a',kind:'input',value:'2',dimension:[0,0,0],basis:'declared synthetic value'},
 {id:'b',kind:'input',value:'3',dimension:[0,0,0],basis:'declared synthetic value'},
 {id:'c',kind:'derive',op:'add',args:['a','b']}
]});
const artifact=(v,change)=>({profile:PORTABLE_INVESTIGATION_PROFILE,domain:'finance',title:'Public finance fixture',versionText:v.versionText,versionDigest:v.digest,qualification:'Fixture, not source truth.',...(change?{change}:{})});

test('closed immutable contract advertises six families and eight canonical local operations',()=>{
 assert.equal(Object.keys(coreContract.operations).length,8);
 assert.equal(new Set(Object.values(coreContract.operations).map(o=>o.family)).size,6);
 assert.ok(Object.isFrozen(coreContract.operations.evaluate_graph.input.properties.graphText));
 assert.ok(Object.values(coreContract.operations).every(o=>o.authority==='NONE'&&o.execution==='deterministic-local'));
});
test('exact computation and replay equal existing kernel results, including false replay',async()=>{
 const expected=await createVerifier().evaluate(graphText),actual=await call('evaluate_graph',{graphText});
 assert.deepEqual(actual,expected);
 assert.equal(actual.report.receipts.find(r=>r.id==='c').outcome.value,'5/1');
 assert.equal(await call('replay_graph',{graphText,reportText:actual.reportText}),await replayReport(graphText,actual.reportText));
 const altered=JSON.parse(actual.reportText);altered.graphDigest='sha256:'+'0'.repeat(64);
 const result=await executeCore(request('replay_graph',{graphText,reportText:JSON.stringify(altered)}));
 assert.equal(result.status,'completed');assert.equal(result.result,false);
});
test('observation planning is exact canonical frontier parity and not evidence acquisition',async()=>{
 const frontierText=frontierCase();
 assert.deepEqual(await call('plan_observations',{frontierText}),await evaluateFrontier(frontierText));
});
test('portable challenge, triage, revision, fork and replay use canonical reviewed engines',async()=>{
 const v=await publicResearchVersion('finance',false),a=artifact(v),before=JSON.stringify(a);
 const wire=JSON.parse(v.versionText);
 assert.deepEqual(await call('triage_reviewed',{contractText:wire.contractText,contractPin:wire.contractPin,batchText:wire.batchText}),await triageReviewedInterpretations(wire.contractText,wire.contractPin,wire.batchText));
 assert.deepEqual(await call('challenge_claim',{artifact:a,maxScenarios:8}),await challengePortableKnowledge(a,{maxScenarios:8}));
 assert.deepEqual(await call('replay_investigation',{artifact:a}),await replayPortableKnowledge(a));
 const child=artifact(await publicResearchVersion('finance',true,v.digest),'Use revised declared input.');
 assert.deepEqual(await call('preview_revision',{parent:a,child}),await previewPortableRevision(a,child));
 const fork=await call('fork_investigation',{artifact:a});
 assert.deepEqual(fork,await forkPortableKnowledge(a));assert.notEqual(fork.childDigest,v.digest);
 assert.equal((await call('replay_investigation',{artifact:fork.artifact})).previousDigest,v.digest);
 assert.equal(JSON.stringify(a),before);
 const wrong={...a,versionDigest:'sha256:'+'0'.repeat(64)};
 assert.equal((await executeCore(request('replay_investigation',{artifact:wrong}))).code,'KERNEL_REFUSED');
});
test('rejects invalid, ambiguous, oversized, unauthorized and out-of-scope requests without inference or fallback',async()=>{
 for(const body of [
  JSON.stringify({profile:'sutra-core/v2',operation:'evaluate_graph',input:{graphText}}),
  '{"profile":"sutra-core/v1","operation":"evaluate_graph","operation":"fetch","input":{}}',
  request('fetch',{url:'https://example.org'}),
  request('evaluate_graph',{graphText,authority:'ALL'}),
  request('evaluate_graph',{graphText:'not a graph'}),
  request('challenge_claim',{artifact:{},maxScenarios:99}),
  request('evaluate_graph',{graphText:'x'.repeat(262144)}),
  request('evaluate_graph',{graphText:'é'.repeat(140000)})
 ]){
  const r=await executeCore(body);assert.equal(r.status,'refused');assert.equal(r.authority,'NONE');assert.equal(Object.hasOwn(r,'result'),false);
 }
});
