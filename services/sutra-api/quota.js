import {durableReviewAlarm,durableReviewRequest} from './durable-review.js';
import {readQuotaJson} from './quota-wire.js';
import {normalizeProviderHealth,observeProviderHealth,providerHealthView,providerHealthOutcomes} from './provider-health.js';
// Internal Durable Object: atomic daily/client/resource admission and active leases.
// A reservation consumes its full requested resource allowance even on ambiguous failure.
export const MAX_INPUT_BYTES=33792; // 32 KiB validated client body plus bounded server fields.
export const MAX_OUTPUT_TOKENS=1024;
export const ADMISSION_MS=5000, MAX_STREAM_TOTAL_TIMEOUT_MS=60000, LEASE_MS=MAX_STREAM_TOTAL_TIMEOUT_MS+ADMISSION_MS, PROVIDER_ATTEMPT_LEASE_MS=MAX_STREAM_TOTAL_TIMEOUT_MS+ADMISSION_MS;
export function admissionWindow(now=Date.now()){
 if(!Number.isSafeInteger(now))throw Error('Invalid admission clock');
 return Object.freeze({day:new Date(now).toISOString().slice(0,10),admitUntil:now+ADMISSION_MS});
}
const validWindow=(input,now)=>Number.isSafeInteger(now)&&typeof input.day==='string'&&input.day===new Date(now).toISOString().slice(0,10)&&Number.isSafeInteger(input.admitUntil)&&input.admitUntil>now&&input.admitUntil-now<=ADMISSION_MS+1000;
const checkWindow=(input,now,signal)=>{if(signal.aborted||!validWindow(input,now))throw Error('Admission expired or UTC day changed');};
const safe=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const map=x=>x&&typeof x==='object'&&!Array.isArray(x);
export function sourceQuotaLimits(env={}){
 const max=Number(env.SUTRA_MAX_DAILY_SOURCE_READS),perClient=Number(env.SUTRA_MAX_CLIENT_SOURCE_READS);
 return safe(max,1,100000)&&safe(perClient,1,max)?{max,perClient}:null;
}
export function researchQuotaLimits(env={}){
 const max=Number(env.SUTRA_MAX_DAILY_RESEARCH_SEARCHES),perClient=Number(env.SUTRA_MAX_CLIENT_RESEARCH_SEARCHES),maxConcurrent=Number(env.SUTRA_MAX_CONCURRENT_RESEARCH);
 return safe(max,1,100000)&&safe(perClient,1,max)&&safe(maxConcurrent,1,Math.min(10,max))?{max,perClient,maxConcurrent}:null;
}
export function browserQuotaLimits(env={}){
 const max=Number(env.SUTRA_MAX_DAILY_BROWSER_RETRIEVALS),perClient=Number(env.SUTRA_MAX_CLIENT_BROWSER_RETRIEVALS),maxConcurrent=Number(env.SUTRA_MAX_CONCURRENT_BROWSER_RETRIEVALS),minIntervalMs=Number(env.SUTRA_BROWSER_MIN_START_INTERVAL_MS);
 return safe(max,1,10000)&&safe(perClient,1,max)&&safe(maxConcurrent,1,Math.min(10,max))&&safe(minIntervalMs,0,60000)?{max,perClient,maxConcurrent,minIntervalMs}:null;
}
export function providerAttemptLimits(env={}){
 const logical=quotaLimits(env);if(!logical)return null;
 const max=Number(env.SUTRA_MAX_DAILY_PROVIDER_ATTEMPTS??Math.min(2000,logical.max*2)),perClient=Number(env.SUTRA_MAX_CLIENT_PROVIDER_ATTEMPTS??Math.min(2000,logical.perClient*2)),maxConcurrent=Number(env.SUTRA_MAX_CONCURRENT_PROVIDER_ATTEMPTS??logical.maxConcurrent);
 return safe(max,1,2000)&&safe(perClient,1,max)&&safe(maxConcurrent,1,Math.min(10,max))?{max,perClient,maxConcurrent}:null;
}
export function quotaLimits(env={}){
 const max=Number(env.SUTRA_MAX_DAILY_CALLS),perClient=Number(env.SUTRA_MAX_CLIENT_CALLS),maxConcurrent=Number(env.SUTRA_MAX_CONCURRENT);
 const maxInput=Number(env.SUTRA_MAX_DAILY_INPUT_BYTES??max*MAX_INPUT_BYTES),maxOutput=Number(env.SUTRA_MAX_DAILY_OUTPUT_TOKENS??max*MAX_OUTPUT_TOKENS);
 if(!safe(max,1,1000)||!safe(perClient,1,max)||!safe(maxConcurrent,1,Math.min(10,max))||!safe(maxInput,1,max*MAX_INPUT_BYTES)||!safe(maxOutput,1,max*MAX_OUTPUT_TOKENS))return null;
 return {max,perClient,maxConcurrent,maxInput,maxOutput};
}
export class InferenceQuota{
 constructor(ctx,env,{clock=Date.now}={}){this.ctx=ctx;this.env=env;this.clock=clock;}
 async alarm(){return durableReviewAlarm(this);}
 async fetch(request){
  if(request.method!=='POST')return new Response('',{status:404});
  const pathname=new URL(request.url).pathname;
  if(pathname.startsWith('/durable-review/'))return durableReviewRequest(this,request,pathname);
  if(!['/reserve','/release','/source-read','/research-reserve','/research-release','/browser-reserve','/browser-release','/provider-attempt','/provider-attempt-release','/provider-health-read','/provider-health-report'].includes(pathname))return new Response('',{status:404});
  let input;try{input=await readQuotaJson(request);}catch{return new Response('',{status:400});}
  if(pathname==='/provider-health-read'){
   if(!map(input)||Object.keys(input).length!==1||!Array.isArray(input.providers)||input.providers.length<1||input.providers.length>4||input.providers.some(p=>typeof p!=='string'||!/^[a-z][a-z0-9_-]{0,31}$/.test(p))||new Set(input.providers).size!==input.providers.length)return new Response('',{status:400});
   try{const rows=await this.ctx.storage.transaction(async tx=>{const out=[];for(const provider of input.providers){const state=await tx.get('provider-health:'+provider);out.push(providerHealthView(state,provider,this.clock()));}return out;});return Response.json({providers:rows});}catch{return new Response('',{status:503});}
  }
  if(pathname==='/provider-health-report'){
   const allowed=providerHealthOutcomes();
   if(!map(input)||Object.keys(input).some(k=>!['provider','outcome','latencyMs','ttftMs','idleGapMs','retryAfterMs','reportedTokens','fallback'].includes(k))||typeof input.provider!=='string'||!/^[a-z][a-z0-9_-]{0,31}$/.test(input.provider)||!allowed.includes(input.outcome))return new Response('',{status:400});
   try{
    const record=await this.ctx.storage.transaction(async tx=>{const now=this.clock(),key='provider-health:'+input.provider,current=await tx.get(key);const next=observeProviderHealth(current,{provider:input.provider,outcome:input.outcome,latencyMs:input.latencyMs??null,ttftMs:input.ttftMs??null,idleGapMs:input.idleGapMs??null,retryAfterMs:input.retryAfterMs??null,reportedTokens:input.reportedTokens??null,fallback:input.fallback??false},now);await tx.put(key,next);return providerHealthView(next,input.provider,now);});
    return Response.json({record});
   }catch{return new Response('',{status:503});}
  }
  if(pathname==='/provider-attempt-release'){
   if(!map(input)||Object.keys(input).length!==1||typeof input.lease!=='string'||!/^[0-9a-f-]{36}$/i.test(input.lease))return new Response('',{status:400});
   try{await this.ctx.storage.transaction(async tx=>{const state=await tx.get('provider-attempts');if(!map(state?.active))return;if(Object.hasOwn(state.active,input.lease)){delete state.active[input.lease];await tx.put('provider-attempts',state);}});return Response.json({released:true});}catch{return new Response('',{status:503});}
  }
  if(pathname==='/provider-attempt'){
   const limits=providerAttemptLimits(this.env);
   if(!limits||!map(input)||Object.keys(input).length!==4||typeof input.day!=='string'||!Number.isSafeInteger(input.admitUntil)||typeof input.clientKey!=='string'||!/^[a-f0-9]{64}$/.test(input.clientKey)||typeof input.provider!=='string'||!/^[a-z][a-z0-9_-]{0,31}$/.test(input.provider))return new Response('',{status:limits?400:503});
   try{
    const outcome=await this.ctx.storage.transaction(async tx=>{
     const now=this.clock();checkWindow(input,now,request.signal);const day=input.day,lease=crypto.randomUUID(),bucket=input.clientKey.slice(0,2),bucketKey='provider-attempt-client:'+bucket;
     let state=await tx.get('provider-attempts'),clients=await tx.get(bucketKey);
     if(state){
      if(!map(state)||!/^\d{4}-\d{2}-\d{2}$/.test(state.day??'')||state.day>day||!safe(state.total,0,2000)||!map(state.providers)||Object.keys(state.providers).some(k=>!/^[a-z][a-z0-9_-]{0,31}$/.test(k))||Object.values(state.providers).some(v=>!safe(v,0,2000)))throw Error('Invalid provider attempt state');
      if(state.active===undefined)state.active={};if(!map(state.active))throw Error('Invalid provider attempt leases');
      for(const [id,row] of Object.entries(state.active)){if(!/^[0-9a-f-]{36}$/i.test(id)||!map(row)||typeof row.provider!=='string'||!/^[a-z][a-z0-9_-]{0,31}$/.test(row.provider)||!Number.isSafeInteger(row.expires))throw Error('Invalid provider attempt lease');if(row.expires<=now)delete state.active[id];}
      if(state.day!==day)state={day,total:0,providers:{},active:state.active};
     }else state={day,total:0,providers:{},active:{}};
     if(clients){if(!map(clients)||!/^\d{4}-\d{2}-\d{2}$/.test(clients.day??'')||clients.day>day||!map(clients.counts))throw Error('Invalid provider attempt client');if(clients.day!==day)clients={day,counts:{}};}else clients={day,counts:{}};
     const used=clients.counts[input.clientKey]??0;if(!safe(used,0,2000))throw Error('Invalid provider attempt count');checkWindow(input,this.clock(),request.signal);
     const providerActive=Object.values(state.active).filter(row=>row.provider===input.provider).length;let reason=null;
     if(state.total>=limits.max||used>=limits.perClient)reason='daily';else if(providerActive>=limits.maxConcurrent)reason='concurrency';
     if(reason){await tx.put('provider-attempts',state);await tx.put(bucketKey,clients);return {allowed:false,reason};}
     state.total++;state.providers[input.provider]=(state.providers[input.provider]??0)+1;state.active[lease]={provider:input.provider,expires:now+PROVIDER_ATTEMPT_LEASE_MS};clients.counts[input.clientKey]=used+1;await tx.put('provider-attempts',state);await tx.put(bucketKey,clients);return {allowed:true,lease};
    });
    return Response.json(outcome,{status:outcome.allowed?200:429});
   }catch{return new Response('',{status:503});}
  }
  if(pathname==='/browser-release'){
   if(!map(input)||Object.keys(input).length!==1||typeof input.lease!=='string'||!/^[0-9a-f-]{36}$/i.test(input.lease))return new Response('',{status:400});
   try{
    await this.ctx.storage.transaction(async tx=>{
     const state=await tx.get('browser-quota');if(!map(state?.active))return;
     if(Object.hasOwn(state.active,input.lease)){delete state.active[input.lease];await tx.put('browser-quota',state);}
    });
    return Response.json({released:true});
   }catch{return new Response('',{status:503});}
  }
  if(pathname==='/browser-reserve'){
   const limits=browserQuotaLimits(this.env);
   if(!limits||!map(input)||Object.keys(input).length!==3||typeof input.day!=='string'||!Number.isSafeInteger(input.admitUntil)||typeof input.clientKey!=='string'||!/^[a-f0-9]{64}$/.test(input.clientKey))return new Response('',{status:limits?400:503});
   try{
    const outcome=await this.ctx.storage.transaction(async tx=>{
     const now=this.clock();checkWindow(input,now,request.signal);const day=input.day,lease=crypto.randomUUID(),bucket=input.clientKey.slice(0,2),bucketKey='browser-quota-client:'+bucket;
     let state=await tx.get('browser-quota'),clients=await tx.get(bucketKey);
     if(state){
      if(!map(state)||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(state.day??'')||state.day>day||!safe(state.total,0,10000)||!map(state.active)||!safe(state.lastStart??0,0,Number.MAX_SAFE_INTEGER)||Object.keys(state).some(k=>!['day','total','active','lastStart'].includes(k)))throw Error('Invalid browser quota state');
      for(const [id,expires] of Object.entries(state.active)){if(!/^[0-9a-f-]{36}$/i.test(id)||!Number.isSafeInteger(expires))throw Error('Invalid browser lease');if(expires<=now)delete state.active[id];}
      if(state.day!==day)state={day,total:0,active:state.active,lastStart:state.lastStart??0};
     }else state={day,total:0,active:{},lastStart:0};
     if(clients){
      if(!map(clients)||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(clients.day??'')||clients.day>day||!map(clients.counts)||Object.keys(clients).some(k=>!['day','counts'].includes(k)))throw Error('Invalid browser client bucket');
      if(clients.day!==day)clients={day,counts:{}};
     }else clients={day,counts:{}};
     const used=clients.counts[input.clientKey]??0;if(!safe(used,0,10000))throw Error('Invalid browser client count');
     checkWindow(input,this.clock(),request.signal);
     let reason=null;
     if(state.total>=limits.max||used>=limits.perClient)reason='daily';
     else if(Object.keys(state.active).length>=limits.maxConcurrent)reason='concurrency';
     else if(limits.minIntervalMs&&now-state.lastStart<limits.minIntervalMs)reason='rate';
     if(reason){await tx.put('browser-quota',state);await tx.put(bucketKey,clients);return {allowed:false,reason};}
     state.total++;clients.counts[input.clientKey]=used+1;state.active[lease]=now+LEASE_MS;state.lastStart=now;
     await tx.put('browser-quota',state);await tx.put(bucketKey,clients);return {allowed:true,lease};
    });
    return Response.json(outcome,{status:outcome.allowed?200:429});
   }catch{return new Response('',{status:503});}
  }
  if(pathname==='/research-release'){
   if(!map(input)||Object.keys(input).length!==1||typeof input.lease!=='string'||!/^[0-9a-f-]{36}$/i.test(input.lease))return new Response('',{status:400});
   try{
    await this.ctx.storage.transaction(async tx=>{
     const state=await tx.get('research-quota');if(!map(state?.active))return;
     if(Object.hasOwn(state.active,input.lease)){delete state.active[input.lease];await tx.put('research-quota',state);}
    });
    return Response.json({released:true});
   }catch{return new Response('',{status:503});}
  }
  if(pathname==='/research-reserve'){
   const limits=researchQuotaLimits(this.env);
   if(!limits||!map(input)||Object.keys(input).length!==3||typeof input.day!=='string'||!Number.isSafeInteger(input.admitUntil)||typeof input.clientKey!=='string'||!/^[a-f0-9]{64}$/.test(input.clientKey))return new Response('',{status:limits?400:503});
   try{
    const outcome=await this.ctx.storage.transaction(async tx=>{
     const now=this.clock();checkWindow(input,now,request.signal);const day=input.day,lease=crypto.randomUUID(),bucket=input.clientKey.slice(0,2),bucketKey='research-quota-client:'+bucket;
     let state=await tx.get('research-quota'),clients=await tx.get(bucketKey);
     if(state){
      if(!map(state)||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(state.day??'')||state.day>day||!safe(state.total,0,100000)||!map(state.active)||Object.keys(state).some(k=>!['day','total','active'].includes(k)))throw Error('Invalid research quota state');
      for(const [id,expires] of Object.entries(state.active)){
       if(!/^[0-9a-f-]{36}$/i.test(id)||!Number.isSafeInteger(expires))throw Error('Invalid research lease');
       if(expires<=now)delete state.active[id];
      }
      if(state.day!==day)state={day,total:0,active:state.active};
     }else state={day,total:0,active:{}};
     if(clients){
      if(!map(clients)||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(clients.day??'')||clients.day>day||!map(clients.counts)||Object.keys(clients).some(k=>!['day','counts'].includes(k)))throw Error('Invalid research client bucket');
      if(clients.day!==day)clients={day,counts:{}};
     }else clients={day,counts:{}};
     const used=clients.counts[input.clientKey]??0;if(!safe(used,0,100000))throw Error('Invalid research client count');
     checkWindow(input,this.clock(),request.signal);
     let reason=null;
     if(state.total>=limits.max||used>=limits.perClient)reason='daily';
     else if(Object.keys(state.active).length>=limits.maxConcurrent)reason='concurrency';
     if(reason){await tx.put('research-quota',state);await tx.put(bucketKey,clients);return {allowed:false,reason};}
     state.total++;clients.counts[input.clientKey]=used+1;state.active[lease]=now+LEASE_MS;
     await tx.put('research-quota',state);await tx.put(bucketKey,clients);return {allowed:true,lease};
    });
    return Response.json(outcome,{status:outcome.allowed?200:429});
   }catch{return new Response('',{status:503});}
  }
  if(pathname==='/source-read'){
   const limits=sourceQuotaLimits(this.env);
   if(!limits||!map(input)||Object.keys(input).length!==3||typeof input.day!=='string'||!Number.isSafeInteger(input.admitUntil)||typeof input.clientKey!=='string'||!/^[a-f0-9]{64}$/.test(input.clientKey))return new Response('',{status:limits?400:503});
   try{
    const outcome=await this.ctx.storage.transaction(async tx=>{
     const now=this.clock();checkWindow(input,now,request.signal);const day=input.day;
     // Keep the global counter small and shard per-client counters across 256
     // pseudorandom HMAC buckets. A single hot day can never grow one Durable
     // Object value with tens of thousands of client keys.
     const bucket=input.clientKey.slice(0,2),bucketKey='source-quota:'+bucket;
     let state=await tx.get('source-quota'),clients=await tx.get(bucketKey);
     if(state){
      if(!map(state)||!/^\d{4}-\d{2}-\d{2}$/.test(state.day??'')||state.day>day||!safe(state.total,0,100000)||Object.keys(state).some(k=>!['day','total'].includes(k)))throw Error('Invalid source quota state');
      if(state.day!==day)state={day,total:0};
     }else state={day,total:0};
     if(clients){
      if(!map(clients)||!/^\d{4}-\d{2}-\d{2}$/.test(clients.day??'')||clients.day>day||!map(clients.counts)||Object.keys(clients).some(k=>!['day','counts'].includes(k)))throw Error('Invalid source client bucket');
      if(clients.day!==day)clients={day,counts:{}};
     }else clients={day,counts:{}};
     const used=clients.counts[input.clientKey]??0;if(!safe(used,0,100000))throw Error('Invalid source client count');
     checkWindow(input,this.clock(),request.signal);
     if(state.total>=limits.max||used>=limits.perClient){await tx.put('source-quota',state);await tx.put(bucketKey,clients);return {allowed:false};}
     state.total++;clients.counts[input.clientKey]=used+1;await tx.put('source-quota',state);await tx.put(bucketKey,clients);return {allowed:true};
    });
    return Response.json(outcome,{status:outcome.allowed?200:429});
   }catch{return new Response('',{status:503});}
  }
  if(pathname==='/release'){
   if(!map(input)||Object.keys(input).length!==1||typeof input.lease!=='string'||!/^[0-9a-f-]{36}$/i.test(input.lease))return new Response('',{status:400});
   try{
    await this.ctx.storage.transaction(async tx=>{
     const state=await tx.get('quota');if(!map(state?.active))return;
     if(Object.hasOwn(state.active,input.lease)){delete state.active[input.lease];await tx.put('quota',state);}
    });
    return Response.json({released:true});
   }catch{return new Response('',{status:503});}
  }
  const limits=quotaLimits(this.env);if(!limits)return new Response('',{status:503});
  const {max,perClient,maxConcurrent,maxInput,maxOutput}=limits;
  if(!map(input)||Object.keys(input).length!==5||typeof input.day!=='string'||!Number.isSafeInteger(input.admitUntil)||typeof input.clientKey!=='string'||!/^[a-f0-9]{64}$/.test(input.clientKey)||!safe(input.inputBytes,1,MAX_INPUT_BYTES)||!safe(input.outputTokens,64,MAX_OUTPUT_TOKENS))return new Response('',{status:400});
  try{
   const outcome=await this.ctx.storage.transaction(async tx=>{
    // Sample time inside the transaction; do not admit using stale queued time.
    const now=this.clock();checkWindow(input,now,request.signal);const day=input.day,lease=crypto.randomUUID();
    let state=await tx.get('quota');
    if(state){
     if(!map(state)||!/^\d{4}-\d{2}-\d{2}$/.test(state.day??'')||state.day>day||!map(state.active)||!map(state.clients)||!safe(state.total,0,1000))throw Error('Invalid stored quota state');
     for(const [id,expires] of Object.entries(state.active)){
      if(!/^[0-9a-f-]{36}$/i.test(id)||!Number.isSafeInteger(expires))throw Error('Invalid stored lease');
      if(expires<=now)delete state.active[id];
     }
     // Active calls can straddle UTC midnight. Preserve unexpired leases across daily reset.
     if(state.day!==day)state={day,total:0,inputBytes:0,outputTokens:0,clients:{},active:state.active};
    }else state={day,total:0,inputBytes:0,outputTokens:0,clients:{},active:{}};
    // Legacy same-day state had only call counts. Conservatively charge the former per-call maximum.
    if(state.inputBytes===undefined)state.inputBytes=state.total*MAX_INPUT_BYTES;
    if(state.outputTokens===undefined)state.outputTokens=state.total*MAX_OUTPUT_TOKENS;
    if(!safe(state.inputBytes,0,1000*MAX_INPUT_BYTES)||!safe(state.outputTokens,0,1000*MAX_OUTPUT_TOKENS))throw Error('Invalid stored resource counters');
    const used=state.clients[input.clientKey]??0;if(!safe(used,0,1000))throw Error('Invalid stored client count');
    checkWindow(input,this.clock(),request.signal);
    let reason=null;
    if(state.total>=max||used>=perClient)reason='daily';
    else if(state.inputBytes+input.inputBytes>maxInput||state.outputTokens+input.outputTokens>maxOutput)reason='resource';
    else if(Object.keys(state.active).length>=maxConcurrent)reason='concurrency';
    if(reason){await tx.put('quota',state);return {allowed:false,reason};}
    state.total++;state.inputBytes+=input.inputBytes;state.outputTokens+=input.outputTokens;
    state.clients[input.clientKey]=used+1;state.active[lease]=now+LEASE_MS;
    await tx.put('quota',state);return {allowed:true,lease};
   });
   return Response.json(outcome,{status:outcome.allowed?200:429});
  }catch{return new Response('',{status:503});}
 }
}
