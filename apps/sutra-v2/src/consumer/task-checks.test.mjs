import test from 'node:test';import assert from 'node:assert/strict';import {createDeadlineWindow,evaluateDeadlineRecords,compareAnswerToReference,checkRequiredDate} from './task-checks.mjs';
const w=createDeadlineWindow('2026-12-13T00:00:00.000Z',28);
test('deadline checks distinguish matched duplicate expired and ambiguous records',()=>{
 const r=evaluateDeadlineRecords([{id:'a',deadline:'2026-12-20',url:'https://x.test/a'},{id:'a',deadline:'2026-12-20',url:'https://x.test/a'},{id:'b',deadline:'2027-02-01',url:'https://x.test/b'},{id:'c'}],w);
 assert.equal(r.matched.length,1);assert.deepEqual(r.duplicates,['a']);assert.deepEqual(r.expired,['b']);assert.equal(r.ambiguous.length,1);
});
test('record comparison never awards unsupported matches',()=>{const ref=[{id:'a',deadline:'2026-12-20',url:'https://x.test/a'}];assert.deepEqual(compareAnswerToReference(ref,ref,w),{state:'known',correct:1,conflicts:0,missing:[],referenceCount:1,answerCount:1});});
test('translation date check catches conflict and omission',()=>{assert.equal(checkRequiredDate('Meet December 20, 2024').state,'conflict');assert.equal(checkRequiredDate('Meet soon').state,'omitted');assert.equal(checkRequiredDate('Meet December 20, 2026').state,'pass');});
