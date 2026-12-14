import test from 'node:test';import assert from 'node:assert/strict';import {createRunPlan,createComparisonCoordinator} from './run-coordinator.mjs';
const plan=()=>createRunPlan({taskId:'deadline-28d',rubricVersion:'v1',mode:'byok',routeRef:'acct-1',provider:'groq',model:'m1',rootNetwork:{name:'learner',definitionDigest:'a'.repeat(64)},peerPin:{url:'https://peer.test/agents/deadline',manifestDigest:'b'.repeat(64),definitionDigest:'c'.repeat(64)}});
test('three comparison arms have isolated state, equal ceilings and fixed route',async()=>{
 const seen=[];const c=createComparisonCoordinator({now:(()=>{let n=0;return()=>++n;})(),executeArm:async x=>{seen.push(x);x.history.push(x.name);x.budget.remaining--;return {routeRef:'acct-1',provider:'groq',model:'m1',answer:x.name};}});
 const r=await c.run({plan:plan(),task:'find deadlines',rubric:{id:'r'}});assert.equal(r.comparable,true);assert.deepEqual(seen.map(x=>x.history),[['direct'],['baseline'],['peer']]);assert.deepEqual(seen.map(x=>x.budget.remaining),[11,11,11]);assert.equal(seen[0].peerPin,null);assert.equal(seen[1].peerPin,null);assert.ok(seen[2].peerPin);
});
test('route or provider change makes experiment incomplete instead of silently comparable',async()=>{
 let n=0;const c=createComparisonCoordinator({executeArm:async()=>({routeRef:'acct-1',provider:++n===3?'nvidia':'groq',model:'m1'})});const r=await c.run({plan:plan(),task:'x',rubric:{id:'r'}});assert.equal(r.comparable,false);assert.equal(r.arms.b.error,'ROUTE_CHANGED');
});
test('model change in SUTRA-alone arm invalidates the whole comparison',async()=>{
 let n=0;const c=createComparisonCoordinator({executeArm:async()=>({routeRef:'acct-1',provider:'groq',model:++n===2?'m2':'m1'})});const r=await c.run({plan:plan(),task:'x',rubric:{id:'r'}});assert.equal(r.comparable,false);assert.equal(r.arms.a.error,'ROUTE_CHANGED');
});
test('stop cancels current and queued arms',async()=>{
 let release;const first=new Promise(r=>release=r);const c=createComparisonCoordinator({executeArm:async({signal})=>{await first;if(signal.aborted)throw Object.assign(Error(),{code:'CANCELLED'});return {routeRef:'acct-1',provider:'groq',model:'m1'};}});
 const pending=c.run({plan:plan(),task:'x',rubric:{id:'r'}});c.stop();release();const r=await pending;assert.equal(r.status,'incomplete');assert.equal(r.arms.direct.status,'cancelled');assert.equal(r.arms.a.status,'cancelled');assert.equal(r.arms.b.status,'cancelled');
});
