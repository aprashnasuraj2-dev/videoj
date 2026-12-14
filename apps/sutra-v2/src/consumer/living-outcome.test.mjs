import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {createLivingOutcome,parseLivingOutcome,reviseLivingOutcome,compareOutcomeRevisions,createOutcomeDependencies,compareOutcomeDependencies,planOutcomeRefresh} from './living-outcome.mjs';
import {createTaskBrief,formatTaskBrief} from './task-brief.mjs';
import {createExecutionRecord} from './execution-record.mjs';
const brief=createTaskBrief({goal:'Plan a club',facts:'Three volunteers',constraints:'No venue budget',outcome:'Schedule'});
const execution=createExecutionRecord({mode:'byok',graph:{name:'consumer',front:'planner',digests:{manifest:'a'.repeat(64),definition:'b'.repeat(64)}},result:{agentCalls:1,modelCalls:1},activity:{tools:0}});
test('local outcome roundtrip and manual revision preserve historic context',async()=>{
 const v=createLivingOutcome({brief});assert.equal(v.execution,null);assert.deepEqual(parseLivingOutcome(JSON.stringify(v)),v);
 const next=await reviseLivingOutcome(v,'Human correction');assert.equal(next.revision,2);assert.equal(next.parentDigest,createHash('sha256').update(JSON.stringify(v)).digest('hex'));assert.deepEqual(next.brief,v.brief);assert.equal(next.notes,'Human correction');
});
test('metadata-only outcome excludes task content and opt-in retained text round trips',()=>{
 const v=createLivingOutcome({execution});assert.equal(v.question,null);assert.equal(v.modelAnswer,null);
 const withText=createLivingOutcome({brief,question:formatTaskBrief(brief),modelAnswer:'Unverified answer',execution});assert.deepEqual(parseLivingOutcome(JSON.stringify(withText)),withText);
});
test('strict outcome rejects unknown fields, false metadata, mismatched context and invalid lineage',()=>{
 const v=createLivingOutcome({execution});for(const x of [{...v,apiKey:'secret'},{...v,execution:{...execution,apiKey:'secret'}},{...v,execution:{...execution,counts:{...execution.counts,logicalModelCalls:99}}},{...v,revision:2},{...v,brief,question:'different'},{...v,execution:null,brief,modelAnswer:'not executed'}])assert.throws(()=>parseLivingOutcome(JSON.stringify(x)));
 assert.throws(()=>parseLivingOutcome('{"profile":"x","profile":"y"}'));
});

test('local composition record round trips without falsely declaring a public publication',()=>{
 const roles=['planner','specialist'],record=createExecutionRecord({mode:'byok',graph:null,result:{agentCalls:2,modelCalls:3,boundRootGraphDigest:'d'.repeat(64),localComposition:{name:'club',front:'planner',source:'imported',digests:{manifest:'a'.repeat(64),definition:'b'.repeat(64),links:'c'.repeat(64)},roles,completedRoles:roles}},activity:{tools:1}});
 const v=createLivingOutcome({execution:record});assert.deepEqual(parseLivingOutcome(JSON.stringify(v)),v);
 assert.throws(()=>parseLivingOutcome(JSON.stringify({...v,execution:{...record,profile:'sutra-execution-record/v1'}})));
});

test('local revision comparison checks adjacency, parent content and historical field preservation',async()=>{
 const parent=createLivingOutcome({brief}),child=await reviseLivingOutcome(parent,'New notes');
 const c=await compareOutcomeRevisions(parent,child);assert.equal(c.validNotesRevision,true);assert.deepEqual(c.changedFields,['notes']);
 const changed={...child,brief:{...brief,goal:'Different goal'}};const x=await compareOutcomeRevisions(parent,changed);assert.equal(x.parentMatches,true);assert.equal(x.notesOnly,false);assert.equal(x.validNotesRevision,false);
 const wrong=await compareOutcomeRevisions({...parent,notes:'Changed parent'},child);assert.equal(wrong.parentMatches,false);assert.equal(wrong.validNotesRevision,false);
 const reordered=JSON.parse(JSON.stringify(parent,null,2));assert.equal((await compareOutcomeRevisions(reordered,child)).validNotesRevision,true);
});


test('living outcome records bounded external refresh dependencies without tool arguments',()=>{
 const result={peerReadReceipts:[{origin:'https://peer.example',name:'deadline_desk',endpoint:'https://peer.example/mcp',tool:'find_open_calls',capturedAt:123,resultDigest:'c'.repeat(64),digests:{definition:'d'.repeat(64)}}]};
 const dependencies=createOutcomeDependencies(result);assert.equal(dependencies.length,1);assert.equal(JSON.stringify(dependencies).includes('arguments'),false);
 const v=createLivingOutcome({execution,dependencies});assert.equal(v.profile,'sutra-living-outcome/v2');assert.deepEqual(parseLivingOutcome(JSON.stringify(v)),v);
});

