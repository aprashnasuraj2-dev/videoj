import test from 'node:test';import assert from 'node:assert/strict';
import {sealFixturePack} from './comparison-record.mjs';import {reevaluateFixturePack} from './offline-evaluation.mjs';
test('offline fixture evaluation verifies digest and performs zero external calls',async()=>{
 const pack=await sealFixturePack({taskId:'deadline-28d',rubricVersion:'deadline-rubric/v1',startIso:'2026-12-13T00:00:00.000Z',endExclusiveIso:'2027-01-10T00:00:00.000Z',referenceRecords:[{id:'qnx',deadline:'2026-12-20',url:'https://qnx.test/'}]});
 const r=await reevaluateFixturePack(pack,{answerText:'qnx closes Dec 20 2026 https://qnx.test/'});assert.equal(r.integrity,'verified');assert.equal(r.networkCalls,0);assert.equal(r.modelCalls,0);assert.deepEqual(r.answer.matched,['qnx']);
 const changed=structuredClone(pack);changed.fixture.referenceRecords[0].deadline='2026-12-21';await assert.rejects(reevaluateFixturePack(changed),/COMPARISON_RECORD_INVALID/);
});

test('translation fixture replays required-date preservation without model or network calls',async()=>{
 const pack=await sealFixturePack({taskId:'translation-date',rubricVersion:'translation-date/v1',startIso:'2026-12-20T00:00:00.000Z',endExclusiveIso:'2026-12-21T00:00:00.000Z',referenceRecords:[],translationRequiredDate:'December 20, 2026',sourceLabel:'deterministic translation-date reference'});
 const pass=await reevaluateFixturePack(pack,{answerText:'Meet on Dec 20 2026.'});assert.equal(pass.integrity,'verified');assert.equal(pass.networkCalls,0);assert.equal(pass.modelCalls,0);assert.equal(pass.answer.state,'pass');
 const conflict=await reevaluateFixturePack(pack,{answerText:'Meet on Dec 20 2024.'});assert.equal(conflict.answer.state,'conflict');
});
