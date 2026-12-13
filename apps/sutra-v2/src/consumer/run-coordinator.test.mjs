import test from 'node:test';import assert from 'node:assert/strict';import {createRunPlan,createComparisonCoordinator} from './run-coordinator.mjs';
const plan=()=>createRunPlan({taskId:'deadline-28d',rubricVersion:'v1',mode:'byok',routeRef:'acct-1',provider:'groq',model:'m1',rootNetwork:{name:'learner',definitionDigest:'a'.repeat(64)},peerPin:{url:'https://peer.test/agents/deadline',manifestDigest:'b'.repeat(64),definitionDigest:'c'.repeat(64)}});
test('comparison gives arms isolated histories and fixed route',async()=>{
 const seen=[];const c=createComparisonCoordinator({now:(()=>{let n=0;return()=>++n;})(),executeArm:async x=>{seen.push(x);x.history.push(x.name);return {routeRef:'acct-1',provider:'groq',model:'m1',answer:x.name};}});
 const r=await c.run({plan:plan(),task:'find deadlines',rubric:{id:'r'}});assert.equal(r.comparable,true);assert.deepEqual(seen.map(x=>x.history),[['baseline'],['peer']]);assert.equal(seen[0].peerPin,null);assert.ok(seen[1].peerPin);
});
test('route change makes pair incomplete instead of silently comparable',async()=>{
 let n=0;const c=createComparisonCoordinator({executeArm:async()=>({routeRef:'acct-1',provider:'groq',model:++n===1?'m1':'m2'})});
 const r=await c.run({plan:plan(),task:'x',rubric:{id:'r'}});assert.equal(r.comparable,false);assert.equal(r.arms.b.error,'ROUTE_CHANGED');
});
test('provider change makes pair incomplete even when routeRef and model are forged equal',async()=>{
 let n=0;const c=createComparisonCoordinator({executeArm:async()=>({routeRef:'acct-1',provider:++n===1?'groq':'nvidia',model:'m1'})});
 const r=await c.run({plan:plan(),task:'x',rubric:{id:'r'}});assert.equal(r.comparable,false);assert.equal(r.arms.b.error,'ROUTE_CHANGED');
});
test('stop cancels queued second arm',async()=>{
 let release;const first=new Promise(r=>release=r);const c=createComparisonCoordinator({executeArm:async({signal})=>{await first;if(signal.aborted)throw Object.assign(Error(),{code:'CANCELLED'});return {routeRef:'acct-1',provider:'groq',model:'m1'};}});
 const pending=c.run({plan:plan(),task:'x',rubric:{id:'r'}});c.stop();release();const r=await pending;assert.equal(r.status,'incomplete');assert.equal(r.arms.a.status,'cancelled');
});
