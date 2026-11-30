import test from 'node:test';
import assert from 'node:assert/strict';
import {InferenceQuota,browserQuotaLimits} from '../quota.js';

const key='a'.repeat(64);
function context(){
 const data=new Map();
 const clone=value=>value===undefined?undefined:structuredClone(value);
 const tx={get:async k=>clone(data.get(k)),put:async(k,v)=>data.set(k,clone(v))};
 return {data,ctx:{storage:{transaction:async fn=>fn(tx)}}};
}
const env={SUTRA_MAX_DAILY_BROWSER_RETRIEVALS:'3',SUTRA_MAX_CLIENT_BROWSER_RETRIEVALS:'2',SUTRA_MAX_CONCURRENT_BROWSER_RETRIEVALS:'1',SUTRA_BROWSER_MIN_START_INTERVAL_MS:'20000'};
const body=(now)=>JSON.stringify({clientKey:key,day:new Date(now).toISOString().slice(0,10),admitUntil:now+4000});
const post=(path,payload)=>new Request('https://quota.internal'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:payload});

test('browser quota config is independently validated',()=>{
 assert.deepEqual(browserQuotaLimits(env),{max:3,perClient:2,maxConcurrent:1,minIntervalMs:20000});
 for(const bad of [
  {...env,SUTRA_MAX_DAILY_BROWSER_RETRIEVALS:'0'},
  {...env,SUTRA_MAX_CLIENT_BROWSER_RETRIEVALS:'4'},
  {...env,SUTRA_MAX_CONCURRENT_BROWSER_RETRIEVALS:'0'},
  {...env,SUTRA_BROWSER_MIN_START_INTERVAL_MS:'60001'}
 ])assert.equal(browserQuotaLimits(bad),null);
});

test('browser quota enforces concurrency, start spacing and per-client daily count atomically',async()=>{
 let now=Date.parse('2026-11-30T06:00:00.000Z');const {ctx}=context(),quota=new InferenceQuota(ctx,env,{clock:()=>now});
 const first=await quota.fetch(post('/browser-reserve',body(now)));assert.equal(first.status,200);const a=await first.json();assert.equal(a.allowed,true);assert.match(a.lease,/^[0-9a-f-]{36}$/i);
 const concurrent=await quota.fetch(post('/browser-reserve',body(now)));assert.equal(concurrent.status,429);assert.equal((await concurrent.json()).reason,'concurrency');
 assert.equal((await quota.fetch(post('/browser-release',JSON.stringify({lease:a.lease})))).status,200);
 const tooSoon=await quota.fetch(post('/browser-reserve',body(now)));assert.equal(tooSoon.status,429);assert.equal((await tooSoon.json()).reason,'rate');
 now+=20000;
 const second=await quota.fetch(post('/browser-reserve',body(now)));assert.equal(second.status,200);const b=await second.json();await quota.fetch(post('/browser-release',JSON.stringify({lease:b.lease})));
 now+=20000;
 const perClient=await quota.fetch(post('/browser-reserve',body(now)));assert.equal(perClient.status,429);assert.equal((await perClient.json()).reason,'daily');
});

test('browser quota keeps its counters separate from research quota routes',async()=>{
 let now=Date.parse('2026-11-30T07:00:00.000Z');const {ctx,data}=context();
 const mixedEnv={...env,SUTRA_MAX_DAILY_RESEARCH_SEARCHES:'100',SUTRA_MAX_CLIENT_RESEARCH_SEARCHES:'10',SUTRA_MAX_CONCURRENT_RESEARCH:'2'};
 const quota=new InferenceQuota(ctx,mixedEnv,{clock:()=>now});
 const research=await quota.fetch(post('/research-reserve',body(now)));assert.equal(research.status,200);const r=await research.json();
 const browser=await quota.fetch(post('/browser-reserve',body(now)));assert.equal(browser.status,200);const b=await browser.json();
 assert.equal(data.get('research-quota').total,1);assert.equal(data.get('browser-quota').total,1);
 await quota.fetch(post('/research-release',JSON.stringify({lease:r.lease})));await quota.fetch(post('/browser-release',JSON.stringify({lease:b.lease})));
});
