import test from 'node:test';import assert from 'node:assert/strict';import {createActivity} from './activity.mjs';
test('only observed starts count; duplicate and unpaired ends are ignored',()=>{const a=createActivity(),s={kind:'agent',phase:'start',id:'1',agent:'planner'};assert.ok(a.accept(s));assert.equal(a.accept(s),null);assert.equal(a.accept({kind:'agent',phase:'end',id:'unknown',status:'ok'}),null);assert.equal(a.snapshot().agents,1);assert.equal(a.accept({...s,phase:'end',status:'ok'}).state,'ok');});
test('handoff parent and model counters are derived from spans',()=>{const a=createActivity();a.accept({kind:'agent',phase:'start',id:'1',agent:'planner'});const child=a.accept({kind:'agent',phase:'start',id:'2',agent:'critic',parent:'1'});assert.equal(child.parent,'planner');a.accept({kind:'model_call',phase:'start',id:'3',parent:'2'});assert.equal(a.snapshot().models,1);a.finish('cancelled');assert.deepEqual(a.snapshot().nodes,[['planner','cancelled'],['critic','cancelled']]);});

test('stream progress aggregates exact monotonic counters without double counting or accepting raw text',()=>{
 const a=createActivity();a.accept({kind:'model_call',phase:'start',id:'m1'});const p={kind:'model_call',phase:'update',id:'m1',streamEvents:2,contentChars:12,toolFragments:1,content:'PRIVATE_TEXT'};
 assert.ok(a.accept(p));assert.ok(a.accept(p));assert.equal(a.accept({...p,streamEvents:1}),null);assert.equal(a.accept({...p,id:'unknown'}),null);
 a.accept({...p,streamEvents:3,contentChars:20});a.accept({kind:'model_call',phase:'end',id:'m1',status:'ok'});assert.equal(a.accept({...p,streamEvents:4}),null);
 a.accept({kind:'model_call',phase:'start',id:'m2'});a.accept({...p,id:'m2'});assert.deepEqual(a.snapshot().stream,{events:5,contentChars:32,toolFragments:2});assert.doesNotMatch(JSON.stringify(a.snapshot()),/PRIVATE_TEXT/);
});
