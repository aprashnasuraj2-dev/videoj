import test from 'node:test';import assert from 'node:assert/strict';
import {emptyProviderHealth,observeProviderHealth,providerHealthView,routeOrder} from '../provider-health.js';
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


test('first-token and inter-token timeout outcomes are operational failures',()=>{let s=emptyProviderHealth('nvidia'),now=4_000_000;s=observeProviderHealth(s,{provider:'nvidia',outcome:'TTFT_TIMEOUT',latencyMs:15000},now);s=observeProviderHealth(s,{provider:'nvidia',outcome:'IDLE_TIMEOUT',latencyMs:12000,idleGapMs:12000},now+1);const v=providerHealthView(s,'nvidia',now+1);assert.equal(v.circuit,'open');assert.equal(v.lastOutcome,'IDLE_TIMEOUT');});


test('caller cancellation is observed without degrading provider availability or latency score',()=>{
 const now=5_000_000,s=observeProviderHealth(emptyProviderHealth('nvidia'),{provider:'nvidia',outcome:'CANCELLED',latencyMs:300000,ttftMs:200000,idleGapMs:100000},now),v=providerHealthView(s,'nvidia',now);
 assert.equal(v.circuit,'closed');assert.equal(v.score,100);assert.equal(v.failures,0);assert.equal(v.consecutiveFailures,0);assert.equal(v.cancelled,1);assert.equal(v.samples,0);assert.equal(v.latencyP95Ms,null);
});

test('max-token and content-filter terminals remain distinct observations, not provider availability failures',()=>{
 let s=emptyProviderHealth('groq'),now=6_000_000;
 s=observeProviderHealth(s,{provider:'groq',outcome:'MAX_TOKENS',latencyMs:100},now);
 s=observeProviderHealth(s,{provider:'groq',outcome:'CONTENT_FILTER',latencyMs:120},now+1);
 const v=providerHealthView(s,'groq',now+1);assert.equal(v.circuit,'closed');assert.equal(v.failures,0);assert.equal(v.consecutiveFailures,0);assert.equal(v.score,100);assert.equal(s.outcomes.MAX_TOKENS,1);assert.equal(s.outcomes.CONTENT_FILTER,1);
});


test('provider telemetry reports completion, fallback and bounded token distributions',()=>{
 let s=emptyProviderHealth('groq'),now=7_000_000;
 s=observeProviderHealth(s,{provider:'groq',outcome:'success',latencyMs:400,ttftMs:80,idleGapMs:20,reportedTokens:120,fallback:true},now);
 s=observeProviderHealth(s,{provider:'groq',outcome:'success',latencyMs:600,ttftMs:100,idleGapMs:40,reportedTokens:240,fallback:false},now+1);
 s=observeProviderHealth(s,{provider:'groq',outcome:'UNAVAILABLE',latencyMs:700,fallback:true},now+2);
 const v=providerHealthView(s,'groq',now+2);assert.equal(v.observedAttempts,3);assert.equal(v.completionRatePermille,667);assert.equal(v.fallbackSelections,2);assert.equal(v.fallbackRatePermille,667);assert.equal(v.reportedTokenTotal,360);assert.equal(v.reportedTokenMedian,120);assert.equal(v.reportedTokenP95,240);
});

test('older persisted health state upgrades additively without inventing observations',()=>{
 const old={...emptyProviderHealth('nvidia')};delete old.fallbackSelections;delete old.reportedTokenTotal;delete old.tokenSamples;const v=providerHealthView(old,'nvidia',8_000_000);assert.equal(v.fallbackSelections,0);assert.equal(v.reportedTokenTotal,0);assert.equal(v.reportedTokenMedian,null);assert.equal(v.completionRatePermille,null);
});


test('malformed persisted provider health fails closed instead of influencing routing',()=>{
 const base=emptyProviderHealth('nvidia'),oneSuccess={...base,successes:1,outcomes:{...base.outcomes,success:1}};
 for(const bad of [{...base,profile:'other'},{...base,provider:'groq'},{...base,latencySamples:[-1]},{...base,outcomes:{success:1}},{...base,cooldownUntil:-1},{...base,tokenSamples:[300001]},{...oneSuccess,successes:2},{...base,failures:1},{...base,cancelled:1},{...oneSuccess,fallbackSelections:2},{...base,reportedTokenTotal:1,tokenSamples:[2]}])assert.throws(()=>providerHealthView(bad,'nvidia'),/PROVIDER_HEALTH_STATE/);
 assert.throws(()=>routeOrder([{provider:'nvidia'}],[{provider:'nvidia',circuit:'poisoned',cooldownUntil:Number.MAX_SAFE_INTEGER}],0),/PROVIDER_HEALTH_ROUTES/);assert.throws(()=>routeOrder([{provider:'nvidia'}],[{provider:'nvidia',circuit:'closed',cooldownUntil:0},{provider:'nvidia',circuit:'open',cooldownUntil:10}],0),/PROVIDER_HEALTH_ROUTES/);
});


test('provider health accepts real 2026 epoch timestamps and opens/closes circuits normally',()=>{
 const now=Date.parse('2026-12-14T03:30:00.000Z');assert.ok(now>1e12);
 let s=emptyProviderHealth('nvidia');s=observeProviderHealth(s,{provider:'nvidia',outcome:'UNAVAILABLE',latencyMs:1200},now);s=observeProviderHealth(s,{provider:'nvidia',outcome:'TRANSPORT',latencyMs:900},now+1);
 const open=providerHealthView(s,'nvidia',now+1);assert.equal(open.circuit,'open');assert.ok(open.cooldownUntil>now);
 s=observeProviderHealth(s,{provider:'nvidia',outcome:'success',latencyMs:400},open.cooldownUntil+1);
 const closed=providerHealthView(s,'nvidia',open.cooldownUntil+1);assert.equal(closed.circuit,'closed');assert.equal(closed.updatedAt,open.cooldownUntil+1);
 assert.deepEqual(routeOrder([{provider:'nvidia'}],[closed],open.cooldownUntil+1).map(x=>x.provider),['nvidia']);
});


test('cancelled fallback selection remains bounded telemetry without counting as provider completion evidence',()=>{
 const now=Date.parse('2026-12-14T04:00:00.000Z');let s=emptyProviderHealth('groq');
 s=observeProviderHealth(s,{provider:'groq',outcome:'CANCELLED',fallback:true},now);
 let v=providerHealthView(s,'groq',now);assert.equal(v.observedAttempts,0);assert.equal(v.completionRatePermille,null);assert.equal(v.fallbackSelections,1);assert.equal(v.fallbackRatePermille,1000);
 s=observeProviderHealth(s,{provider:'groq',outcome:'success',fallback:false,reportedTokens:10},now+1);v=providerHealthView(s,'groq',now+1);assert.equal(v.observedAttempts,1);assert.equal(v.completionRatePermille,1000);assert.equal(v.fallbackRatePermille,500);
});
