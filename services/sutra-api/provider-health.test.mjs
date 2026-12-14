import test from 'node:test';import assert from 'node:assert/strict';
import {emptyProviderHealth,observeProviderHealth,providerHealthView,routeOrder} from './provider-health.js';
test('two operational failures open a bounded circuit and success closes it',()=>{
 const now=1_000_000;let s=emptyProviderHealth('nvidia');
 s=observeProviderHealth(s,{provider:'nvidia',outcome:'UNAVAILABLE',latencyMs:1200},now);
 assert.equal(providerHealthView(s,'nvidia',now).circuit,'closed');
 s=observeProviderHealth(s,{provider:'nvidia',outcome:'TRANSPORT',latencyMs:800},now+1);
 const open=providerHealthView(s,'nvidia',now+1);assert.equal(open.circuit,'open');assert.ok(open.cooldownUntil>now+1);
 s=observeProviderHealth(s,{provider:'nvidia',outcome:'success',latencyMs:500,ttftMs:120,idleGapMs:80},open.cooldownUntil+1);
 const closed=providerHealthView(s,'nvidia',open.cooldownUntil+1);assert.equal(closed.circuit,'closed');assert.equal(closed.consecutiveFailures,0);assert.equal(closed.ttftMedianMs,120);
});
test('quota honors retry-after and non-operational terminations do not poison routing',()=>{
 const now=2_000_000;let s=observeProviderHealth(null,{provider:'groq',outcome:'QUOTA',retryAfterMs:45000,latencyMs:10},now);
 assert.equal(providerHealthView(s,'groq',now+44_999).circuit,'open');assert.equal(providerHealthView(s,'groq',now+45_001).circuit,'closed');
 s=observeProviderHealth(s,{provider:'groq',outcome:'MAX_TOKENS',latencyMs:100},now+46_000);
 assert.equal(s.consecutiveFailures,1,'max-token termination is recorded but does not add an operational failure');
});
test('route order preserves NVIDIA preference while excluding open circuits',()=>{
 const routes=[{provider:'nvidia'},{provider:'groq'}],now=3_000_000;
 const n=providerHealthView(observeProviderHealth(observeProviderHealth(null,{provider:'nvidia',outcome:'UNAVAILABLE'},now),{provider:'nvidia',outcome:'UNAVAILABLE'},now+1),'nvidia',now+1);
 const g=providerHealthView(null,'groq',now+1);
 assert.deepEqual(routeOrder(routes,[n,g],now+1).map(x=>x.provider),['groq']);
 assert.deepEqual(routeOrder(routes,[providerHealthView(null,'nvidia',now),g],now).map(x=>x.provider),['nvidia','groq']);
});
