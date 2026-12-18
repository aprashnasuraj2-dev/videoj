import {test} from 'node:test';
import assert from 'node:assert/strict';
import {durableReviewAlarm,durableReviewRequest,serveDurableReview,reviewClockPolicy,reviewRetryDecision} from '../durable-review.js';

const mockStorage=()=>{
 let data=new Map(),alarm=null,tail=Promise.resolve();
 const api={async get(k){return structuredClone(data.get(k));},async put(k,v){data.set(k,structuredClone(v));},async delete(k){data.delete(k);},
  async setAlarm(n){alarm=n;},async deleteAlarm(){alarm=null;},get nextAlarm(){return alarm;},
  transaction(fn){const p=tail.then(()=>fn(api));tail=p.catch(()=>{});return p;}};
 return api;
};
const init=()=>{
 let now=Date.parse('2026-12-18T11:30:00Z');
 const ip='192.0.2.10',counters=new Map(),global='sutra-inference-global-v1';
 const env={SUTRA_DURABLE_REVIEW:'true',SUTRA_ALLOWED_ORIGIN:'https://sutra.test',SUTRA_CLIENT_HASH_SECRET:'x'.repeat(32),SUTRA_QUOTA:{idFromName:name=>name,get(name){
  let object=counters.get(name);
  if(!object){object={env,ctx:{storage:mockStorage()},clock:()=>now};counters.set(name,object);}
  return {fetch:r=>durableReviewRequest(object,r,new URL(r.url).pathname)};
 }}};
 const send=(path,body,origin='https://sutra.test',who=ip)=>serveDurableReview(new Request('https://sutra.test/api/reviews/'+path,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,'CF-Connecting-IP':who},body:JSON.stringify(body)}),env,'/api/reviews/'+path,now);
 const owner=()=>[...counters.entries()].find(([k])=>k!==global)?.[1];
 const tick=async fn=>{now=owner().ctx.storage.nextAlarm;await durableReviewAlarm(owner(),fn);};
 return {env,send,tick,owner,get now(){return now}};
};
const question='Compare weekday and Saturday schedules and give a conditional recommendation.';
const token='a'.repeat(64),wrong='b'.repeat(64);
test('real persisted workflow resumes critic after throttling without replaying analyst; retrieval needs the bearer',async()=>{
 const h=init(),calls=[];
 const created=await h.send('start',{token,question});
 assert.equal(created.status,202);const draft=await created.json(),handle=draft.handle;
 const read=(t=token)=>h.send('status',{token:t,handle}).then(r=>r.json());
 assert.equal((await read(wrong)).error.code,'REVIEW_NOT_FOUND');
 const model=async(_,s,now)=>{calls.push(s.step);if(s.step===1&&s.attempts===0)return {wait:'DAILY',nextAt:now+3600000};
  if(s.step===2){assert.deepEqual(s.notes.map(x=>x.stage),['analyst','critic']);return {text:'The final recommendation draws on both reviews.'};}
  return {text:s.step===0?'Raw analyst output':'Raw critic output'};};
 await h.tick(model);await h.tick(model);
 const queued=await read();assert.equal(queued.reason,'DAILY');assert.deepEqual(queued.completed,['analyst']);assert.ok(!JSON.stringify(queued).includes('Raw analyst output'));
 await h.tick(model);await h.tick(model);
 const complete=await h.send('status',{token,handle},undefined,'198.51.100.2').then(r=>r.json());
 assert.equal(complete.state,'completed');assert.equal(complete.answer,'The final recommendation draws on both reviews.');assert.deepEqual(calls,[0,1,1,2]);
 await h.tick(model);assert.equal((await read()).error.code,'REVIEW_NOT_FOUND');assert.deepEqual(calls,[0,1,1,2]);
});
test('a duplicate start is idempotent; another token cannot replace or stop it; deletion suppresses a late result',async()=>{
 const h=init(),first=await h.send('start',{token,question}),handle=(await first.json()).handle;
 assert.equal((await h.send('start',{token,question})).status,200);
 assert.equal((await h.send('start',{token:wrong,question})).status,409);
 assert.equal((await h.send('delete',{token:wrong,handle})).status,404);
 await h.tick(async()=>{assert.equal((await h.send('delete',{token,handle})).status,200);return {text:'late text'};});
 assert.equal((await h.send('status',{token,handle})).status,404);
 assert.equal(h.owner().ctx.storage.nextAlarm,null);
});
test('question validation and origin checks precede job creation',async()=>{
 const h=init();
 assert.equal((await h.send('start',{token,question},'https://unrelated.test')).status,403);
 assert.equal((await h.send('start',{token,question:'Recommend something using sk-'+('z'.repeat(32))})).status,400);
 assert.equal((await h.send('start',{token,question:'Calculate the percentage of 15.'})).status,400);
 assert.equal(h.owner(),undefined);
});
test('shared conservative minute budget refuses excess without changing public inference caps',async()=>{
 const h=init(),global=h.env.SUTRA_QUOTA.get('sutra-inference-global-v1');
 const pay=cost=>global.fetch(new Request('https://review.internal/durable-review/pace',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({cost})}));
 assert.equal((await pay(8000)).status,200);assert.equal((await pay(8000)).status,200);assert.equal((await pay(1)).status,429);
 assert.equal(reviewClockPolicy.jobTtl,28*3600000);
});

test('provider Retry-After may cross midnight, while a confirmed SUTRA daily cap uses UTC rollover',()=>{
 const now=Date.parse('2026-12-18T23:58:00Z'),retryAfter=now+7200000;
 assert.deepEqual(reviewRetryDecision({now,attempts:2,retryAfter}),{wait:'PROVIDER',nextAt:retryAfter});
 assert.deepEqual(reviewRetryDecision({now,quotaScope:'attempt-daily',retryAfter}),{wait:'DAILY',nextAt:Date.parse('2026-12-19T00:01:00Z')});
 assert.deepEqual(reviewRetryDecision({now,quotaScope:'concurrency'}),{wait:'CAPACITY',nextAt:now+60000});
 assert.deepEqual(reviewRetryDecision({now,attempts:2}),{wait:'PROVIDER',nextAt:now+1800000});
});
test('a resumed critic keeps the analyst and publishes only bounded route facts',async()=>{
 const h=init();const reply=await h.send('start',{token,question});const {handle}=await reply.json();
 const read=()=>h.send('status',{token,handle}).then(r=>r.json());
 await h.tick(async()=>({text:'analyst checkpoint',routing:{stage:'analyst',observations:[{kind:'provider-attempt',provider:'nvidia',fallback:false}]}}));
 await h.tick(async(_,s,now)=>({wait:'PROVIDER',nextAt:now+60000,routing:{stage:'critic',observations:[{kind:'provider-result',provider:'nvidia',outcome:'QUOTA'},{kind:'provider-result',provider:'groq',outcome:'QUOTA'}]}}));
 const prior=await read();assert.equal(prior.routing.stage,'critic');assert.deepEqual(prior.completed,['analyst']);assert.doesNotMatch(JSON.stringify(prior),/analyst checkpoint/);
 await h.tick(async(_,s)=>{assert.equal(s.notes[0].text,'analyst checkpoint');return {text:'critic checkpoint',routing:{stage:'critic',observations:[{kind:'provider-attempt',provider:'groq',fallback:true}]}};});
 const resumed=await read();assert.deepEqual(resumed.completed,['analyst','critic']);assert.equal(resumed.routeHistory.length,2);
});
