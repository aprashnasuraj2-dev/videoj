import test from 'node:test';import assert from 'node:assert/strict';import {inspectEvidenceDelta,verifyEvidenceDelta} from './evidence-delta.mjs';
const sourceRevision='a'.repeat(40),row={id:'V2-BENCH-003',sourceRevision,run:1,job:2,artifact:'https://github.com/aprashnasuraj2-dev/videoj/actions/runs/1/job/2',description:'Exact historical bounded acceptance evidence.'},base={verified:[],failureHistory:[{sourceRevision,conclusion:'failure'}]},current={verified:[row],failureHistory:[...base.failureHistory,{sourceRevision,conclusion:'cancelled'}]};
const run={id:1,head_sha:sourceRevision,status:'completed',conclusion:'success',run_attempt:2},job={id:2,run_id:1,head_sha:sourceRevision,status:'completed',conclusion:'success',run_attempt:2,steps:[{name:'Assert exact candidate revision',conclusion:'success'}]};
test('verified receipt is exact-run/job/attempt-bound and failure history retained',async()=>{const r=await verifyEvidenceDelta(base,current,async kind=>kind==='run'?run:job);assert.equal(r.eligible,true);assert.equal(r.addedFailures,1);assert.equal(r.addedReceipts,1);});
test('mutation, truncation, duplicate receipts and wrong artifact URL fail locally',()=>{for(const x of [{...current,failureHistory:[]},{...current,verified:[row,row]},{...current,verified:[{...row,artifact:'https://example.com/'}]}])assert.ok(inspectEvidenceDelta(base,x).errors.length);});
test('wrong SHA, skipped job, old attempt or missing checkout confirmation never promote',async()=>{for(const j of [{...job,head_sha:'b'.repeat(40)},{...job,conclusion:'skipped'},{...job,run_attempt:1},{...job,steps:[]}])assert.equal((await verifyEvidenceDelta(base,current,async kind=>kind==='run'?run:j)).eligible,false);});

test('a successful job cannot promote a gate when its named verification step is skipped or absent',async()=>{
 const candidate={...current,verified:[{...row,verificationSteps:['Exact acceptance fixture']}]};
 assert.equal((await verifyEvidenceDelta(base,candidate,async k=>k==='run'?run:job)).eligible,false);
 const withStep={...job,steps:[...job.steps,{name:'Exact acceptance fixture',conclusion:'success'}]};assert.equal((await verifyEvidenceDelta(base,candidate,async k=>k==='run'?run:withStep)).eligible,true);
 withStep.steps[1].conclusion='skipped';assert.equal((await verifyEvidenceDelta(base,candidate,async k=>k==='run'?run:withStep)).eligible,false);
});
