import test from 'node:test';import assert from 'node:assert/strict';
import {createExecutionRecord} from './execution-record.mjs';
const pins={manifest:'a'.repeat(64),definition:'b'.repeat(64)};
const base={mode:'byok',graph:{name:'consumer',front:'planner',digests:pins,question:'PRIVATE_QUESTION'},activity:{tools:2,events:['PRIVATE_TRACE']},result:{agentCalls:2,modelCalls:3,text:'PRIVATE_ANSWER',apiKey:'FIXTURE_SECRET',completedPeerInvocations:[{name:'study',front:'study',origin:'https://study.example',digests:pins,text:'PRIVATE_PEER'}],mcpRead:{origin:'https://records.example',endpoint:'https://records.example/mcp',reads:1,protocolVersion:'2026-07-28',toolProfile:'public_search',truthStatus:'unverified',query:'PRIVATE_QUERY'}}};
test('execution metadata is a narrow projection of completed identities and counts',()=>{
 const r=createExecutionRecord(base);assert.equal(r.authority,'browser-observed-metadata-only');assert.deepEqual(r.publication,{network:'consumer',front:'planner',digests:pins});assert.equal(r.completedSpecialists.length,1);assert.equal(r.publicMcpRead.completedReads,1);assert.equal(r.counts.logicalModelCalls,3);
 assert.doesNotMatch(JSON.stringify(r),/PRIVATE_|FIXTURE_SECRET/);
});
test('execution metadata refuses malformed pins, origins, counts and unsupported modes',()=>{
 for(const patch of [{mode:'local'},{graph:{...base.graph,digests:{...pins,definition:'bad'}}},{result:{...base.result,modelCalls:9}},{result:{...base.result,mcpRead:{...base.result.mcpRead,endpoint:'https://elsewhere.example/mcp'}}},{result:{...base.result,completedPeerInvocations:[{...base.result.completedPeerInvocations[0],origin:'https://x.example/?secret=bad'}]}}])assert.throws(()=>createExecutionRecord({...base,...patch}),/EXECUTION_RECORD_INVALID/);
});

test('bound root graph identity is separate from the published artifact identity',()=>{
 const r=createExecutionRecord({...base,result:{...base.result,boundRootGraphDigest:'c'.repeat(64)}});assert.equal(r.boundRootGraphDigest,'c'.repeat(64));assert.equal(r.publication.digests.definition,pins.definition);assert.throws(()=>createExecutionRecord({...base,result:{...base.result,boundRootGraphDigest:'bad'}}),/EXECUTION_RECORD_INVALID/);
});

test('local composition uses a distinct v2 record and never claims publication or external tools',()=>{
 const roles=['planner','specialist'],localComposition={name:'club',front:'planner',source:'generated',digests:{...pins,links:'c'.repeat(64)},roles,completedRoles:roles};
 const result={agentCalls:2,modelCalls:3,boundRootGraphDigest:'d'.repeat(64),localComposition};
 const record=createExecutionRecord({mode:'byok',graph:null,result,activity:{tools:1}});
 assert.equal(record.profile,'sutra-execution-record/v2');assert.equal(record.publication,null);assert.equal(record.localComposition.network,'club');assert.deepEqual(record.localComposition.completedRoles,roles);
 for(const patch of [{localComposition:{...localComposition,completedRoles:['planner']}},{workspaceMetadata:true},{groundedDecision:true},{completedPeerInvocations:base.result.completedPeerInvocations}])assert.throws(()=>createExecutionRecord({mode:'byok',graph:null,result:{...result,...patch},activity:{tools:1}}));
 assert.throws(()=>createExecutionRecord({mode:'public',graph:null,result,activity:{tools:1}}));
 assert.throws(()=>createExecutionRecord({mode:'byok',graph:base.graph,result,activity:{tools:1}}));
});

test('hybrid v3 records retain a distinct local identity and exactly one completed peer',()=>{
 const roles=['planner','specialist'],localComposition={name:'club',front:'planner',source:'imported',digests:{...pins,links:'c'.repeat(64)},roles,completedRoles:roles};
 const result={agentCalls:3,modelCalls:5,boundRootGraphDigest:'d'.repeat(64),localComposition,completedPeerInvocations:base.result.completedPeerInvocations};
 const record=createExecutionRecord({mode:'byok',graph:null,result,activity:{tools:2}});assert.equal(record.profile,'sutra-execution-record/v3');assert.equal(record.publication,null);assert.equal(record.completedSpecialists.length,1);assert.equal(record.localComposition.source,'imported');
 assert.throws(()=>createExecutionRecord({mode:'byok',graph:null,result:{...result,completedPeerInvocations:[...result.completedPeerInvocations,...result.completedPeerInvocations]},activity:{tools:2}}));
});