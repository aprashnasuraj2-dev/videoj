import test from 'node:test';
import assert from 'node:assert/strict';
import {createDecisionWorkspace,planGraph,replayDecision} from './decision.mjs';
import {executeCore} from '../../../../packages/sutra-knowledge/public-core.js';
const fixture={months:'24',a:'1000',setup:'2000',b:'800',intro:'12',renewal:'1200'};
test('canonical decision reversal, exact receipts and independently replayed results',async()=>{
 const workspace=createDecisionWorkspace();
 const first=await workspace.compare(fixture);
 assert.deepEqual([first.a,first.b,first.savings,first.winner],[2600000n,2400000n,200000n,'B']);
 assert.equal(first.parent,null);
 const revised=await workspace.compare({...fixture,months:'36'});
 assert.deepEqual([revised.a,revised.b,revised.savings,revised.winner],[3800000n,3840000n,40000n,'A']);
 assert.equal(revised.parent,first.record);
 assert.ok(revised.impact.affected.includes('aTotal'));
 assert.ok(revised.impact.affected.includes('bTotal'));
 assert.ok(revised.impact.unaffected.includes('aRate'));
 assert.ok(revised.stats.reused.includes('aRate'));
 assert.notEqual(revised.record.graphDigest,first.record.graphDigest);
 for(const record of [first.record,revised.record]){
  assert.equal(await replayDecision(record),true);
  const r=await executeCore(JSON.stringify({profile:'sutra-core/v1',operation:'replay_graph',input:{graphText:record.graphText,reportText:record.reportText}}));
  assert.equal(r.status,'completed');assert.equal(r.result,true);
  assert.equal(await replayDecision({...record,reportText:record.reportText+' '}),false);
  assert.equal(await replayDecision({...record,graphDigest:'wrong'}),false);
 }
 const tie=await workspace.compare({...fixture,months:'34'});
 assert.deepEqual([tie.a,tie.b,tie.savings,tie.winner],[3600000n,3600000n,0n,'Tie']);
});
test('admission does not invent missing values and preserves prior valid decision',async()=>{
 const w=createDecisionWorkspace(),first=await w.compare(fixture);
 for(const p of [{...fixture,a:''},{...fixture,months:'0'},{...fixture,months:'121'},{...fixture,renewal:'-1'},{...fixture,b:'1.001'},{...fixture,intro:'0.5'},{...fixture,setup:undefined}]){
  await assert.rejects(w.compare(p));
 }
 const {setup,...missing}=fixture;assert.throws(()=>planGraph(missing));
 const next=await w.compare({...fixture,months:'36'});
 assert.equal(next.parent,first.record);
});
test('promotion boundaries and decimal amounts',async()=>{
 const w=createDecisionWorkspace();
 const p={months:'1',a:'0.30',setup:'0.10',b:'0.20',intro:'12',renewal:'0.50'};
 assert.deepEqual([(await w.compare(p)).a,(await w.compare(p)).b],[40n,20n]);
 const r=await w.compare({...p,intro:'0'});assert.equal(r.b,50n);
 const s=await w.compare({...p,months:'12'});assert.equal(s.b,240n);
});
test('overlapping calls fail explicitly and do not replace accepted result',async()=>{
 const w=createDecisionWorkspace(),first=w.compare(fixture);
 await assert.rejects(w.compare({...fixture,months:'36'}),/COMPARISON_BUSY/);
 assert.equal((await first).winner,'B');
 assert.equal((await w.compare({...fixture,months:'36'})).winner,'A');
});