test('dependency comparison identifies only changed source observations',()=>{
 const a=[{id:'peer-read:0',kind:'peer-mcp-read',origin:'https://peer.example',network:'deadline_desk',endpoint:'https://peer.example/mcp',tool:'find_open_calls',capturedAt:1,resultDigest:'a'.repeat(64),artifactDigest:'b'.repeat(64),truthStatus:'unverified'}];
 const unchanged=compareOutcomeDependencies(a,[{...a[0],capturedAt:2}]);assert.equal(unchanged.needsReview,false);
 const changed=compareOutcomeDependencies(a,[{...a[0],capturedAt:2,resultDigest:'c'.repeat(64)}]);assert.equal(changed.needsReview,true);assert.equal(changed.changed.length,1);assert.equal(changed.refreshScope.length,1);
});

test('legacy v1 living outcomes remain readable without inventing dependencies',()=>{
 const v2=createLivingOutcome({brief}),{dependencies,...legacy}=v2;legacy.profile='sutra-living-outcome/v1';assert.deepEqual(parseLivingOutcome(JSON.stringify(legacy)),legacy);
});

test('artifact-only and result-only dependency changes stay distinguishable',()=>{
 const base={id:'peer-read:0',kind:'peer-mcp-read',origin:'https://peer.example',network:'deadline_desk',endpoint:'https://peer.example/mcp',tool:'find_open_calls',capturedAt:1,resultDigest:'a'.repeat(64),artifactDigest:'b'.repeat(64),truthStatus:'unverified'};
 const artifactOnly=compareOutcomeDependencies([base],[{...base,capturedAt:2,artifactDigest:'c'.repeat(64)}]);
 assert.equal(artifactOnly.needsReview,true);assert.equal(artifactOnly.changed.length,1);assert.equal(artifactOnly.changed[0].artifactChanged,true);assert.equal(artifactOnly.changed[0].resultChanged,false);
 const resultOnly=compareOutcomeDependencies([base],[{...base,capturedAt:2,resultDigest:'d'.repeat(64)}]);
 assert.equal(resultOnly.needsReview,true);assert.equal(resultOnly.changed.length,1);assert.equal(resultOnly.changed[0].artifactChanged,false);assert.equal(resultOnly.changed[0].resultChanged,true);
});

test('selective refresh only maps changed dependencies to explicitly bound claims',()=>{
 const base={id:'peer-read:0',kind:'peer-mcp-read',origin:'https://peer.example',network:'deadline_desk',endpoint:'https://peer.example/mcp',tool:'find_open_calls',capturedAt:1,resultDigest:'a'.repeat(64),artifactDigest:'b'.repeat(64),truthStatus:'unverified'},next={...base,capturedAt:2,resultDigest:'c'.repeat(64)};
 const broad=planOutcomeRefresh([base],[next]);assert.equal(broad.needsReview,true);assert.equal(broad.fullAnswerReview,true);assert.deepEqual(broad.impacts[0].claimIds,[]);assert.equal(broad.impacts[0].change,'result');
 const selective=planOutcomeRefresh([base],[next],{bindings:[{origin:base.origin,network:base.network,endpoint:base.endpoint,tool:base.tool,claimIds:['deadline-summary','recommendation-1']}]});
 assert.equal(selective.fullAnswerReview,false);assert.equal(selective.impacts[0].scope,'selective-claims');assert.deepEqual(selective.impacts[0].claimIds,['deadline-summary','recommendation-1']);
});

test('selective refresh treats artifact changes as recalculation triggers and rejects ambiguous bindings',()=>{
 const base={id:'peer-read:0',kind:'peer-mcp-read',origin:'https://peer.example',network:'deadline_desk',endpoint:'https://peer.example/mcp',tool:'find_open_calls',capturedAt:1,resultDigest:'a'.repeat(64),artifactDigest:'b'.repeat(64),truthStatus:'unverified'},next={...base,capturedAt:2,artifactDigest:'c'.repeat(64)};
 const binding={origin:base.origin,network:base.network,endpoint:base.endpoint,tool:base.tool,claimIds:['deadline-summary']},plan=planOutcomeRefresh([base],[next],{bindings:[binding]});
 assert.equal(plan.impacts[0].change,'artifact');assert.equal(plan.fullAnswerReview,false);
 assert.throws(()=>planOutcomeRefresh([base],[next],{bindings:[binding,binding]}),/LIVING_OUTCOME_INVALID/);
 assert.throws(()=>planOutcomeRefresh([base],[next],{bindings:[{...binding,endpoint:'https://evil.example/mcp'}]}),/LIVING_OUTCOME_INVALID/);
});
