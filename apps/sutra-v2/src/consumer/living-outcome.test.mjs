import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {createLivingOutcome,parseLivingOutcome,reviseLivingOutcome,compareOutcomeRevisions} from './living-outcome.mjs';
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
