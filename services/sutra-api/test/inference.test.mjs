import test from 'node:test';import assert from 'node:assert/strict';import {freeCredentialBinding} from '../free-admission.js';import {groqUsageChunk} from '../../../packages/sutra-inference/groq-usage.js';import {handleInference,UPSTREAM,inferenceStatus,inferenceBackend,inferenceContractId,readJson} from '../inference.js';import {InferenceQuota,admissionWindow,ADMISSION_MS,LEASE_MS,MAX_STREAM_TOTAL_TIMEOUT_MS,PROVIDER_ATTEMPT_LEASE_MS} from '../quota.js';import worker,{handleSourceTools,securityHeaders,allowedPeerOrigins,withCachePolicy,contentBindingMatches} from '../worker.js';import {createProviderAdapter} from '../../../packages/sutra-inference/client.js';
import {makeAccumulator} from '../../../packages/sutra-inference/protocol.js';
const payload=()=>({model:'operator-approved',stream:true,messages:[{role:'user',content:'hello'}],tools:[]});
const request=(body=payload(),extra={},path='/api/infer')=>new Request('https://sutra.test'+path,{method:'POST',headers:{Origin:'https://sutra.test','Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1',...extra},body:JSON.stringify(body)});
let leaseSequence=0;
const environment=(reserve=async(url,opts)=>{
 const path=new URL(url).pathname;
 if(path==='/release'||path==='/provider-attempt-release')return Response.json({released:true});
 if(path==='/provider-health-read'){
  const body=JSON.parse(opts.body),providers=body.providers.map(provider=>({provider,circuit:'closed',cooldownUntil:0,score:100}));
  return Response.json({providers});
 }
 if(path==='/provider-health-report'){
  const body=JSON.parse(opts.body);return Response.json({record:{provider:body.provider,circuit:'closed',cooldownUntil:0}});
 }
 return Response.json({allowed:true,lease:'00000000-0000-4000-8000-'+String(++leaseSequence).padStart(12,'0')});
})=>({SUTRA_ENABLE_INFERENCE:'true',SUTRA_INFERENCE_BACKEND:'hosted',SUTRA_PROVIDER_KEY:'SERVER_ONLY_KEY_MARKER',SUTRA_CLIENT_HASH_SECRET:'a'.repeat(32),SUTRA_ALLOWED_ORIGIN:'https://sutra.test',SUTRA_MODELS:'operator-approved',SUTRA_MAX_OUTPUT_TOKENS:'512',SUTRA_MAX_DAILY_CALLS:'100',SUTRA_MAX_CLIENT_CALLS:'8',SUTRA_MAX_CONCURRENT:'2',SUTRA_CONTENT_VERSION:'synthetic-timing-v1',SUTRA_CONTENT_MODE:'synthetic',SUTRA_CATALOG_SHA256:'a12d95aab97bbc047a2b88d73f4814072c48c3f2e55adeb0381a7b8d36c45333',SUTRA_TRANSCRIPT_SHA256:'a1930687d25bfe7fe8f2483c55d1aca83cdc3f4dcc39424dd6569aea9fe9660d',SUTRA_QUOTA:{idFromName:x=>x,get:()=>({fetch:reserve})}});
const sse=(suffix='data: [DONE]\n\n')=>new Response('data: {"choices":[{"index":0,"delta":{"content":"hello"},"finish_reason":null}],"secret":"PRIVATE_PROVIDER_FIELD"}\n\ndata: {"choices":[{"index":0,"delta":{},"finish_reason":"stop"}]}\n\n'+suffix,{headers:{'Content-Type':'text/event-stream'}});
test('disabled by default; no upstream before validation',async()=>{let calls=0;const fetchImpl=()=>{calls++;throw Error();};assert.equal((await handleInference(request(),{}, {fetchImpl})).status,503);for(const req of [request(payload(),{Origin:'https://evil.test'}),request({...payload(),url:'http://internal'}),request({...payload(),model:'unapproved'}),request(payload(),{Authorization:'Bearer client-key'})])assert.ok((await handleInference(req,environment(),{fetchImpl})).status>=400);assert.equal(calls,0);assert.equal(inferenceStatus({...environment(),SUTRA_MAX_OUTPUT_TOKENS:'99999'}),false);});
test('fixed upstream, server key and imposed cap; sanitized streaming works end to end',async()=>{let reserved,released=0;const env=environment(async(url,opts)=>{if(new URL(url).pathname==='/release'){released++;return Response.json({released:true});}reserved=JSON.parse(opts.body);return Response.json({allowed:true,lease:'00000000-0000-4000-8000-000000000111'});});const adapter=createProviderAdapter({origin:'https://sutra.test',model:'operator-approved',fetchImpl:async(url,opts)=>handleInference(new Request(url,{...opts,headers:{...opts.headers,Origin:'https://sutra.test'}}),env,{fetchImpl:async(url,opts)=>{assert.equal(url,UPSTREAM);assert.equal(opts.headers.Authorization,'Bearer SERVER_ONLY_KEY_MARKER');assert.equal(opts.redirect,'manual');const body=JSON.parse(opts.body);assert.equal(body.max_completion_tokens,512);return sse();}})});assert.equal((await adapter.chat({messages:payload().messages})).content,'hello');assert.match(reserved.clientKey,/^[a-f0-9]{64}$/);assert.equal(reserved.outputTokens,512);assert.ok(reserved.inputBytes>0);assert.equal(JSON.stringify(reserved).includes('192.0.2.1'),false);assert.equal(JSON.stringify(reserved).includes('sutra-cookie-canary'),false);assert.equal(released,1);});
test('quota denial, malformed quota and storage errors prevent provider contact',async()=>{for(const reserve of [async()=>new Response('',{status:429}),async()=>Response.json({allowed:false}),async()=>{throw Error('private');}]){let calls=0;const response=await handleInference(request(),environment(reserve),{fetchImpl:async()=>{calls++;return sse();}});assert.ok([429,503].includes(response.status));assert.equal(calls,0);assert.equal((await response.text()).includes('private'),false);}});
test('upstream errors and truncated streams never expose raw fields',async()=>{for(const upstream of [new Response('SERVER_ONLY_KEY_MARKER',{status:401}),sse('')]){const response=await handleInference(request(),environment(),{fetchImpl:async()=>upstream});const body=await response.text();assert.equal(body.includes('SERVER_ONLY_KEY_MARKER'),false);assert.equal(body.includes('PRIVATE_PROVIDER_FIELD'),false);if(response.ok){assert.ok(body.includes('INCOMPLETE_STREAM'));assert.equal(body.includes('[DONE]'),false);}}});
test('body and request ceilings fail before quota or provider',async()=>{let reserved=0;const env=environment(async()=>{reserved++;return Response.json({allowed:true});});for(const body of [{...payload(),messages:[{role:'user',content:'x'.repeat(33000)}]},{...payload(),tools:new Array(17).fill({})},{...payload(),max_completion_tokens:9999},{...payload(),messages:[{role:'tool',content:'x',tool_call_id:'unknown'}]}])assert.equal((await handleInference(request(body),env)).status,400);assert.equal(reserved,0);});
test('request cancellation prevents upstream',async()=>{const c=new AbortController();c.abort();const r=new Request(request(),{signal:c.signal});let calls=0;const response=await handleInference(r,environment(),{fetchImpl:async()=>{calls++;return sse();}});assert.ok(response.status>=400);assert.equal(calls,0);});
function storage(){const values=new Map();let queue=Promise.resolve();return {transaction(fn){const run=queue.then(()=>fn({get:async k=>structuredClone(values.get(k)),put:async(k,v)=>{values.set(k,structuredClone(v));}}));queue=run.catch(()=>{});return run;},inspect:(key='quota')=>structuredClone(values.get(key)),keys:()=>[...values.keys()]};}
const quotaRequest=(key,inputBytes=100,outputTokens=64,now=Date.now())=>new Request('https://quota.internal/reserve',{method:'POST',body:JSON.stringify({clientKey:key.repeat(64),inputBytes,outputTokens,...admissionWindow(now)})});
const quotaRelease=lease=>new Request('https://quota.internal/release',{method:'POST',body:JSON.stringify({lease})});
test('transactional quota caps active concurrency, daily clients and resets on a new UTC day',async()=>{
 const store=storage(),env={SUTRA_MAX_DAILY_CALLS:'3',SUTRA_MAX_CLIENT_CALLS:'2',SUTRA_MAX_CONCURRENT:'2'};
 const q=new InferenceQuota({storage:store},env);
 const first=await q.fetch(quotaRequest('a')),second=await q.fetch(quotaRequest('a'));
 assert.deepEqual([first.status,second.status],[200,200]);
 const leases=[(await first.json()).lease,(await second.json()).lease];
 assert.equal((await q.fetch(quotaRequest('b'))).status,429,'active concurrency stops another paid call without consuming daily quota');
 assert.equal(store.inspect().total,2);
 assert.equal((await q.fetch(quotaRelease(leases[0]))).status,200);
 const third=await q.fetch(quotaRequest('b'));assert.equal(third.status,200);const thirdLease=(await third.json()).lease;
 assert.equal(store.inspect().total,3);
 assert.equal((await q.fetch(quotaRequest('a'))).status,429,'per-client/daily cap remains conservative after release');
 await q.fetch(quotaRelease(leases[1]));await q.fetch(quotaRelease(thirdLease));
 await store.transaction(tx=>tx.put('quota',{day:'2000-01-01',total:999,clients:{},active:{}}));
 const reset=await q.fetch(quotaRequest('a'));assert.equal(reset.status,200);assert.equal(store.inspect().total,1);
});
test('quota fails closed on invalid config and storage failure',async()=>{for(const [ctx,env]of [[{storage:storage()},{}],[{storage:{transaction:async()=>{throw Error();}}},{SUTRA_MAX_DAILY_CALLS:'10',SUTRA_MAX_CLIENT_CALLS:'2',SUTRA_MAX_CONCURRENT:'2'}]])assert.equal((await new InferenceQuota(ctx,env).fetch(quotaRequest('a'))).status,503);});
test('source-tool read quota protects Worker capacity without charging discovery or malformed calls',async()=>{
 const store=storage(),quota=new InferenceQuota({storage:store},{SUTRA_MAX_DAILY_SOURCE_READS:'2',SUTRA_MAX_CLIENT_SOURCE_READS:'1'});
 const env={SUTRA_MAX_DAILY_SOURCE_READS:'2',SUTRA_MAX_CLIENT_SOURCE_READS:'1',SUTRA_CLIENT_HASH_SECRET:'s'.repeat(32),SUTRA_QUOTA:{idFromName:x=>x,get:()=>({fetch:(url,opts)=>quota.fetch(new Request(url,opts))})}};
 const rpc=(method,params,ip='192.0.2.10')=>handleSourceTools(new Request('https://sutra.test/api/source-tools',{method:'POST',headers:{Origin:'https://sutra.test','Content-Type':'application/json','CF-Connecting-IP':ip},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}),env);
 assert.equal((await rpc('tools/list')).status,200);assert.equal(store.inspect(),undefined,'discovery does not spend source-read quota');
 const malformed=await rpc('tools/call',{name:'fetch',arguments:{url:'https://evil.test'}});assert.equal(malformed.status,200);assert.equal((await malformed.json()).result.isError,true);assert.equal(store.inspect(),undefined,'rejected tool shape does not spend source-read quota');
 const first=await rpc('tools/call',{name:'search_lesson',arguments:{query:'timing'}});assert.equal(first.status,200);
 const sameClient=await rpc('tools/call',{name:'search_lesson',arguments:{query:'timing'}});assert.equal(sameClient.status,429);
 const secondClient=await rpc('tools/call',{name:'read_cue',arguments:{sourceId:'synthetic-timing-fixture',cueId:'timing-marker'}},'192.0.2.11');assert.equal(secondClient.status,200);
 const global=await rpc('tools/call',{name:'search_lesson',arguments:{query:'timing'}},'192.0.2.12');assert.equal(global.status,429);
 const sourceGlobal=store.inspect('source-quota');assert.deepEqual(Object.keys(sourceGlobal).sort(),['day','total']);assert.equal(sourceGlobal.total,2);
 const bucketKeys=store.keys().filter(k=>k.startsWith('source-quota:'));assert.ok(bucketKeys.length>=1);for(const key of bucketKeys){const bucket=store.inspect(key);assert.deepEqual(Object.keys(bucket).sort(),['counts','day']);assert.ok(Object.keys(bucket.counts).length<=2);}
});
const researchQuotaRequest=(key,now=Date.now())=>new Request('https://quota.internal/research-reserve',{method:'POST',body:JSON.stringify({clientKey:key.repeat(64),...admissionWindow(now)})});
const researchQuotaRelease=lease=>new Request('https://quota.internal/research-release',{method:'POST',body:JSON.stringify({lease})});
test('research session quota atomically caps daily, per-client and concurrency while keeping ledgers isolated',async()=>{
 const store=storage(),cfg={SUTRA_MAX_DAILY_RESEARCH_SEARCHES:'4',SUTRA_MAX_CLIENT_RESEARCH_SEARCHES:'2',SUTRA_MAX_CONCURRENT_RESEARCH:'2'};
 const q=new InferenceQuota({storage:store},cfg);
 const a1=await q.fetch(researchQuotaRequest('a')),a2=await q.fetch(researchQuotaRequest('a'));assert.deepEqual([a1.status,a2.status],[200,200]);
 const leases=[(await a1.json()).lease,(await a2.json()).lease];
 assert.equal((await q.fetch(researchQuotaRequest('b'))).status,429,'concurrency denial must not consume daily quota');assert.equal(store.inspect('research-quota').total,2);
 await q.fetch(researchQuotaRelease(leases[0]));
 const b=await q.fetch(researchQuotaRequest('b'));assert.equal(b.status,200);const bLease=(await b.json()).lease;assert.equal(store.inspect('research-quota').total,3);
 await q.fetch(researchQuotaRelease(leases[1]));await q.fetch(researchQuotaRelease(bLease));
 assert.equal((await q.fetch(researchQuotaRequest('a'))).status,429,'per-client cap remains after release');
 const c=await q.fetch(researchQuotaRequest('c'));assert.equal(c.status,200);await q.fetch(researchQuotaRelease((await c.json()).lease));
 assert.equal((await q.fetch(researchQuotaRequest('d'))).status,429,'global daily cap applies');
 assert.equal(store.inspect('research-quota').total,4);assert.equal(store.inspect(),undefined,'research quota does not populate inference quota state');
 const bucketKeys=store.keys().filter(k=>k.startsWith('research-quota-client:'));assert.ok(bucketKeys.length>=2);
});
test('research quota preserves active leases across UTC reset and fails closed on malformed config/input',async()=>{
 const store=storage();let now=Date.parse('2026-11-30T23:59:59Z');
 const cfg={SUTRA_MAX_DAILY_RESEARCH_SEARCHES:'3',SUTRA_MAX_CLIENT_RESEARCH_SEARCHES:'2',SUTRA_MAX_CONCURRENT_RESEARCH:'1'};
 const q=new InferenceQuota({storage:store},cfg,{clock:()=>now});
 const first=await q.fetch(researchQuotaRequest('a',now));assert.equal(first.status,200);const lease=(await first.json()).lease;now+=2000;
 assert.equal((await q.fetch(researchQuotaRequest('b',now))).status,429);assert.equal(store.inspect('research-quota').day,'2026-12-01');assert.equal(store.inspect('research-quota').total,0);assert.equal(Object.keys(store.inspect('research-quota').active).length,1);
 await q.fetch(researchQuotaRelease(lease));assert.equal((await q.fetch(researchQuotaRequest('b',now))).status,200);assert.equal(store.inspect('research-quota').total,1);
 const disabled=new InferenceQuota({storage:storage()},{});assert.equal((await disabled.fetch(researchQuotaRequest('a',now))).status,503);
 const bad=new Request('https://quota.internal/research-reserve',{method:'POST',body:JSON.stringify({clientKey:'bad',...admissionWindow(now)})});assert.equal((await q.fetch(bad)).status,400);
});

test('source MCP rejects unknown transport metadata and malformed method params before quota',async()=>{
 let quota=0;const env={SUTRA_MAX_DAILY_SOURCE_READS:'10',SUTRA_MAX_CLIENT_SOURCE_READS:'2',SUTRA_CLIENT_HASH_SECRET:'s'.repeat(32),SUTRA_QUOTA:{idFromName:x=>x,get:()=>({fetch:async()=>{quota++;return Response.json({allowed:true});}})}};
 const send=body=>handleSourceTools(new Request('https://sutra.test/api/source-tools',{method:'POST',headers:{Origin:'https://sutra.test','Content-Type':'application/json'},body:JSON.stringify(body)}),env);
 for(const body of [
  {jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'search_lesson',arguments:{query:'timing'}},url:'https://evil.test'},
  {jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'search_lesson',arguments:{query:'timing'},credential:'x'}},
  {jsonrpc:'2.0',id:1,method:'tools/list',params:{cursor:'attacker'}},
  {jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-06-18',capabilities:{network:{}},clientInfo:{name:'x',version:'1'}}},
  {jsonrpc:'2.0',method:'notifications/initialized',params:{secret:'x'}}
 ])assert.equal((await send(body)).status,400);
 assert.equal(quota,0);
});
test('source MCP initialization accepts bounded standard read-client capabilities without widening server powers',async()=>{
 const body={jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-06-18',capabilities:{roots:{listChanged:true},sampling:{},elicitation:{}},clientInfo:{name:'portable-read-client',version:'1'}}};
 const response=await handleSourceTools(new Request('https://sutra.test/api/source-tools',{method:'POST',headers:{Origin:'https://sutra.test','Content-Type':'application/json'},body:JSON.stringify(body)}));
 assert.equal(response.status,200);const result=(await response.json()).result;assert.deepEqual(result.capabilities,{tools:{listChanged:false}});
});
test('MCP source endpoint lists bounded read tools and rejects arbitrary capabilities',async()=>{const rpc=async(method,params)=>{const response=await handleSourceTools(new Request('https://sutra.test/api/source-tools',{method:'POST',headers:{Origin:'https://sutra.test','Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})}));return response.json();};assert.equal((await rpc('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'test-client',version:'1'}})).result.serverInfo.name,'sutra-source-tools');assert.deepEqual((await rpc('tools/list')).result.tools.map(x=>x.name),['search_lesson','read_cue']);const result=(await rpc('tools/call',{name:'search_lesson',arguments:{query:'timing'}})).result;assert.equal(result.isError,false);assert.equal(result.structuredContent.receipts[0].verification,'unverified');assert.equal((await rpc('tools/call',{name:'fetch',arguments:{url:'https://evil.test'}})).result.isError,true);assert.equal((await rpc('tools/call',{name:'read_cue',arguments:{sourceId:'wrong',cueId:'wrong'}})).result.isError,true);});
test('worker status is honest and unknown APIs never fall through to assets',async()=>{const status=await worker.fetch(new Request('https://sutra.test/api/status'),{});assert.equal((await status.json()).inference,'disabled');let assets=0;assert.equal((await worker.fetch(new Request('https://sutra.test/api/arbitrary'),{ASSETS:{fetch:()=>{assets++;}}})).status,404);assert.equal(assets,0);});
test('cancelling during quota response decoding stops before provider contact',async()=>{const abort=new AbortController();const env=environment(async()=>new Response(new ReadableStream({start(){}}),{headers:{'Content-Type':'application/json'}}));let upstream=0;const pending=handleInference(new Request(request(),{signal:abort.signal}),env,{fetchImpl:async()=>{upstream++;return sse();}});setTimeout(()=>abort.abort(),15);const response=await pending;assert.equal(response.status,499);assert.equal((await response.json()).error.code,'CANCELLED');assert.equal(upstream,0);});
test('cancelling a stalled upstream fetch terminates as caller cancellation without leaking transport details',async()=>{const abort=new AbortController();let started,contacts=0;const ready=new Promise(resolve=>{started=resolve;});const pending=handleInference(new Request(request(),{signal:abort.signal}),environment(),{fetchImpl:()=>{contacts++;started();return new Promise(()=>{});}});await ready;abort.abort();const response=await pending;assert.equal(response.status,499);const body=await response.json();assert.equal(body.error.code,'CANCELLED');assert.equal(contacts,1);assert.equal(JSON.stringify(body).includes('SERVER_ONLY_KEY_MARKER'),false);});
test('cancelling the public stream aborts provider work',async()=>{let upstreamSignal;const response=await handleInference(request(),environment(),{fetchImpl:async(url,opts)=>{upstreamSignal=opts.signal;return new Response(new ReadableStream({start(){}}),{headers:{'Content-Type':'text/event-stream'}});}});await response.body.cancel();assert.equal(upstreamSignal.aborted,true);});

test('global inference kill switch and invalid concurrency config stop before quota or provider',async()=>{
 for(const env of [
  {...environment(),SUTRA_ENABLE_INFERENCE:'false'},
  {...environment(),SUTRA_MAX_CONCURRENT:'0'},
  {...environment(),SUTRA_MAX_CONCURRENT:'11'}
 ]){
  let provider=0,quota=0;
  env.SUTRA_QUOTA={idFromName:x=>x,get:()=>({fetch:async()=>{quota++;return Response.json({allowed:true,lease:'00000000-0000-4000-8000-000000000999'});}})};
  const response=await handleInference(request(),env,{fetchImpl:async()=>{provider++;return sse();}});
  assert.equal(response.status,503);assert.equal(quota,0);assert.equal(provider,0);
 }
});
test('provider failure and public stream cancellation release active quota lease exactly once',async()=>{
 for(const scenario of ['reject','cancel']){
  const calls=[];const env=environment(async(url,opts)=>{
   calls.push(new URL(url).pathname);
   if(new URL(url).pathname==='/release')return Response.json({released:true});
   return Response.json({allowed:true,lease:'00000000-0000-4000-8000-000000000777'});
  });
  const response=await handleInference(request(),env,{fetchImpl:async()=>scenario==='reject'?
   new Response('no',{status:500}):
   new Response(new ReadableStream({start(){}}),{headers:{'Content-Type':'text/event-stream'}})});
  if(scenario==='cancel')await response.body.cancel();else assert.equal(response.status,502);
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.deepEqual(calls,['/reserve','/release']);
 }
});

test('worker security policy blocks broad third-party execution and admits only exact HTTPS peer origins',async()=>{
 const none=securityHeaders({});
 assert.match(none['Content-Security-Policy'],/script-src 'self'/);
 assert.match(none['Content-Security-Policy'],/connect-src 'self'(;|$)/);
 assert.match(none['Content-Security-Policy'],/object-src 'none'/);
 assert.equal(none['Referrer-Policy'],'no-referrer');
 assert.equal(none['X-Frame-Options'],'DENY');
 assert.match(none['Permissions-Policy'],/camera=\(\)/);
 assert.deepEqual(allowedPeerOrigins({SUTRA_PEER_ORIGINS:'https://peer-one.example,https://peer-two.example'}),['https://peer-one.example','https://peer-two.example']);
 assert.deepEqual(allowedPeerOrigins({SUTRA_PEER_ORIGINS:'https://peer.example/path'}),[]);
 const peers=securityHeaders({SUTRA_PEER_ORIGINS:'https://peer-one.example'});
 assert.match(peers['Content-Security-Policy'],/connect-src 'self' https:\/\/peer-one\.example/);
 assert.doesNotMatch(peers['Content-Security-Policy'],/connect-src[^;]*\shttps:(?:\s|;|$)/);
});
test('all worker API and asset responses receive browser security headers',async()=>{
 const asset=await worker.fetch(new Request('https://sutra.test/'),{ASSETS:{fetch:async()=>new Response('<!doctype html>',{headers:{'Content-Type':'text/html'}})}});
 for(const response of [asset,await worker.fetch(new Request('https://sutra.test/api/status'),{})]){
  assert.match(response.headers.get('Content-Security-Policy'),/default-src 'self'/);
  assert.equal(response.headers.get('Referrer-Policy'),'no-referrer');
  assert.equal(response.headers.get('X-Frame-Options'),'DENY');
  assert.equal(response.headers.get('X-Content-Type-Options'),'nosniff');
 }
});

test('direct nonbrowser caller that spoofs allowed Origin still hits client quota before second provider call',async()=>{
 const store=storage(),quota=new InferenceQuota({storage:store},{SUTRA_MAX_DAILY_CALLS:'5',SUTRA_MAX_CLIENT_CALLS:'1',SUTRA_MAX_CONCURRENT:'1'});
 const env={...environment(),SUTRA_QUOTA:{idFromName:x=>x,get:()=>({fetch:(url,opts)=>quota.fetch(new Request(url,opts))})}};
 let upstream=0;
 const fetchImpl=async()=>{upstream++;return sse();};
 const first=await handleInference(request(),env,{fetchImpl});assert.equal(first.status,200);await first.text();
 const second=await handleInference(request(),env,{fetchImpl});assert.equal(second.status,429);
 assert.equal(upstream,1);
 const errorBody=await second.text();assert.match(errorBody,/QUOTA/);assert.ok(!errorBody.includes('192.0.2.1'));
});

test('cache policy separates private APIs, mutable pointers and explicitly versioned public artifacts',()=>{
 const apply=url=>withCachePolicy(new Response('x'),new Request(url)).headers.get('Cache-Control');
 assert.equal(apply('https://sutra.test/api/infer'),'no-store');
 assert.equal(apply('https://sutra.test/api/status'),'no-store');
 assert.equal(apply('https://sutra.test/'),'public, max-age=0, must-revalidate');
 assert.equal(apply('https://sutra.test/index.html'),'public, max-age=0, must-revalidate');
 assert.equal(apply('https://sutra.test/agents/agent-manifest.json'),'public, max-age=0, must-revalidate');
 assert.equal(apply('https://sutra.test/agents/links.json'),'public, max-age=0, must-revalidate');
 assert.equal(apply('https://sutra.test/agents/learner.network.json'),'public, max-age=0, must-revalidate');
 assert.equal(apply('https://sutra.test/agents/v/abc/learner.network.json'),'public, max-age=31536000, immutable');
 assert.equal(apply('https://sutra.test/agents/learner.network.json?v=abc'),'public, max-age=0, must-revalidate');
 assert.equal(apply('https://sutra.test/media/timing-fixture.mp4'),'public, max-age=0, must-revalidate');
 assert.equal(apply('https://sutra.test/media/timing-fixture.mp4?v=abc'),'public, max-age=0, must-revalidate');
 const digest='a'.repeat(64);
 assert.equal(apply('https://sutra.test/media/release/'+digest+'/lesson.mp4'),'public, max-age=31536000, immutable');
 assert.equal(apply('https://sutra.test/media/release/'+digest+'/lesson.webm?v='+digest),'public, max-age=31536000, immutable');
 for(const suffix of ['/lesson.mp4?v=wrong','/lesson.mp4?v='+digest+'&x=1','/poster.svg?v='+digest]){
  assert.equal(apply('https://sutra.test/media/release/'+digest+suffix),'public, max-age=0, must-revalidate');
 }
 assert.equal(withCachePolicy(new Response('missing',{status:404}),new Request('https://sutra.test/media/release/'+digest+'/lesson.mp4?v='+digest)).headers.get('Cache-Control'),'public, max-age=0, must-revalidate');
 assert.equal(withCachePolicy(new Response('missing',{status:404}),new Request('https://sutra.test/assets/index-contenthash.js')).headers.get('Cache-Control'),'public, max-age=0, must-revalidate');
 assert.equal(apply('https://sutra.test/assets/index-contenthash.js'),'public, max-age=31536000, immutable');
});

test('resource ceilings charge admitted work without refund, reject before provider, and preserve other counters',async()=>{
 const store=storage(),cfg={SUTRA_MAX_DAILY_CALLS:'10',SUTRA_MAX_CLIENT_CALLS:'10',SUTRA_MAX_CONCURRENT:'2',SUTRA_MAX_DAILY_INPUT_BYTES:'250',SUTRA_MAX_DAILY_OUTPUT_TOKENS:'192'};
 const q=new InferenceQuota({storage:store},cfg);
 const first=await q.fetch(quotaRequest('a',150,128));assert.equal(first.status,200);await q.fetch(quotaRelease((await first.json()).lease));
 assert.equal((await q.fetch(quotaRequest('a',101,64))).status,429);
 assert.equal((await q.fetch(quotaRequest('a',100,65))).status,429);
 const second=await q.fetch(quotaRequest('b',100,64));assert.equal(second.status,200);await q.fetch(quotaRelease((await second.json()).lease));
 assert.equal((await q.fetch(quotaRequest('c',1,64))).status,429);assert.equal(store.inspect().total,2);assert.equal(store.inspect().inputBytes,250);assert.equal(store.inspect().outputTokens,192);
});
test('UTC midnight resets daily counters without dropping active provider leases',async()=>{
 const store=storage();let now=Date.parse('2026-11-24T23:59:59Z');
 const q=new InferenceQuota({storage:store},{SUTRA_MAX_DAILY_CALLS:'10',SUTRA_MAX_CLIENT_CALLS:'2',SUTRA_MAX_CONCURRENT:'1'},{clock:()=>now});
 const first=await q.fetch(quotaRequest('a',100,64,now));assert.equal(first.status,200);const lease=(await first.json()).lease;now+=2000;
 assert.equal((await q.fetch(quotaRequest('b',100,64,now))).status,429);assert.equal(store.inspect().day,'2026-11-25');assert.equal(store.inspect().total,0);assert.equal(Object.keys(store.inspect().active).length,1);
 await q.fetch(quotaRelease(lease));assert.equal((await q.fetch(quotaRequest('b',100,64,now))).status,200);assert.equal(store.inspect().total,1);
});
test('legacy quota counters are conservatively migrated; backwards clock and invalid fields fail closed',async()=>{
 const store=storage(),now=Date.parse('2026-11-24T12:00:00Z');const q=new InferenceQuota({storage:store},{SUTRA_MAX_DAILY_CALLS:'10',SUTRA_MAX_CLIENT_CALLS:'2',SUTRA_MAX_CONCURRENT:'2',SUTRA_MAX_DAILY_INPUT_BYTES:'33792',SUTRA_MAX_DAILY_OUTPUT_TOKENS:'1024'},{clock:()=>now});
 await store.transaction(tx=>tx.put('quota',{day:'2026-11-24',total:1,clients:{},active:{}}));assert.equal((await q.fetch(quotaRequest('a',100,64,now))).status,429);assert.equal(store.inspect().inputBytes,33792);
 await store.transaction(tx=>tx.put('quota',{day:'2026-11-25',total:0,clients:{},active:{}}));assert.equal((await q.fetch(quotaRequest('a',100,64,now))).status,503);
 assert.equal((await q.fetch(quotaRequest('a',0,64,now))).status,400);
});
test('resource rejection occurs at actual inference handler before upstream',async()=>{
 const store=storage(),cfg={SUTRA_MAX_DAILY_CALLS:'5',SUTRA_MAX_CLIENT_CALLS:'5',SUTRA_MAX_CONCURRENT:'1',SUTRA_MAX_DAILY_INPUT_BYTES:'1',SUTRA_MAX_DAILY_OUTPUT_TOKENS:'512'};
 const q=new InferenceQuota({storage:store},cfg);const env={...environment(),...cfg,SUTRA_QUOTA:{idFromName:x=>x,get:()=>({fetch:(url,opts)=>q.fetch(new Request(url,opts))})}};
 let calls=0;const response=await handleInference(request(),env,{fetchImpl:async()=>{calls++;return sse();}});assert.equal(response.status,429);assert.equal(calls,0);assert.equal(store.inspect().total,0);
});

test('publisher-funded OpenAI-compatible facade reuses the same validation, quota and sanitized SSE core',async()=>{
 let upstream=0;
 const env=environment();
 const req=request(payload(),{},'/api/v1/chat/completions');
 const response=await handleInference(req,env,{fetchImpl:async(url,opts)=>{upstream++;assert.equal(url,UPSTREAM);assert.equal(opts.headers.Authorization,'Bearer SERVER_ONLY_KEY_MARKER');return sse();}});
 assert.equal(response.status,200);assert.equal(response.headers.get('Content-Type'),'text/event-stream');
 const body=await response.text();assert.match(body,/data: \[DONE\]/);assert.equal(body.includes('PRIVATE_PROVIDER_FIELD'),false);assert.equal(upstream,1);
});
test('worker exposes disabled publisher-funded compatibility route without asset fallback, auth header or fake readiness',async()=>{
 let assets=0;
 const disabled=await worker.fetch(new Request('https://sutra.test/api/v1/chat/completions',{method:'POST',headers:{Origin:'https://sutra.test','Content-Type':'application/json'},body:JSON.stringify(payload())}),{ASSETS:{fetch:()=>{assets++;}}});
 assert.equal(disabled.status,503);assert.equal(assets,0);assert.match(await disabled.text(),/DISABLED/);
 const badAuth=await handleInference(request(payload(),{Authorization:'Bearer visitor-key'},'/api/v1/chat/completions'),environment(),{fetchImpl:async()=>{throw Error('must not contact');}});
 assert.equal(badAuth.status,403);
});
test('configured status publishes only the same-origin publisher-funded router contract; disabled status publishes none',async()=>{
 const disabled=await worker.fetch(new Request('https://sutra.test/api/status'),{});const d=await disabled.json();
 assert.deepEqual(d,{inference:'disabled',sourceTools:'catalog',content:{mode:'synthetic',contentVersion:'synthetic-timing-v1',catalogSha256:'a12d95aab97bbc047a2b88d73f4814072c48c3f2e55adeb0381a7b8d36c45333',primarySourceId:'synthetic-timing-fixture'},factualTruth:'unverified'});
 const configured=await worker.fetch(new Request('https://sutra.test/api/status'),environment());const c=await configured.json();
 assert.equal(c.inference,'configured');assert.equal(c.model,'operator-approved');assert.equal(c.routerBase,'/api/v1');assert.equal(c.publisherFunded,true);assert.equal(c.byok,false);
});

test('publisher-funded facade accepts the current upstream reference-runtime request shape without visitor key',async()=>{
 const referenceBody={model:'operator-approved',messages:[{role:'user',content:'Find the source-backed lesson step.'}],stream:true,
  tools:[{type:'function',function:{name:'source_lookup',description:'Read source evidence.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}}}],tool_choice:'auto'};
 let seen;
 const response=await handleInference(request(referenceBody,{},'/api/v1/chat/completions'),environment(),{fetchImpl:async(_url,opts)=>{seen=JSON.parse(opts.body);return sse();}});
 assert.equal(response.status,200);assert.equal(seen.model,'operator-approved');assert.equal(seen.stream,true);assert.equal(seen.tool_choice,'auto');
 assert.equal(seen.tools[0].function.name,'source_lookup');assert.equal(seen.max_completion_tokens,512);assert.deepEqual(seen.stream_options,{include_usage:true});
 assert.equal(Object.hasOwn(seen,'max_tokens'),false);assert.equal(Object.hasOwn(seen,'Authorization'),false);
});
test('facade still rejects caller-controlled provider knobs, explicit additionalProperties true and tool_choice without tools',async()=>{
 for(const body of [
  {...payload(),temperature:0.9},
  {model:'operator-approved',messages:[{role:'user',content:'x'}],stream:true,tool_choice:'auto'},
  {model:'operator-approved',messages:[{role:'user',content:'x'}],stream:true,tools:[{type:'function',function:{name:'x',description:'x',parameters:{type:'object',properties:{},additionalProperties:true}}}],tool_choice:'auto'}
 ]){
  let contacted=0;const response=await handleInference(request(body,{},'/api/v1/chat/completions'),environment(),{fetchImpl:async()=>{contacted++;return sse();}});
  assert.equal(response.status,400);assert.equal(contacted,0);
 }
});

test('unknown nested tool-call metadata fails before quota or provider',async()=>{
 let reservations=0,upstream=0;
 const env=environment(async()=>{reservations++;throw Error('Unexpected quota access');});
 const call={id:'call-001',type:'function',function:{name:'source_lookup',arguments:'{}'}};
 const assistant={role:'assistant',content:null,tool_calls:[call]};
 const tool={type:'function',function:{name:'source_lookup',description:'Read source.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}}};
 const candidates=[
  {...payload(),messages:[payload().messages[0],{...assistant,tool_calls:[{...call,url:'https://attacker.example'}]}]},
  {...payload(),messages:[payload().messages[0],{...assistant,tool_calls:[{...call,function:{...call.function,upstream:'http://internal'}}]}]},
  {...payload(),tools:[{...tool,network:'https://evil.example'}]},
  {...payload(),messages:[payload().messages[0],{...assistant,tool_calls:[{...call,secret:'leak'}]}]},
  {...payload(),tools:[{...tool,function:{...tool.function,url:'http://internal'}}]}
 ];
 for(const body of candidates){
  const response=await handleInference(request(body),env,{fetchImpl:async()=>{upstream++;return sse();}});
  assert.equal(response.status,400,'unknown nested metadata must fail closed');
 }
 assert.equal(reservations,0);assert.equal(upstream,0);
});

test('historical tool-call messages must form one declared, schema-valid, fully resolved sequence before quota',async()=>{
 const declared={type:'function',function:{name:'source_lookup',description:'Read source evidence.',parameters:{type:'object',properties:{request:{type:'string',minLength:1,maxLength:120}},required:['request'],additionalProperties:false}}};
 const call={id:'call-1',type:'function',function:{name:'source_lookup',arguments:'{"request":"timing"}'}};
 const user={role:'user',content:'Find timing'},assistant={role:'assistant',content:null,tool_calls:[call]},tool={role:'tool',tool_call_id:'call-1',name:'source_lookup',content:'{"ok":true}'};
 let reserve=0,upstream=0;const env=environment(async(url)=>{if(new URL(url).pathname==='/release')return Response.json({released:true});reserve++;return Response.json({allowed:true,lease:'00000000-0000-4000-8000-000000000551'});});
 const good={model:'operator-approved',stream:true,messages:[user,assistant,tool],tools:[declared],tool_choice:'auto'};
 const ok=await handleInference(request(good),env,{fetchImpl:async()=>{upstream++;return sse();}});assert.equal(ok.status,200);await ok.text();assert.equal(reserve,1);assert.equal(upstream,1);
 const invalid=[
  {...good,messages:[user,assistant]},
  {...good,messages:[user,assistant,{...tool,name:'other'}]},
  {...good,messages:[user,assistant,tool,tool]},
  {...good,messages:[user,assistant,{role:'user',content:'interleave'},tool]},
  {...good,messages:[user,{...assistant,tool_calls:[{...call,function:{name:'undeclared',arguments:'{}'}}]},tool]},
  {...good,messages:[user,{...assistant,tool_calls:[{...call,function:{name:'source_lookup',arguments:'{"request":""}'}}]},tool]},
  {...good,tools:[declared,{...declared}]}
 ];
 reserve=0;upstream=0;
 for(const body of invalid){const response=await handleInference(request(body),env,{fetchImpl:async()=>{upstream++;return sse();}});assert.equal(response.status,400);}
 assert.equal(reserve,0);assert.equal(upstream,0);
});

test('release content identity must match the Worker-compiled catalog before status, source tools or inference are exposed',async()=>{
 assert.equal(contentBindingMatches({}),true,'development mode remains explicit when no release binding is supplied');
 assert.equal(contentBindingMatches({SUTRA_ENABLE_INFERENCE:'true'}),false,'configured inference cannot run without an explicit content binding');
 assert.equal(contentBindingMatches({SUTRA_MAX_DAILY_SOURCE_READS:'100'}),false,'public source quota configuration also requires exact content binding');
 const exact={SUTRA_CONTENT_VERSION:'synthetic-timing-v1',SUTRA_CONTENT_MODE:'synthetic',SUTRA_CATALOG_SHA256:'a12d95aab97bbc047a2b88d73f4814072c48c3f2e55adeb0381a7b8d36c45333',SUTRA_TRANSCRIPT_SHA256:'a1930687d25bfe7fe8f2483c55d1aca83cdc3f4dcc39424dd6569aea9fe9660d'};
 assert.equal(contentBindingMatches(exact),true);
 for(const mutate of [
  x=>x.SUTRA_CONTENT_VERSION='reviewed-v2',
  x=>x.SUTRA_CONTENT_MODE='reviewed',
  x=>x.SUTRA_CATALOG_SHA256='f'.repeat(64),
  x=>x.SUTRA_TRANSCRIPT_SHA256='e'.repeat(64),
  x=>delete x.SUTRA_CONTENT_MODE
 ]){
  const env={...exact};mutate(env);assert.equal(contentBindingMatches(env),false);
  const status=await worker.fetch(new Request('https://sutra.test/api/status'),env);assert.equal(status.status,503);assert.match(await status.text(),/CONTENT_BINDING_MISMATCH/);
  const source=await worker.fetch(new Request('https://sutra.test/api/source-tools',{method:'POST',headers:{Origin:'https://sutra.test','Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list'})}),env);assert.equal(source.status,503);
 }
});

test('source quota sharding prevents a single stored value from accumulating all clients',async()=>{
 const store=storage(),q=new InferenceQuota({storage:store},{SUTRA_MAX_DAILY_SOURCE_READS:'300',SUTRA_MAX_CLIENT_SOURCE_READS:'1'});
 for(let i=0;i<256;i++){
  const key=i.toString(16).padStart(2,'0')+'a'.repeat(62);
  const response=await q.fetch(new Request('https://quota.internal/source-read',{method:'POST',body:JSON.stringify({clientKey:key,...admissionWindow()})}));
  assert.equal(response.status,200);
 }
 assert.equal(store.inspect('source-quota').total,256);
 const buckets=store.keys().filter(k=>k.startsWith('source-quota:'));assert.equal(buckets.length,256);
 assert.ok(buckets.every(key=>Object.keys(store.inspect(key).counts).length===1));
 assert.equal(Object.hasOwn(store.inspect('source-quota'),'clients'),false);
});

test('source quota resets global and sharded client counters on UTC day rollover while rejecting backwards time',async()=>{
 const store=storage();let now=Date.parse('2026-11-24T23:59:59Z');
 const q=new InferenceQuota({storage:store},{SUTRA_MAX_DAILY_SOURCE_READS:'2',SUTRA_MAX_CLIENT_SOURCE_READS:'1'},{clock:()=>now});
 const key='ab'+'c'.repeat(62),req=()=>new Request('https://quota.internal/source-read',{method:'POST',body:JSON.stringify({clientKey:key,...admissionWindow(now)})});
 assert.equal((await q.fetch(req())).status,200);assert.equal((await q.fetch(req())).status,429);
 assert.equal(store.inspect('source-quota').total,1);assert.equal(store.inspect('source-quota:ab').counts[key],1);
 now+=2000;assert.equal((await q.fetch(req())).status,200,'new UTC day gets fresh global and client allowance');
 assert.equal(store.inspect('source-quota').day,'2026-11-25');assert.equal(store.inspect('source-quota').total,1);
 assert.equal(store.inspect('source-quota:ab').day,'2026-11-25');assert.equal(store.inspect('source-quota:ab').counts[key],1);
 now=Date.parse('2026-11-24T12:00:00Z');assert.equal((await q.fetch(req())).status,503,'backwards clock fails closed rather than reopening quota');
});

test('pre-aborted model and source requests touch neither quota nor upstream',async()=>{
 const c=new AbortController();c.abort();let quota=0,upstream=0;
 const env={...environment(),SUTRA_MAX_DAILY_SOURCE_READS:'10',SUTRA_MAX_CLIENT_SOURCE_READS:'2',SUTRA_QUOTA:{idFromName(){quota++;throw Error('must not touch');}}};
 const model=await handleInference(new Request(request(),{signal:c.signal}),env,{fetchImpl:async()=>{upstream++;return sse();}});
 assert.equal(model.status,499);assert.equal((await model.json()).error.code,'CANCELLED');
 const source=await handleSourceTools(new Request(request({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'search_lesson',arguments:{query:'timing'}}},{},'/api/source-tools'),{signal:c.signal}),env);
 assert.equal(source.status,499);assert.deepEqual(await source.json(),{error:{code:'SOURCE_CANCELLED'}});
 assert.equal(quota,0);assert.equal(upstream,0);
});
test('cancellation during quota admission produces no upstream or completed source receipt',async()=>{
 for(const source of [false,true]){
  const c=new AbortController(),operations=[];let upstream=0;
  const env={...environment(async(url,opts)=>{operations.push(new URL(url).pathname);c.abort();assert.equal(opts.signal.aborted,true);return Response.json({allowed:true,lease:'00000000-0000-4000-8000-000000000111'});}),SUTRA_MAX_DAILY_SOURCE_READS:'10',SUTRA_MAX_CLIENT_SOURCE_READS:'2'};
  const body=source?{jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'search_lesson',arguments:{query:'timing'}}}:payload();
  const r=new Request(request(body,{},source?'/api/source-tools':'/api/infer'),{signal:c.signal});
  const response=source?await handleSourceTools(r,env):await handleInference(r,env,{fetchImpl:async()=>{upstream++;return sse();}});
  assert.equal(response.status,499);assert.ok(!JSON.stringify(await response.json()).includes('receipts'));assert.equal(upstream,0);
  assert.deepEqual(operations,[source?'/source-read':'/reserve'],'no implicit retry; ambiguous reservation remains conservatively charged');
 }
});
test('malformed configured source quota disables optional model execution rather than wasting a model call',async()=>{
 const env={...environment(),SUTRA_MAX_DAILY_SOURCE_READS:'10',SUTRA_MAX_CLIENT_SOURCE_READS:'11'};let calls=0;
 assert.equal(inferenceStatus(env),false);
 assert.equal((await handleInference(request(),env,{fetchImpl:async()=>{calls++;return sse();}})).status,503);assert.equal(calls,0);
});

test('upstream must return a complete exact SSE 200 before streaming or emitting DONE',async()=>{
 const good='data: {"choices":[{"index":0,"delta":{"content":"unexpected"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n';
 for(const response of [
  Object.defineProperty(new Response(good,{headers:{'Content-Type':'text/event-stream'}}),'url',{value:'https://api.openai.com/v1/other'}),
  new Response(good,{status:206,headers:{'Content-Type':'text/event-stream'}}),
  new Response(good,{headers:{'Content-Type':'text/html; text/event-stream'}}),
  new Response(good,{headers:{'Content-Type':'text/event-stream','Content-Range':'bytes 0-5/6'}})
 ]){
  let release=0,upstream=0;
  const env=environment(async(url)=>new URL(url).pathname==='/release'?(release++,Response.json({released:true})):Response.json({allowed:true,lease:'00000000-0000-4000-8000-000000000919'}));
  const publicResponse=await handleInference(request(),env,{fetchImpl:async(url,opts)=>{upstream++;assert.equal(url,UPSTREAM);assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'manual');assert.equal(opts.cache,'no-store');return response;}});
  assert.equal(publicResponse.status,502);
  assert.doesNotMatch(await publicResponse.text(),/unexpected|\[DONE\]/);
  assert.equal(upstream,1);assert.equal(release,1);assert.equal(response.body.locked,false);
 }
});
test('late upstream response body is disposed and quota lease released once after aborted request',async()=>{
 const abort=new AbortController();let started=false,releaseFetch,released=0,cancelled=0;
 const env=environment(async url=>new URL(url).pathname==='/release'?(released++,Response.json({released:true})):Response.json({allowed:true,lease:'00000000-0000-4000-8000-000000000919'}));
 const pending=handleInference(new Request(request(),{signal:abort.signal}),env,{fetchImpl:()=>{started=true;return new Promise(resolve=>{releaseFetch=resolve;});}});
 for(let i=0;i<100&&!started;i++)await new Promise(resolve=>setTimeout(resolve,0));
 assert.equal(started,true);
 abort.abort();const result=await pending;assert.equal(result.status,499);assert.equal((await result.json()).error.code,'CANCELLED');
 const late=new Response(new ReadableStream({cancel(){cancelled++;}}),{headers:{'Content-Type':'text/event-stream'}});
 releaseFetch(late);
 for(let i=0;i<100&&!cancelled;i++)await new Promise(resolve=>setTimeout(resolve,0));
 assert.equal(cancelled,1);assert.equal(released,1);assert.equal(late.body.locked,false);
});

test('upstream response received at abort handoff is disposed before returning cancellation',async()=>{
 const abort=new AbortController();let released=0,disposed=0,contacts=0;
 const env=environment(async url=>new URL(url).pathname==='/release'?(released++,Response.json({released:true})):Response.json({allowed:true,lease:'00000000-0000-4000-8000-000000000920'}));
 const response=new Response(new ReadableStream({cancel(){disposed++;}}),{headers:{'Content-Type':'text/event-stream'}});
 const result=await handleInference(new Request(request(),{signal:abort.signal}),env,{fetchImpl:()=>{
  contacts++;queueMicrotask(()=>queueMicrotask(()=>abort.abort()));return response;
 }});
 assert.equal(result.status,499);assert.equal((await result.json()).error.code,'CANCELLED');assert.equal(contacts,1);assert.equal(released,1);
 for(let i=0;i<20&&!disposed;i++)await new Promise(resolve=>setTimeout(resolve,0));
 assert.equal(disposed,1,'upstream accepted by promise but rejected at signal recheck still belongs to Worker');assert.equal(response.body.locked,false);
});

test('Worker JSON reads use a bounded byte buffer across empty and tiny chunks, malformed UTF-8 and overflow',async()=>{
 const bytes=new TextEncoder().encode('{"word":"नेपाल"}');let cancelled=0;
 const stream=new ReadableStream({start(c){for(const b of bytes){c.enqueue(new Uint8Array(0));c.enqueue(Uint8Array.of(b));}c.close();},cancel(){cancelled++;}});
 const req=new Request('https://sutra.test/api/infer',{method:'POST',body:stream,duplex:'half'});
 assert.deepEqual(await readJson(req,bytes.length),{word:'नेपाल'});assert.equal(req.body.locked,false);assert.equal(cancelled,0);
 for(const payload of [Uint8Array.of(0x22,0xc0,0xaf,0x22),new TextEncoder().encode('123456789')]){
  const body=new ReadableStream({start(c){for(const b of payload)c.enqueue(Uint8Array.of(b));}});
  const bad=new Request('https://sutra.test/api/infer',{method:'POST',body,duplex:'half'});
  if(payload.length===4){const invalid=new Request('https://sutra.test/api/infer',{method:'POST',body:payload});await assert.rejects(readJson(invalid,8));assert.equal(invalid.body.locked,false);await bad.body.cancel();}
  else{await assert.rejects(readJson(bad,8),/size/);assert.equal(bad.body.locked,false);}
 }
});
test('cancelled held Worker JSON body releases reader and does not reach quota or upstream',async()=>{
 const abort=new AbortController();let cancelled=0,reserved=0,contacts=0,started;
 const pulled=new Promise(resolve=>{started=resolve;});
 const body=new ReadableStream({pull(){started();return new Promise(()=>{});},cancel(){cancelled++;}});
 const req=new Request('https://sutra.test/api/infer',{method:'POST',headers:{Origin:'https://sutra.test','Content-Type':'application/json'},body,duplex:'half',signal:abort.signal});
 const pending=handleInference(req,environment(async()=>{reserved++;return Response.json({allowed:true});}),{fetchImpl:()=>{contacts++;return sse();}});
 await pulled;abort.abort();const result=await pending;
 assert.equal(result.status,499);assert.equal(reserved,0);assert.equal(contacts,0);assert.equal(cancelled,1);assert.equal(req.body.locked,false);
});

test('admission window refuses delayed queued reserve and old-day source hash before charging',async()=>{
 let now=Date.parse('2026-11-24T23:59:57Z');const store=storage();
 const cfg={SUTRA_MAX_DAILY_CALLS:'10',SUTRA_MAX_CLIENT_CALLS:'4',SUTRA_MAX_CONCURRENT:'2',SUTRA_MAX_DAILY_SOURCE_READS:'10',SUTRA_MAX_CLIENT_SOURCE_READS:'4'};
 const q=new InferenceQuota({storage:store},cfg,{clock:()=>now});
 const delayed=quotaRequest('a',100,64,now);
 const oldDay=new Request('https://quota.internal/source-read',{method:'POST',body:JSON.stringify({clientKey:'a'.repeat(64),...admissionWindow(now)})});
 now+=4000; // within original five seconds, but different UTC day
 assert.equal((await q.fetch(delayed)).status,503);assert.equal((await q.fetch(oldDay)).status,503);
 assert.equal(store.inspect(),undefined);assert.equal(store.inspect('source-quota'),undefined);
 const expired=quotaRequest('a',100,64,now);now+=ADMISSION_MS;
 assert.equal((await q.fetch(expired)).status,503);assert.equal(store.inspect(),undefined);
 const fresh=await q.fetch(quotaRequest('a',100,64,now));assert.equal(fresh.status,200);assert.equal(store.inspect().total,1);
});
test('cancelled admitted request with lost quota response retains charge, expires its unknown lease, never retries or calls provider',async()=>{
 let now=Date.now(),contacts=0,reserves=0,releases=0,releaseReply,admitted;
 const store=storage(),cfg={SUTRA_MAX_DAILY_CALLS:'3',SUTRA_MAX_CLIENT_CALLS:'3',SUTRA_MAX_CONCURRENT:'1'};
 const q=new InferenceQuota({storage:store},cfg,{clock:()=>now});
 const ready=new Promise(resolve=>{admitted=resolve;});
 const abort=new AbortController();
 const env={...environment(async(url,opts)=>{
  if(new URL(url).pathname==='/release'){releases++;return q.fetch(new Request(url,opts));}
  reserves++;const response=await q.fetch(new Request(url,opts));assert.equal(response.status,200);await response.body.cancel();admitted();
  return new Promise(resolve=>{releaseReply=resolve;});
 }),...cfg};
 const pending=handleInference(new Request(request(),{signal:abort.signal}),env,{fetchImpl:()=>{contacts++;return sse();}});
 await ready;abort.abort();assert.equal((await pending).status,499);
 assert.equal(reserves,1);assert.equal(releases,0);assert.equal(contacts,0);
 const charged=store.inspect();assert.equal(charged.total,1);assert.equal(charged.outputTokens,512);
 assert.equal(Object.keys(charged.active).length,1);
 let disposed=0;releaseReply(new Response(new ReadableStream({cancel(){disposed++;}}),{headers:{'Content-Type':'application/json'}}));
 for(let i=0;i<50&&!disposed;i++)await new Promise(resolve=>setTimeout(resolve,0));
 assert.equal(disposed,1);
 now+=LEASE_MS-1;
 assert.equal((await q.fetch(quotaRequest('b',100,64,now))).status,429);assert.equal(store.inspect().total,1);
 now+=1;
 const fresh=await q.fetch(quotaRequest('b',100,64,now));assert.equal(fresh.status,200);
 const lease=(await fresh.json()).lease;
 // A delayed release of the original lease must not free another admission.
 await q.fetch(quotaRelease(Object.keys(charged.active)[0]));
 assert.deepEqual(Object.keys(store.inspect().active),[lease]);
 assert.equal(store.inspect().total,2);assert.equal(store.inspect().outputTokens,576);
 await q.fetch(quotaRelease(lease));assert.equal(store.inspect().total,2);
});
test('partial, non-JSON, oversized or substituted quota success cannot reach provider',async()=>{
 for(const response of [
  new Response('{}',{status:206,headers:{'Content-Type':'application/json'}}),
  new Response('{"allowed":true}',{headers:{'Content-Type':'text/plain'}}),
  Response.json({allowed:true,lease:'00000000-0000-4000-8000-000000000123',extra:'x'.repeat(600)}),
  Object.defineProperty(Response.json({allowed:true,lease:'00000000-0000-4000-8000-000000000123'}),'url',{value:'https://quota.internal/other'})
 ]){
  let contacts=0;const result=await handleInference(request(),environment(async()=>response),{fetchImpl:()=>{contacts++;return sse();}});
  assert.equal(result.status,503);assert.equal(contacts,0);assert.equal(response.body.locked,false);
 }
});

test('Worker SSE applies downstream backpressure and releases on cancellation while consumer is idle',async()=>{
 let pulls=0,cancelled=0,releases=0;
 const abort=new AbortController(),enc=new TextEncoder();
 const upstream=new Response(new ReadableStream({
  pull(c){pulls++;c.enqueue(enc.encode('data: {"choices":[{"index":0,"delta":{"content":"x"},"finish_reason":null}]}\n\n'));},
  cancel(){cancelled++;}
 }),{headers:{'Content-Type':'text/event-stream'}});
 const env=environment(async url=>{
  if(new URL(url).pathname==='/release'){releases++;return Response.json({released:true});}
  return Response.json({allowed:true,lease:'00000000-0000-4000-8000-000000000921'});
 });
 const response=await handleInference(new Request(request(),{signal:abort.signal}),env,{fetchImpl:async()=>upstream});
 assert.equal(response.status,200);
 await new Promise(resolve=>setTimeout(resolve,20));
 assert.ok(pulls>=1&&pulls<=3,'idle downstream must not drain unlimited upstream events: '+pulls);
 const reader=response.body.getReader();
 const first=await reader.read();assert.equal(first.done,false);assert.match(new TextDecoder().decode(first.value),/content/);
 abort.abort();
 await assert.rejects(reader.read());
 reader.releaseLock();
 for(let i=0;i<100&&(!cancelled||!releases);i++)await new Promise(resolve=>setTimeout(resolve,0));
 assert.equal(cancelled,1);assert.equal(releases,1);assert.equal(upstream.body.locked,false);
});

test('quota deadline is rechecked after storage reads and cannot charge a queued expired request',async()=>{
 const store=storage();let now=Date.parse('2026-11-24T12:00:00Z'),readStarted,releaseRead;
 const started=new Promise(resolve=>{readStarted=resolve;});
 const wrapper={transaction:fn=>store.transaction(tx=>fn({...tx,async get(key){readStarted();await new Promise(resolve=>{releaseRead=resolve;});return tx.get(key);}}))};
 const config={SUTRA_MAX_DAILY_CALLS:'4',SUTRA_MAX_CLIENT_CALLS:'2',SUTRA_MAX_CONCURRENT:'1'};
 const quota=new InferenceQuota({storage:wrapper},config,{clock:()=>now});
 const pending=quota.fetch(quotaRequest('a',100,64,now));
 await started;now+=ADMISSION_MS;releaseRead();
 assert.equal((await pending).status,503);assert.equal(store.inspect(),undefined);
 const fresh=new InferenceQuota({storage:store},config,{clock:()=>now});
 assert.equal((await fresh.fetch(quotaRequest('a',100,64,now))).status,200);
});
test('repeated ambiguous admissions consume bounded daily allowance without any refund or replay',async()=>{
 const store=storage();let now=Date.parse('2026-11-24T12:00:00Z');
 const quota=new InferenceQuota({storage:store},{SUTRA_MAX_DAILY_CALLS:'3',SUTRA_MAX_CLIENT_CALLS:'2',SUTRA_MAX_CONCURRENT:'1'},{clock:()=>now});
 for(let i=0;i<2;i++){
  const response=await quota.fetch(quotaRequest('a',100,64,now));assert.equal(response.status,200);
  // Simulate a lost reply: no lease is read and no release is attempted.
  await response.body.cancel();
  for(let j=0;j<5;j++)assert.equal((await quota.fetch(quotaRequest('b',100,64,now))).status,429);
  assert.equal(store.inspect().total,i+1);
  now+=LEASE_MS;
 }
 assert.equal((await quota.fetch(quotaRequest('a',100,64,now))).status,429,'unknown/expired reservations still count toward client cap');
 const final=await quota.fetch(quotaRequest('b',100,64,now));assert.equal(final.status,200);
 await quota.fetch(quotaRelease((await final.json()).lease));
 assert.equal((await quota.fetch(quotaRequest('c',100,64,now))).status,429,'global budget cannot be reset by release');
 assert.equal(store.inspect().total,3);assert.equal(store.inspect().inputBytes,300);assert.equal(store.inspect().outputTokens,192);
});

test('Worker uses Workerd-compatible non-following redirect mode; all redirects are refused before a second contact',async()=>{
 for(const status of [301,302,303,307,308]){
  let upstream=0,released=0;
  const env=environment(async(url,opts)=>{
   assert.equal(opts.redirect,'manual','internal binding uses supported non-following mode');
   if(new URL(url).pathname==='/release'){released++;return Response.json({released:true});}
   return Response.json({allowed:true,lease:'00000000-0000-4000-8000-000000000922'});
  });
  const response=await handleInference(request(),env,{fetchImpl:async(url,opts)=>{
   upstream++;assert.equal(url,UPSTREAM);assert.equal(opts.redirect,'manual');
   return new Response('PRIVATE_REDIRECT_BODY',{status,headers:{Location:'https://unapproved.example/steal'}});
  }});
  assert.equal(response.status,502);assert.equal(upstream,1);assert.equal(released,1);
  assert.equal(response.headers.has('location'),false);assert.doesNotMatch(await response.text(),/unapproved|PRIVATE_REDIRECT_BODY/);
 }
});

test('successful terminal frame waits for bounded quota teardown; cancellation during teardown cannot certify DONE',async()=>{
 for(const abortDuringRelease of [false,true]){
  let releaseEntered,unblockRelease,releases=0;const abort=new AbortController();
  const entered=new Promise(resolve=>{releaseEntered=resolve;});
  const env=environment(async url=>{
   if(new URL(url).pathname==='/release'){
    releases++;releaseEntered();await new Promise(resolve=>{unblockRelease=resolve;});return Response.json({released:true});
   }
   return Response.json({allowed:true,lease:'00000000-0000-4000-8000-000000000923'});
  });
  const response=await handleInference(new Request(request(),{signal:abort.signal}),env,{fetchImpl:async()=>sse()});
  const reader=response.body.getReader(),decoder=new TextDecoder();
  assert.match(decoder.decode((await reader.read()).value),/hello/);
  assert.match(decoder.decode((await reader.read()).value),/stop/);
  const last=reader.read();last.catch(()=>{});await entered;
  const observed=await Promise.race([last.then(()=>true,()=>true),new Promise(resolve=>setTimeout(()=>resolve(false),15))]);
  assert.equal(observed,false,'terminal must remain pending until release settles');
  if(abortDuringRelease)abort.abort();unblockRelease();
  if(abortDuringRelease)await assert.rejects(last,e=>e.code==='CANCELLED');
  else {assert.equal(decoder.decode((await last).value),'data: [DONE]\n\n');assert.equal((await reader.read()).done,true);}
  reader.releaseLock();assert.equal(releases,1);
 }
});

test('JSON request media type is exact at both inference and source boundaries before body reads or quota',async()=>{
 const env=environment();let quota=0,upstream=0;env.SUTRA_QUOTA={get(){quota++;throw Error('unexpected quota');},idFromName(){quota++;throw Error('unexpected quota');}};
 for(const type of ['application/jsonp','application/json-unknown','text/plain, application/json']){
  const response=await handleInference(request(payload(),{'Content-Type':type}),env,{fetchImpl:()=>{upstream++;return sse();}});
  assert.equal(response.status,403);
  const source=await handleSourceTools(new Request('https://sutra.test/api/source-tools',{method:'POST',headers:{Origin:'https://sutra.test','Content-Type':type},body:'{"jsonrpc":"2.0","id":1,"method":"tools/list"}'}));
  assert.equal(source.status,403);
 }
 assert.equal(quota,0);assert.equal(upstream,0);
 const source=await handleSourceTools(new Request('https://sutra.test/api/source-tools',{method:'POST',headers:{Origin:'https://sutra.test','Content-Type':'Application/JSON; charset=utf-8'},body:'{"jsonrpc":"2.0","id":1,"method":"tools/list"}'}));
 assert.equal(source.status,200);
});
test('incomplete SSE terminal event and named error event cannot produce Worker DONE',async()=>{
 for(const suffix of ['data: [DONE]\n','event: error\ndata: [DONE]\n\n']){
  const response=await handleInference(request(),environment(),{fetchImpl:()=>sse(suffix)});
  assert.equal(response.status,200);const text=await response.text();
  assert.match(text,/INCOMPLETE_STREAM/);assert.doesNotMatch(text,/\[DONE\]/);
 }
});

test('empty request fragments fail before quota or provider contact',async()=>{
 let pulls=0,cancelled=0,reserved=0,contacts=0;
 const stream=new ReadableStream({pull(c){pulls++;c.enqueue(new Uint8Array(0));},cancel(){cancelled++;}});
 const req=new Request('https://sutra.test/api/infer',{method:'POST',headers:request().headers,body:stream,duplex:'half'});
 const result=await handleInference(req,environment(async()=>{reserved++;return Response.json({allowed:true});}),{fetchImpl:()=>{contacts++;return sse();}});
 assert.equal(result.status,400);assert.equal(reserved,0);assert.equal(contacts,0);assert.ok(pulls<=258);assert.equal(cancelled,1);assert.equal(req.body.locked,false);
});

test('ambiguous request JSON and historical tool arguments fail before quota or upstream',async()=>{
 let quota=0,upstream=0;
 const env=environment(async()=>{quota++;throw Error('must not reserve');});
 const raw=(body,path='/api/infer')=>new Request('https://sutra.test'+path,{method:'POST',headers:{Origin:'https://sutra.test','Content-Type':'application/json'},body});
 const duplicate='{"model":"unapproved","model":"operator-approved","stream":true,"messages":[{"role":"user","content":"hello"}],"tools":[]}';
 const schema={type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false};
 const history={...payload(),tools:[{type:'function',function:{name:'evidence',description:'Read',parameters:schema}}],messages:[{role:'user',content:'hello'},{role:'assistant',content:null,tool_calls:[{id:'one',type:'function',function:{name:'evidence',arguments:'{"request":"first","request":"second"}'}}]},{role:'tool',tool_call_id:'one',name:'evidence',content:'fixture'}]};
 for(const body of [duplicate,JSON.stringify(history)])assert.equal((await handleInference(raw(body),env,{fetchImpl:async()=>{upstream++;throw Error('must not contact');}})).status,400);
 const rpc='{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"search_lesson","arguments":{"query":"first","query":"timing"}}}';
 assert.equal((await handleSourceTools(raw(rpc,'/api/source-tools'),env)).status,400);
 assert.equal(quota,0);assert.equal(upstream,0);
});

test('hosted provider selection admits exact server-owned endpoint and cap only',async()=>{
 const expected={openai:[UPSTREAM,'max_completion_tokens'],gemini:['https://generativelanguage.googleapis.com/v1beta/openai/chat/completions','max_tokens'],groq:['https://api.groq.com/openai/v1/chat/completions','max_tokens'],openrouter:['https://openrouter.ai/api/v1/chat/completions','max_tokens']};
 for(const [provider,[endpoint,field]] of Object.entries(expected)){
  const env={...environment(),SUTRA_HOSTED_PROVIDER:provider};let calls=0;
  const response=await handleInference(request(payload(),{Cookie:'private-cookie',Referer:'https://private.example/task?secret=1'}),env,{fetchImpl:async(url,init)=>{
   calls++;assert.equal(url,endpoint);assert.equal(init.headers.Authorization,'Bearer SERVER_ONLY_KEY_MARKER');assert.equal(init.headers.Cookie,undefined);assert.equal(init.headers.Referer,undefined);assert.equal(init.headers.Origin,undefined);assert.equal(init.redirect,'manual');assert.equal(init.credentials,'omit');
   const body=JSON.parse(init.body);assert.equal(body[field],512);assert.equal(Object.hasOwn(body,field==='max_tokens'?'max_completion_tokens':'max_tokens'),false);assert.equal(body.stream,true);return sse();
  }});assert.equal(response.status,200);assert.match(await response.text(),/\[DONE\]/);assert.equal(calls,1);
 }
 for(const bad of [{SUTRA_HOSTED_PROVIDER:'invalid'},{SUTRA_HOSTED_PROVIDER:'openrouter',SUTRA_MODELS:'openrouter/free'},{SUTRA_HOSTED_PROVIDER:'openrouter',SUTRA_MODELS:'openrouter/auto'}]){
  const env={...environment(),...bad};let contacts=0;const response=await handleInference(request(),env,{fetchImpl:async()=>{contacts++;return sse();}});assert.equal(response.status,503);assert.equal(contacts,0);
 }
});
test('client cannot override provider or reuse stale route pin after provider switch',async()=>{
 const {inferenceContractId}=await import('../inference.js');let contacts=0;
 const fetchImpl=async()=>{contacts++;return sse();},env=environment(),stale=await inferenceContractId(env),switched={...env,SUTRA_HOSTED_PROVIDER:'groq'};
 assert.equal((await handleInference(request(payload(),{'X-Sutra-Inference-Contract':stale}),switched,{fetchImpl})).status,409);
 assert.equal((await handleInference(request({...payload(),provider:'gemini'}),switched,{fetchImpl})).status,400);
 assert.equal(contacts,0);
});

test('quota rejects ambiguous wire messages before any storage transaction',async()=>{
 let transactions=0;const store={transaction(){transactions++;throw Error('must not reach storage');}};
 const q=new InferenceQuota({storage:store},{SUTRA_MAX_DAILY_CALLS:'3',SUTRA_MAX_CLIENT_CALLS:'2',SUTRA_MAX_CONCURRENT:'2',SUTRA_MAX_DAILY_SOURCE_READS:'3',SUTRA_MAX_CLIENT_SOURCE_READS:'2'});
 for(const route of ['/reserve','/release','/source-read'])for(const body of ['{"x":1,"x":2}','{"x":1,"\\u0078":2}','{"x":"'+('é'.repeat(256))+'"}']){
  assert.equal((await q.fetch(new Request('https://quota.internal'+route,{method:'POST',body}))).status,400);
 }
 assert.equal(transactions,0);
});

test('legacy generic relay still allows missing usage; Groq terminal usage is projected',async()=>{
 const env={...environment(),SUTRA_HOSTED_PROVIDER:'groq'};
 const r=await handleInference(request(),env,{fetchImpl:async()=>sse('data: {"choices":[],"x_groq":{"usage":{"prompt_tokens":2,"completion_tokens":3,"total_tokens":5}}}\n\ndata: [DONE]\n\n')});
 const text=await r.text();assert.match(text,/"total_tokens":5/);assert.match(text,/\[DONE\]/);assert.doesNotMatch(text,/x_groq/);
 const missing=await handleInference(request(),env,{fetchImpl:async()=>sse()});assert.match(await missing.text(),/\[DONE\]/);
});


// Synthetic, clock-bounded operator attestations for the exact test routes.
async function qualifiedPool(env,groqCredential,{nvidia=true,groq=true,nvidiaCredential=typeof env.SUTRA_PROVIDER_KEY_NVIDIA==='string'?env.SUTRA_PROVIDER_KEY_NVIDIA:null}={}){
 const now=Date.now(),checkedAt=now-1000,expiresAt=Math.min(now+60000,Math.floor(now/86400000)*86400000+86400000),remainingCalls=Number(env.SUTRA_MAX_DAILY_CALLS??100),maxConcurrent=Number(env.SUTRA_MAX_CONCURRENT??2);
 if(!Number.isSafeInteger(remainingCalls)||remainingCalls<1||remainingCalls>1000||!Number.isSafeInteger(maxConcurrent)||maxConcurrent<1||maxConcurrent>10)throw Error('POOL_TEST_LIMITS');
 const base={profile:'sutra-public-free/v1',operatorApproved:true,capabilities:['chat','tools','sse','usage'],checkedAt,expiresAt,remainingCalls,maxConcurrent,evidenceDigest:'a'.repeat(64)},records={};
 if(nvidia){if(typeof nvidiaCredential!=='string')throw Error('NVIDIA_TEST_CREDENTIAL');records.nvidia={...base,provider:'nvidia',model:'nvidia/nemotron-3.5-lightning-30b-a3b',credentialBinding:await freeCredentialBinding(env,{provider:'nvidia',credential:nvidiaCredential},'nvidia/nemotron-3.5-lightning-30b-a3b'),entitlement:'nvidia-build-free-endpoint',pricing:'free-hosted-prototype-endpoint',spendCap:'provider-free-endpoint-no-paid-fallback',expiresAt:now+60000};}
 if(groq)records.groq={...base,checkedAt:Math.max(checkedAt,Math.floor(now/86400000)*86400000),provider:'groq',model:'openai/gpt-oss-120b',credentialBinding:await freeCredentialBinding(env,{provider:'groq',credential:groqCredential},'openai/gpt-oss-120b'),entitlement:'operator-verified-free-tier',pricing:'zero-input-output-and-tool-fees',spendCap:'provider-enforced-zero'};
 return {...env,SUTRA_POOL_FREE_ADMISSION:JSON.stringify(records)};
}
const poolSse=()=>new Response('data: '+JSON.stringify({choices:[{index:0,delta:{content:'hello'},finish_reason:'stop'}],usage:{prompt_tokens:1,completion_tokens:1,total_tokens:2}})+'\n\ndata: [DONE]\n\n',{headers:{'Content-Type':'text/event-stream'}});

test('malformed shared provider health fails closed before any physical provider dispatch',async()=>{
 const store=storage(),quotaEnv={SUTRA_MAX_DAILY_CALLS:'10',SUTRA_MAX_CLIENT_CALLS:'10',SUTRA_MAX_CONCURRENT:'4',SUTRA_MAX_DAILY_PROVIDER_ATTEMPTS:'10',SUTRA_MAX_CLIENT_PROVIDER_ATTEMPTS:'10',SUTRA_MAX_CONCURRENT_PROVIDER_ATTEMPTS:'1'},q=new InferenceQuota({storage:store},quotaEnv);
 await store.transaction(tx=>tx.put('provider-health:nvidia',{profile:'sutra-provider-health/v1',provider:'nvidia',successes:0,failures:0,cancelled:0,fallbackSelections:0,reportedTokenTotal:0,consecutiveFailures:0,cooldownUntil:0,updatedAt:0,lastOutcome:null,latencySamples:[-1],ttftSamples:[],idleGapSamples:[],tokenSamples:[],outcomes:{}}));
 const binding={idFromName:x=>x,get:()=>({fetch:(url,opts)=>q.fetch(new Request(url,opts))})};
 const env=await qualifiedPool({...environment(),...quotaEnv,SUTRA_QUOTA:binding,SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool',SUTRA_PROVIDER_KEY_GROQ:'GROQ_BAD_HEALTH',SUTRA_PROVIDER_KEY_NVIDIA:'NVIDIA_BAD_HEALTH'},'GROQ_BAD_HEALTH');
 let contacts=0;const response=await handleInference(request({...payload(),model:'sutra/public-pool'}),env,{fetchImpl:async()=>{contacts++;return poolSse();}});
 assert.equal(response.status,503);assert.equal((await response.json()).error.code,'PROVIDER_HEALTH_UNAVAILABLE');assert.equal(contacts,0);
 assert.equal(Object.keys(store.inspect('quota').active).length,0);assert.equal(store.inspect('provider-attempts'),undefined);
});

test('publisher pool requires NVIDIA credential while Groq credential is optional fallback',()=>{
 const base={...environment(),SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool'};
 const nvidiaOnly={...base,SUTRA_PROVIDER_KEY_NVIDIA:'NVIDIA_ONLY_SECRET'};const backend=inferenceBackend(nvidiaOnly);
 assert.equal(backend?.mode,'hosted_pool');assert.deepEqual(backend.routes.map(x=>x.provider),['nvidia']);assert.equal(inferenceStatus(nvidiaOnly),true);
 const groqOnly={...base,SUTRA_PROVIDER_KEY_GROQ:'GROQ_ONLY_SECRET'};assert.equal(inferenceBackend(groqOnly),null);assert.equal(inferenceStatus(groqOnly),false);
});

test('publisher pool resolves Secrets Store handles and fails over from NVIDIA to Groq only before streaming starts',async()=>{
 const reads={groq:0,nvidia:0},secret=(name,value)=>({get:async()=>{reads[name]++;return value;}});
 const env=await qualifiedPool({...environment(),SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool',SUTRA_PROVIDER_KEY_GROQ:secret('groq','GROQ_SECRET_MARKER'),SUTRA_PROVIDER_KEY_NVIDIA:secret('nvidia','NVIDIA_SECRET_MARKER')},'GROQ_SECRET_MARKER',{nvidiaCredential:'NVIDIA_SECRET_MARKER'});
 assert.equal(inferenceStatus(env),true,'opaque Secrets Store handles count as configured without reading values');
 assert.deepEqual(reads,{groq:0,nvidia:0});
 const backend=inferenceBackend(env);assert.equal(backend.mode,'hosted_pool');assert.equal(backend.routes[0].credential,undefined);
 const firstContract=await inferenceContractId(env);assert.match(firstContract,/^[a-f0-9]{64}$/);assert.deepEqual(reads,{groq:1,nvidia:1});
 const rotated={...env,SUTRA_PROVIDER_KEY_GROQ:secret('groq','GROQ_SECRET_ROTATED')};
 assert.notEqual(await inferenceContractId(rotated),firstContract,'credential rotation changes the opaque inference contract');
 const calls=[];
 const response=await handleInference(request({...payload(),model:'sutra/public-pool'}),env,{fetchImpl:async(url,opts)=>{
  calls.push({url,authorization:opts.headers.Authorization,body:JSON.parse(opts.body)});
  if(url==='https://integrate.api.nvidia.com/v1/chat/completions')return new Response('quota',{status:429});
  if(url==='https://api.groq.com/openai/v1/chat/completions')return poolSse();
  throw Error('unexpected');
 }});
 assert.equal(response.status,200);
 assert.equal(response.headers.get('X-Sutra-Provider'),'groq');
 const text=await response.text();
 assert.match(text,/\[DONE\]/);
 assert.equal(text.includes('GROQ_SECRET_MARKER'),false);
 assert.equal(text.includes('NVIDIA_SECRET_MARKER'),false);
 assert.deepEqual(calls.map(x=>x.url),['https://integrate.api.nvidia.com/v1/chat/completions','https://api.groq.com/openai/v1/chat/completions']);
 assert.equal(calls[0].authorization,'Bearer NVIDIA_SECRET_MARKER');
 assert.equal(calls[0].body.model,'nvidia/nemotron-3.5-lightning-30b-a3b');
 assert.equal(calls[1].authorization,'Bearer GROQ_SECRET_MARKER');
 assert.equal(calls[1].body.model,'openai/gpt-oss-120b');
 assert.equal(calls[0].body.chat_template_kwargs.enable_thinking,false);
 assert.ok(reads.groq>=2&&reads.nvidia>=2);
});

test('publisher pool prefers NVIDIA for plain and tool-bearing turns',async()=>{
 const env=await qualifiedPool({...environment(),SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool',SUTRA_PROVIDER_KEY_GROQ:'GROQ_TOOL_SECRET',SUTRA_PROVIDER_KEY_NVIDIA:'NVIDIA_TOOL_SECRET'},'GROQ_TOOL_SECRET');
 const schema={type:'object',properties:{},additionalProperties:false};
 const tool={type:'function',function:{name:'website_read_workspace',description:'Read exact local workspace state.',parameters:schema}};
 const selected=[];
 const terminal=text=>new Response('data: '+JSON.stringify({choices:[{index:0,delta:{content:text},finish_reason:null}]})+'\n\ndata: '+JSON.stringify({choices:[{index:0,delta:{},finish_reason:'stop'}],usage:{prompt_tokens:3,completion_tokens:2,total_tokens:5}})+'\n\ndata: [DONE]\n\n',{headers:{'Content-Type':'text/event-stream'}});
 const first=await handleInference(request({...payload(),model:'sutra/public-pool',tools:[tool],tool_choice:'auto'}),env,{fetchImpl:async(url,opts)=>{
  selected.push({url,body:JSON.parse(opts.body)});
  return terminal('grounded');
 }});
 assert.equal(first.status,200);assert.equal(first.headers.get('X-Sutra-Provider'),'nvidia');assert.match(await first.text(),/grounded/);
 assert.equal(selected[0].url,'https://integrate.api.nvidia.com/v1/chat/completions');assert.equal(selected[0].body.model,'nvidia/nemotron-3.5-lightning-30b-a3b');assert.equal(selected[0].body.tool_choice,'auto');assert.equal(selected[0].body.chat_template_kwargs.enable_thinking,false);

 selected.length=0;
 const call={id:'call-local-1',type:'function',function:{name:'website_read_workspace',arguments:'{}'}};
 const continued={...payload(),model:'sutra/public-pool',tools:[tool],tool_choice:'auto',messages:[
  {role:'user',content:'Review the approved comparison.'},
  {role:'assistant',content:null,tool_calls:[call]},
  {role:'tool',tool_call_id:'call-local-1',name:'website_read_workspace',content:'{"winner":"A","savings":400}'}
 ]};
 const second=await handleInference(request(continued),env,{fetchImpl:async(url,opts)=>{
  selected.push({url,body:JSON.parse(opts.body)});
  return terminal('Plan A saves 400.');
 }});
 assert.equal(second.status,200);assert.equal(second.headers.get('X-Sutra-Provider'),'nvidia');assert.match(await second.text(),/Plan A saves 400/);assert.equal(selected.length,1);assert.equal(selected[0].url,'https://integrate.api.nvidia.com/v1/chat/completions');

 selected.length=0;
 const plain=await handleInference(request({...payload(),model:'sutra/public-pool'}),env,{fetchImpl:async(url)=>{selected.push(url);return poolSse();}});
 assert.equal(plain.status,200);await plain.text();assert.equal(selected[0],'https://integrate.api.nvidia.com/v1/chat/completions');
});

test('publisher pool comparison route pin is physical and disables fallback',async()=>{
 const env=await qualifiedPool({...environment(),SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool',SUTRA_PROVIDER_KEY_GROQ:'GROQ_PIN_SECRET',SUTRA_PROVIDER_KEY_NVIDIA:'NVIDIA_PIN_SECRET'},'GROQ_PIN_SECRET');
 const urls=[];
 const pinned=await handleInference(request({...payload(),model:'sutra/public-pool'},{'X-Sutra-Publisher-Route':'nvidia'}),env,{fetchImpl:async url=>{urls.push(url);return poolSse();}});
 assert.equal(pinned.status,200);assert.equal(pinned.headers.get('X-Sutra-Provider'),'nvidia');await pinned.text();assert.deepEqual(urls,['https://integrate.api.nvidia.com/v1/chat/completions']);
 urls.length=0;
 const rejected=await handleInference(request({...payload(),model:'sutra/public-pool'},{'X-Sutra-Publisher-Route':'nvidia'}),env,{fetchImpl:async url=>{urls.push(url);return new Response('unavailable',{status:503});}});
 assert.equal(rejected.status,503);assert.deepEqual(urls,['https://integrate.api.nvidia.com/v1/chat/completions'],'a pinned comparison must never fail over to Groq');
 urls.length=0;
 const invalid=await handleInference(request({...payload(),model:'sutra/public-pool'},{'X-Sutra-Publisher-Route':'groq'}),env,{fetchImpl:async url=>{urls.push(url);return poolSse();}});
 assert.equal(invalid.status,409);assert.equal((await invalid.json()).error.code,'PUBLISHER_ROUTE_MISMATCH');assert.deepEqual(urls,[]);
});

test('worker status disables an admitted pool when shared provider health is corrupt',async()=>{
 const store=storage(),quotaEnv={SUTRA_MAX_DAILY_CALLS:'10',SUTRA_MAX_CLIENT_CALLS:'10',SUTRA_MAX_CONCURRENT:'4',SUTRA_MAX_DAILY_PROVIDER_ATTEMPTS:'10',SUTRA_MAX_CLIENT_PROVIDER_ATTEMPTS:'10',SUTRA_MAX_CONCURRENT_PROVIDER_ATTEMPTS:'1'},q=new InferenceQuota({storage:store},quotaEnv);
 await store.transaction(tx=>tx.put('provider-health:nvidia',{profile:'sutra-provider-health/v1',provider:'nvidia',successes:0,failures:0,cancelled:0,fallbackSelections:0,reportedTokenTotal:0,consecutiveFailures:0,cooldownUntil:0,updatedAt:0,lastOutcome:null,latencySamples:[-1],ttftSamples:[],idleGapSamples:[],tokenSamples:[],outcomes:{}}));
 const binding={idFromName:x=>x,get:()=>({fetch:(url,opts)=>q.fetch(new Request(url,opts))})};
 const secret=value=>({get:async()=>value});
 const env=await qualifiedPool({...environment(),...quotaEnv,SUTRA_QUOTA:binding,SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool',SUTRA_PROVIDER_KEY_GROQ:secret('GROQ_STATUS_BAD_HEALTH'),SUTRA_PROVIDER_KEY_NVIDIA:secret('NVIDIA_STATUS_BAD_HEALTH')},'GROQ_STATUS_BAD_HEALTH',{nvidiaCredential:'NVIDIA_STATUS_BAD_HEALTH'});
 const response=await worker.fetch(new Request('https://sutra.test/api/status'),env);assert.equal(response.status,200);const body=await response.json();
 assert.equal(body.inference,'disabled');assert.equal(body.inferenceReason,'provider-health-unavailable');assert.equal(body.publicIntegrated,undefined);assert.equal(body.providers,undefined);assert.equal(body.inferenceContractId,undefined);
 assert.equal(JSON.stringify(body).includes('GROQ_STATUS_BAD_HEALTH'),false);assert.equal(JSON.stringify(body).includes('NVIDIA_STATUS_BAD_HEALTH'),false);
});

test('worker status admits publisher pool backed by Secrets Store handles without exposing credentials',async()=>{
 const secret=value=>({get:async()=>value});
 const env=await qualifiedPool({...environment(),SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool',SUTRA_PROVIDER_KEY_GROQ:secret('GROQ_STATUS_SECRET'),SUTRA_PROVIDER_KEY_NVIDIA:secret('NVIDIA_STATUS_SECRET')},'GROQ_STATUS_SECRET',{nvidiaCredential:'NVIDIA_STATUS_SECRET'});
 const response=await worker.fetch(new Request('https://sutra.test/api/status'),env);
 assert.equal(response.status,200);const body=await response.json();
 assert.equal(body.inference,'configured');assert.equal(body.provider,'publisher_pool');assert.equal(body.backend,'hosted_pool');assert.equal(body.model,'sutra/public-pool');
 assert.deepEqual(body.providers.map(x=>x.provider),['nvidia','groq']);assert.equal(body.publicIntegrated.qualification,'operator-attested-free-pool');assert.equal(body.publicIntegrated.routingPolicy,'nvidia-first-bounded-free/v3');assert.deepEqual(body.publicIntegrated.comparisonRoute,{provider:'nvidia',model:'nvidia/nemotron-3.5-lightning-30b-a3b',requestHeader:'X-Sutra-Publisher-Route',requestValue:'nvidia',fallback:false});
 assert.equal(JSON.stringify(body).includes('GROQ_STATUS_SECRET'),false);assert.equal(JSON.stringify(body).includes('NVIDIA_STATUS_SECRET'),false);
});


test('Groq terminal finish plus usage may close cleanly without upstream DONE, but incomplete EOF still fails',async()=>{
 const pool=()=>qualifiedPool({...environment(),SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool',SUTRA_PROVIDER_KEY_GROQ:'GROQ_EOF_SECRET',SUTRA_PROVIDER_KEY_NVIDIA:'NVIDIA_EOF_SECRET'},'GROQ_EOF_SECRET');
 const groqEvent=usage=>'data: '+JSON.stringify({choices:[{index:0,delta:{content:'SUTRA_OK'},finish_reason:null}]})+'\n\n'+'data: '+JSON.stringify({choices:[{index:0,delta:{},finish_reason:'stop'}],...(usage?{x_groq:{usage}}:{})})+'\n\n';
 const calls=[];
 const complete=await handleInference(request({...payload(),model:'sutra/public-pool'}),await pool(),{fetchImpl:async(url)=>{
  calls.push(url);if(url.includes('nvidia.com'))return new Response(null,{status:429});return new Response(groqEvent({prompt_tokens:3,completion_tokens:2,total_tokens:5}),{headers:{'Content-Type':'text/event-stream'}});
 }});
 const text=await complete.text();assert.equal(complete.status,200);assert.equal(complete.headers.get('X-Sutra-Provider'),'groq');assert.match(text,/SUTRA_OK/);assert.match(text,/data: \[DONE\]/);assert.doesNotMatch(text,/INCOMPLETE_STREAM/);
 assert.deepEqual(calls,['https://integrate.api.nvidia.com/v1/chat/completions','https://api.groq.com/openai/v1/chat/completions']);
 const incomplete=await handleInference(request({...payload(),model:'sutra/public-pool'}),await pool(),{fetchImpl:async url=>url.includes('nvidia.com')?new Response(null,{status:429}):new Response(groqEvent(null),{headers:{'Content-Type':'text/event-stream'}})});
 const incompleteText=await incomplete.text();assert.match(incompleteText,/INCOMPLETE_STREAM/);assert.doesNotMatch(incompleteText,/data: \[DONE\]/);
});

test('clean EOF exception never widens non-Groq hosted completion semantics',async()=>{
 const env=environment(),terminal='data: '+JSON.stringify({choices:[{index:0,delta:{content:'partial'},finish_reason:'stop'}],usage:{prompt_tokens:1,completion_tokens:1,total_tokens:2}})+'\n\n';
 const response=await handleInference(request(),env,{fetchImpl:async()=>new Response(terminal,{headers:{'Content-Type':'text/event-stream'}})});
 const text=await response.text();assert.match(text,/INCOMPLETE_STREAM/);assert.doesNotMatch(text,/data: \[DONE\]/);
});


test('Groq duplicate terminal usage is suppressed only when identical and usage-only',()=>{
 const usage={prompt_tokens:81,completion_tokens:87,total_tokens:168};
 const first=groqUsageChunk({choices:[{index:0,delta:{},finish_reason:'stop'}],x_groq:{usage:{...usage,queue_time:0.1}},usage:{...usage,total_time:0.2}});
 assert.deepEqual(first.usage,usage);
 const duplicate=groqUsageChunk({choices:[],usage:{...usage,total_time:0.2},service_tier:'on_demand'},first.usage);
 assert.equal(duplicate.usage,undefined);assert.deepEqual(duplicate.choices,[]);
 assert.throws(()=>groqUsageChunk({choices:[],usage:{...usage,total_tokens:169}},first.usage),/USAGE_INCONSISTENT/);
 assert.throws(()=>groqUsageChunk({choices:[{index:0,delta:{content:'late'},finish_reason:null}],usage},first.usage),/USAGE_INCONSISTENT/);
});

test('live Groq shape with finish usage, duplicate usage-only chunk and DONE completes exactly once',async()=>{
 const env=await qualifiedPool({...environment(),SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool',SUTRA_PROVIDER_KEY_GROQ:'GROQ_DUP_SECRET',SUTRA_PROVIDER_KEY_NVIDIA:'NVIDIA_DUP_SECRET'},'GROQ_DUP_SECRET');
 const usage={prompt_tokens:81,completion_tokens:87,total_tokens:168};
 const events=[
  {choices:[{index:0,delta:{content:'SUTRA_OK'},finish_reason:null}]},
  {choices:[{index:0,delta:{},finish_reason:'stop'}],x_groq:{usage:{...usage,queue_time:0.1}},usage:{...usage,total_time:0.2}},
  {choices:[],usage:{...usage,total_time:0.2},service_tier:'on_demand'}
 ];
 const raw=events.map(x=>'data: '+JSON.stringify(x)+'\n\n').join('')+'data: [DONE]\n\n';
 const response=await handleInference(request({...payload(),model:'sutra/public-pool'}),env,{fetchImpl:async url=>url.includes('nvidia.com')?new Response(null,{status:429}):new Response(raw,{headers:{'Content-Type':'text/event-stream'}})});
 const text=await response.text();
 assert.equal(response.status,200);assert.equal(response.headers.get('X-Sutra-Provider'),'groq');
 assert.match(text,/SUTRA_OK/);assert.match(text,/data: \[DONE\]/);assert.doesNotMatch(text,/INCOMPLETE_STREAM/);
 assert.equal((text.match(/data: \[DONE\]/g)||[]).length,1);
});

test('conflicting Groq duplicate usage still terminates incomplete and never emits DONE',async()=>{
 const env=await qualifiedPool({...environment(),SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool',SUTRA_PROVIDER_KEY_GROQ:'GROQ_DUP_SECRET',SUTRA_PROVIDER_KEY_NVIDIA:'NVIDIA_DUP_SECRET'},'GROQ_DUP_SECRET');
 const usage={prompt_tokens:10,completion_tokens:2,total_tokens:12};
 const raw='data: '+JSON.stringify({choices:[{index:0,delta:{content:'x'},finish_reason:'stop'}],x_groq:{usage}})+'\n\n'
  +'data: '+JSON.stringify({choices:[],usage:{prompt_tokens:10,completion_tokens:3,total_tokens:13}})+'\n\ndata: [DONE]\n\n';
 const response=await handleInference(request({...payload(),model:'sutra/public-pool'}),env,{fetchImpl:async url=>url.includes('nvidia.com')?new Response(null,{status:429}):new Response(raw,{headers:{'Content-Type':'text/event-stream'}})});
 const text=await response.text();assert.match(text,/INCOMPLETE_STREAM/);assert.doesNotMatch(text,/data: \[DONE\]/);
});


test('publisher output budgets are bounded and comparisons use identical caps',async()=>{
 const {publisherOutputBudget}=await import('../inference.js');
 const plain={tools:[],messages:[{role:'user'}]};
 const tool={tools:[{}],messages:[]};
 assert.equal(publisherOutputBudget(plain,1024),512);
 assert.equal(publisherOutputBudget(tool,1024),768);
 assert.equal(publisherOutputBudget(plain,1024,true),768);
 assert.equal(publisherOutputBudget(tool,1024,true),768);
 assert.equal(publisherOutputBudget(plain,128),128);
 assert.throws(()=>publisherOutputBudget(plain,2048),/OUTPUT_BUDGET/);
});

 test('pool without current per-route free proof fails before provider contact; unproved fallback is never contacted',async()=>{
 const base={...environment(),SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool',SUTRA_PROVIDER_KEY_GROQ:'GROQ_NO_PROOF',SUTRA_PROVIDER_KEY_NVIDIA:'NVIDIA_PROOF'};const urls=[];
 const fetchImpl=async url=>{urls.push(url);return new Response(null,{status:429});};
 const missing=await handleInference(request({...payload(),model:'sutra/public-pool'}),base,{fetchImpl});assert.equal(missing.status,503);assert.deepEqual(urls,[]);
 const status=await worker.fetch(new Request('https://sutra.test/api/status'),base);assert.equal((await status.json()).inference,'disabled');
 const nvidiaOnlyBase={...base};delete nvidiaOnlyBase.SUTRA_PROVIDER_KEY_GROQ;
 const one=await qualifiedPool(nvidiaOnlyBase,null,{groq:false});
 const limited=await handleInference(request({...payload(),model:'sutra/public-pool'}),one,{fetchImpl});assert.equal(limited.status,429);assert.deepEqual(urls,['https://integrate.api.nvidia.com/v1/chat/completions']);
 const admitted=await worker.fetch(new Request('https://sutra.test/api/status'),one);const admittedBody=await admitted.json();assert.deepEqual(admittedBody.providers.map(x=>x.provider),['nvidia']);assert.equal(admittedBody.publicIntegrated.comparisonRoute.provider,'nvidia');
 urls.length=0;const groqOnly=await qualifiedPool(base,'GROQ_NO_PROOF',{nvidia:false});
 const refused=await handleInference(request({...payload(),model:'sutra/public-pool'}),groqOnly,{fetchImpl});assert.equal(refused.status,503);assert.deepEqual(urls,[],'Groq-only topology must fail closed before provider contact');
 const refusedStatus=await worker.fetch(new Request('https://sutra.test/api/status'),groqOnly);assert.equal((await refusedStatus.json()).inference,'disabled');
 });


test('provider attempt accounting charges every physical fallback contact',async()=>{
 const store=storage(),cfg={SUTRA_MAX_DAILY_CALLS:'10',SUTRA_MAX_CLIENT_CALLS:'4',SUTRA_MAX_CONCURRENT:'2',SUTRA_MAX_DAILY_PROVIDER_ATTEMPTS:'3',SUTRA_MAX_CLIENT_PROVIDER_ATTEMPTS:'2'};
 const q=new InferenceQuota({storage:store},cfg),now=Date.now(),body=key=>new Request('https://quota.internal/provider-attempt',{method:'POST',body:JSON.stringify({clientKey:key.repeat(64),provider:'nvidia',...admissionWindow(now)})});
 assert.equal((await q.fetch(body('a'))).status,200);assert.equal((await q.fetch(body('a'))).status,200);assert.equal((await q.fetch(body('a'))).status,429);
 const third=await q.fetch(new Request('https://quota.internal/provider-attempt',{method:'POST',body:JSON.stringify({clientKey:'b'.repeat(64),provider:'groq',...admissionWindow(now)})}));assert.equal(third.status,200);
 assert.equal((await q.fetch(new Request('https://quota.internal/provider-attempt',{method:'POST',body:JSON.stringify({clientKey:'c'.repeat(64),provider:'groq',...admissionWindow(now)})}))).status,429);
 const state=store.inspect('provider-attempts');assert.equal(state.total,3);assert.deepEqual(state.providers,{nvidia:2,groq:1});assert.equal(Object.keys(state.active).length,3);
});

test('provider health Durable Object records latency and bounded circuit state',async()=>{
 const store=storage();let now=10_000;const q=new InferenceQuota({storage:store},{},{clock:()=>now});
 const report=outcome=>q.fetch(new Request('https://quota.internal/provider-health-report',{method:'POST',body:JSON.stringify({provider:'nvidia',outcome,latencyMs:500,ttftMs:100,idleGapMs:50,retryAfterMs:null})}));
 assert.equal((await report('UNAVAILABLE')).status,200);now++;const second=await report('TRANSPORT');assert.equal(second.status,200);const record=(await second.json()).record;assert.equal(record.circuit,'open');assert.equal(record.ttftMedianMs,100);
 const read=await q.fetch(new Request('https://quota.internal/provider-health-read',{method:'POST',body:JSON.stringify({providers:['nvidia','groq']})}));const rows=(await read.json()).providers;assert.equal(rows.length,2);assert.equal(rows[0].provider,'nvidia');assert.equal(rows[1].circuit,'closed');
});

test('health-routed Groq selection is still recorded as a fallback when NVIDIA is circuit-open',async()=>{
 const store=storage(),quotaEnv={SUTRA_MAX_DAILY_CALLS:'10',SUTRA_MAX_CLIENT_CALLS:'10',SUTRA_MAX_CONCURRENT:'2',SUTRA_MAX_DAILY_PROVIDER_ATTEMPTS:'20',SUTRA_MAX_CLIENT_PROVIDER_ATTEMPTS:'20',SUTRA_MAX_CONCURRENT_PROVIDER_ATTEMPTS:'2'},q=new InferenceQuota({storage:store},quotaEnv),binding={idFromName:x=>x,get:()=>({fetch:(url,opts)=>q.fetch(new Request(url,opts))})};
 const report=outcome=>q.fetch(new Request('https://quota.internal/provider-health-report',{method:'POST',body:JSON.stringify({provider:'nvidia',outcome})}));await report('UNAVAILABLE');await report('TRANSPORT');
 const env=await qualifiedPool({...environment(),...quotaEnv,SUTRA_QUOTA:binding,SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool',SUTRA_PROVIDER_KEY_GROQ:'GROQ_HEALTH_FALLBACK',SUTRA_PROVIDER_KEY_NVIDIA:'NVIDIA_HEALTH_FALLBACK'},'GROQ_HEALTH_FALLBACK');
 const urls=[];const response=await handleInference(request({...payload(),model:'sutra/public-pool'}),env,{fetchImpl:async url=>{urls.push(url);return poolSse();}});assert.equal(response.status,200);assert.equal(response.headers.get('X-Sutra-Provider'),'groq');await response.text();
 assert.deepEqual(urls,['https://api.groq.com/openai/v1/chat/completions']);const health=store.inspect('provider-health:groq');assert.equal(health.successes,1);assert.equal(health.fallbackSelections,1);
});

test('max-token and content-filter finishes have distinct terminal error codes',()=>{
 for(const [finish,code] of [['length','MAX_TOKENS'],['content_filter','CONTENT_FILTER']]){
  const a=makeAccumulator();a.accept({choices:[{index:0,delta:{content:'x'},finish_reason:finish}]});assert.throws(()=>a.finish(),e=>e.code===code);
 }
});


test('provider attempt concurrency is per physical provider and release frees the slot',async()=>{
 const store=storage(),cfg={SUTRA_MAX_DAILY_CALLS:'10',SUTRA_MAX_CLIENT_CALLS:'10',SUTRA_MAX_CONCURRENT:'4',SUTRA_MAX_DAILY_PROVIDER_ATTEMPTS:'10',SUTRA_MAX_CLIENT_PROVIDER_ATTEMPTS:'10',SUTRA_MAX_CONCURRENT_PROVIDER_ATTEMPTS:'1'},q=new InferenceQuota({storage:store},cfg),now=Date.now(),key='d'.repeat(64);
 const reserve=provider=>q.fetch(new Request('https://quota.internal/provider-attempt',{method:'POST',body:JSON.stringify({clientKey:key,provider,...admissionWindow(now)})}));
 const n=await reserve('nvidia');assert.equal(n.status,200);const lease=(await n.json()).lease;assert.equal((await reserve('nvidia')).status,429);assert.equal((await reserve('groq')).status,200);
 const released=await q.fetch(new Request('https://quota.internal/provider-attempt-release',{method:'POST',body:JSON.stringify({lease})}));assert.equal(released.status,200);assert.equal((await reserve('nvidia')).status,200);
});

test('overlapping physical provider dispatches enforce the provider concurrency ceiling end to end',async()=>{
 const store=storage(),quotaEnv={SUTRA_MAX_DAILY_CALLS:'20',SUTRA_MAX_CLIENT_CALLS:'20',SUTRA_MAX_CONCURRENT:'6',SUTRA_MAX_DAILY_PROVIDER_ATTEMPTS:'20',SUTRA_MAX_CLIENT_PROVIDER_ATTEMPTS:'20',SUTRA_MAX_CONCURRENT_PROVIDER_ATTEMPTS:'2'},q=new InferenceQuota({storage:store},quotaEnv);
 const binding={idFromName:x=>x,get:()=>({fetch:(url,opts)=>q.fetch(new Request(url,opts))})};
 const env=await qualifiedPool({...environment(),...quotaEnv,SUTRA_QUOTA:binding,SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool',SUTRA_PROVIDER_KEY_GROQ:'GROQ_OVERLAP',SUTRA_PROVIDER_KEY_NVIDIA:'NVIDIA_OVERLAP'},'GROQ_OVERLAP');
 let contacts=0;const fetchImpl=async()=>{contacts++;return new Response(new ReadableStream({start(){}}),{headers:{'Content-Type':'text/event-stream'}});};
 const first=await handleInference(request({...payload(),model:'sutra/public-pool'}),env,{fetchImpl});
 const second=await handleInference(request({...payload(),model:'sutra/public-pool'}),env,{fetchImpl});
 assert.deepEqual([first.status,second.status],[200,200]);assert.equal(contacts,2);assert.equal(Object.keys(store.inspect('provider-attempts').active).length,2);
 const blocked=await handleInference(request({...payload(),model:'sutra/public-pool'}),env,{fetchImpl});assert.equal(blocked.status,429);assert.equal((await blocked.json()).error.code,'QUOTA');assert.equal(contacts,2,'provider-attempt concurrency denial must happen before a third physical contact');
 await first.body.cancel();assert.equal(Object.keys(store.inspect('provider-attempts').active).length,1);
 const admitted=await handleInference(request({...payload(),model:'sutra/public-pool'}),env,{fetchImpl});assert.equal(admitted.status,200);assert.equal(contacts,3,'releasing one physical attempt must restore exactly one provider slot');
 await second.body.cancel();await admitted.body.cancel();
 assert.equal(Object.keys(store.inspect('provider-attempts').active).length,0);assert.equal(Object.keys(store.inspect('quota').active).length,0);assert.equal(store.inspect('provider-attempts').total,3);
});

test('logical and provider-attempt leases both outlive the maximum stream deadline and expire boundedly',async()=>{
 const started=Date.parse('2026-12-14T03:00:00Z');let now=started,store=storage(),cfg={SUTRA_MAX_DAILY_CALLS:'10',SUTRA_MAX_CLIENT_CALLS:'10',SUTRA_MAX_CONCURRENT:'1',SUTRA_MAX_DAILY_PROVIDER_ATTEMPTS:'10',SUTRA_MAX_CLIENT_PROVIDER_ATTEMPTS:'10',SUTRA_MAX_CONCURRENT_PROVIDER_ATTEMPTS:'1'},q=new InferenceQuota({storage:store},cfg,{clock:()=>now}),key='e'.repeat(64);
 const reserveLogical=()=>q.fetch(quotaRequest('e',100,64,now));
 const reserveProvider=()=>q.fetch(new Request('https://quota.internal/provider-attempt',{method:'POST',body:JSON.stringify({clientKey:key,provider:'nvidia',...admissionWindow(now)})}));
 assert.equal((await reserveLogical()).status,200);assert.equal((await reserveProvider()).status,200);
 assert.ok(LEASE_MS>MAX_STREAM_TOTAL_TIMEOUT_MS);assert.ok(PROVIDER_ATTEMPT_LEASE_MS>MAX_STREAM_TOTAL_TIMEOUT_MS);
 now=started+MAX_STREAM_TOTAL_TIMEOUT_MS+1;
 assert.equal((await reserveLogical()).status,429,'logical concurrency must remain closed while a maximum-duration request can still be alive');
 assert.equal((await reserveProvider()).status,429,'provider concurrency must remain closed while a maximum-duration upstream can still be alive');
 now=started+Math.max(LEASE_MS,PROVIDER_ATTEMPT_LEASE_MS)+1;
 assert.equal((await reserveLogical()).status,200,'bounded logical lease expiry restores capacity');
 assert.equal((await reserveProvider()).status,200,'bounded provider-attempt expiry restores capacity');
 assert.equal(store.inspect('quota').total,2);assert.equal(Object.keys(store.inspect('quota').active).length,1);
 const state=store.inspect('provider-attempts');assert.equal(state.total,2);assert.equal(Object.keys(state.active).length,1);
});

test('real pool fallback charges both physical attempts and releases both provider and logical leases',async()=>{
 const store=storage(),quotaEnv={SUTRA_MAX_DAILY_CALLS:'10',SUTRA_MAX_CLIENT_CALLS:'10',SUTRA_MAX_CONCURRENT:'4',SUTRA_MAX_DAILY_PROVIDER_ATTEMPTS:'10',SUTRA_MAX_CLIENT_PROVIDER_ATTEMPTS:'10',SUTRA_MAX_CONCURRENT_PROVIDER_ATTEMPTS:'1'},q=new InferenceQuota({storage:store},quotaEnv);
 const binding={idFromName:x=>x,get:()=>({fetch:(url,opts)=>q.fetch(new Request(url,opts))})};
 const env=await qualifiedPool({...environment(),...quotaEnv,SUTRA_QUOTA:binding,SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool',SUTRA_PROVIDER_KEY_GROQ:'GROQ_FALLBACK_ACCOUNTING',SUTRA_PROVIDER_KEY_NVIDIA:'NVIDIA_FALLBACK_ACCOUNTING'},'GROQ_FALLBACK_ACCOUNTING');
 const response=await handleInference(request({...payload(),model:'sutra/public-pool'}),env,{fetchImpl:async url=>url.includes('nvidia.com')?new Response(null,{status:429}):poolSse()});
 assert.equal(response.status,200);assert.equal(response.headers.get('X-Sutra-Provider'),'groq');assert.match(await response.text(),/\[DONE\]/);
 const attempts=store.inspect('provider-attempts');assert.equal(attempts.total,2);assert.deepEqual(attempts.providers,{nvidia:1,groq:1});assert.equal(Object.keys(attempts.active).length,0);
 assert.equal(Object.keys(store.inspect('quota').active).length,0);
});

test('consumer cancellation releases the active provider-attempt lease without poisoning provider health',async()=>{
 const store=storage(),quotaEnv={SUTRA_MAX_DAILY_CALLS:'10',SUTRA_MAX_CLIENT_CALLS:'10',SUTRA_MAX_CONCURRENT:'4',SUTRA_MAX_DAILY_PROVIDER_ATTEMPTS:'10',SUTRA_MAX_CLIENT_PROVIDER_ATTEMPTS:'10',SUTRA_MAX_CONCURRENT_PROVIDER_ATTEMPTS:'1'},q=new InferenceQuota({storage:store},quotaEnv);
 const binding={idFromName:x=>x,get:()=>({fetch:(url,opts)=>q.fetch(new Request(url,opts))})};
 const env=await qualifiedPool({...environment(),...quotaEnv,SUTRA_QUOTA:binding,SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool',SUTRA_PROVIDER_KEY_GROQ:'GROQ_CANCEL_ACCOUNTING',SUTRA_PROVIDER_KEY_NVIDIA:'NVIDIA_CANCEL_ACCOUNTING'},'GROQ_CANCEL_ACCOUNTING');
 const response=await handleInference(request({...payload(),model:'sutra/public-pool'}),env,{fetchImpl:async()=>new Response(new ReadableStream({start(){}}),{headers:{'Content-Type':'text/event-stream'}})});
 assert.equal(response.status,200);assert.equal(Object.keys(store.inspect('provider-attempts').active).length,1);
 await response.body.cancel();
 assert.equal(Object.keys(store.inspect('provider-attempts').active).length,0);assert.equal(Object.keys(store.inspect('quota').active).length,0);
 const health=store.inspect('provider-health:nvidia');assert.equal(health.lastOutcome,'CANCELLED');assert.equal(health.cancelled,1);assert.equal(health.failures,0);assert.equal(health.consecutiveFailures,0);assert.equal(health.latencySamples.length,0);
});

test('TTFT deadline is externally classified and recorded in provider health',async()=>{
 const store=storage(),quotaEnv={SUTRA_MAX_DAILY_CALLS:'10',SUTRA_MAX_CLIENT_CALLS:'10',SUTRA_MAX_CONCURRENT:'4',SUTRA_MAX_DAILY_PROVIDER_ATTEMPTS:'10',SUTRA_MAX_CLIENT_PROVIDER_ATTEMPTS:'10',SUTRA_MAX_CONCURRENT_PROVIDER_ATTEMPTS:'1'},q=new InferenceQuota({storage:store},quotaEnv),binding={idFromName:x=>x,get:()=>({fetch:(url,opts)=>q.fetch(new Request(url,opts))})};
 const env=await qualifiedPool({...environment(),...quotaEnv,SUTRA_QUOTA:binding,SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool',SUTRA_PROVIDER_KEY_GROQ:'GROQ_TTFT',SUTRA_PROVIDER_KEY_NVIDIA:'NVIDIA_TTFT',SUTRA_TOTAL_TIMEOUT_MS:'5000',SUTRA_TTFT_TIMEOUT_MS:'1000',SUTRA_INTER_TOKEN_TIMEOUT_MS:'4000'},'GROQ_TTFT');
 const response=await handleInference(request({...payload(),model:'sutra/public-pool'}),env,{fetchImpl:async()=>new Response(new ReadableStream({start(){}}),{headers:{'Content-Type':'text/event-stream'}})});
 assert.equal(response.status,200);const text=await response.text();assert.match(text,/"code":"TTFT_TIMEOUT"/);assert.doesNotMatch(text,/\[DONE\]/);
 const health=store.inspect('provider-health:nvidia');assert.equal(health.lastOutcome,'TTFT_TIMEOUT');assert.equal(health.outcomes.TTFT_TIMEOUT,1);assert.equal(health.failures,1);assert.equal(Object.keys(store.inspect('provider-attempts').active).length,0);
});

test('idle deadline is externally classified after first frame and recorded in provider health',async()=>{
 const store=storage(),quotaEnv={SUTRA_MAX_DAILY_CALLS:'10',SUTRA_MAX_CLIENT_CALLS:'10',SUTRA_MAX_CONCURRENT:'4',SUTRA_MAX_DAILY_PROVIDER_ATTEMPTS:'10',SUTRA_MAX_CLIENT_PROVIDER_ATTEMPTS:'10',SUTRA_MAX_CONCURRENT_PROVIDER_ATTEMPTS:'1'},q=new InferenceQuota({storage:store},quotaEnv),binding={idFromName:x=>x,get:()=>({fetch:(url,opts)=>q.fetch(new Request(url,opts))})};
 const env=await qualifiedPool({...environment(),...quotaEnv,SUTRA_QUOTA:binding,SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool',SUTRA_PROVIDER_KEY_GROQ:'GROQ_IDLE',SUTRA_PROVIDER_KEY_NVIDIA:'NVIDIA_IDLE',SUTRA_TOTAL_TIMEOUT_MS:'5000',SUTRA_TTFT_TIMEOUT_MS:'4000',SUTRA_INTER_TOKEN_TIMEOUT_MS:'1000'},'GROQ_IDLE');
 const first='data: '+JSON.stringify({choices:[{index:0,delta:{content:'partial'},finish_reason:null}]})+'\n\n',encoder=new TextEncoder();
 const response=await handleInference(request({...payload(),model:'sutra/public-pool'}),env,{fetchImpl:async()=>new Response(new ReadableStream({start(out){out.enqueue(encoder.encode(first));}}),{headers:{'Content-Type':'text/event-stream'}})});
 assert.equal(response.status,200);const text=await response.text();assert.match(text,/partial/);assert.match(text,/"code":"IDLE_TIMEOUT"/);assert.doesNotMatch(text,/\[DONE\]/);
 const health=store.inspect('provider-health:nvidia');assert.equal(health.lastOutcome,'IDLE_TIMEOUT');assert.equal(health.outcomes.IDLE_TIMEOUT,1);assert.equal(health.failures,1);assert.equal(Object.keys(store.inspect('provider-attempts').active).length,0);
});

test('total deadline during provider dispatch is classified once, releases leases and never falls back',async()=>{
 const store=storage(),quotaEnv={SUTRA_MAX_DAILY_CALLS:'10',SUTRA_MAX_CLIENT_CALLS:'10',SUTRA_MAX_CONCURRENT:'4',SUTRA_MAX_DAILY_PROVIDER_ATTEMPTS:'10',SUTRA_MAX_CLIENT_PROVIDER_ATTEMPTS:'10',SUTRA_MAX_CONCURRENT_PROVIDER_ATTEMPTS:'1'},q=new InferenceQuota({storage:store},quotaEnv),binding={idFromName:x=>x,get:()=>({fetch:(url,opts)=>q.fetch(new Request(url,opts))})};
 const env=await qualifiedPool({...environment(),...quotaEnv,SUTRA_QUOTA:binding,SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool',SUTRA_PROVIDER_KEY_GROQ:'GROQ_TOTAL',SUTRA_PROVIDER_KEY_NVIDIA:'NVIDIA_TOTAL',SUTRA_TOTAL_TIMEOUT_MS:'5000',SUTRA_TTFT_TIMEOUT_MS:'4000',SUTRA_INTER_TOKEN_TIMEOUT_MS:'4000'},'GROQ_TOTAL');
 let contacts=0;const response=await handleInference(request({...payload(),model:'sutra/public-pool'}),env,{fetchImpl:async()=>{contacts++;return new Promise(()=>{});}});
 assert.equal(response.status,504);assert.equal((await response.json()).error.code,'UPSTREAM_TOTAL_TIMEOUT');assert.equal(contacts,1,'total timeout must not trigger fallback');
 const health=store.inspect('provider-health:nvidia');assert.equal(health.lastOutcome,'TOTAL_TIMEOUT');assert.equal(health.outcomes.TOTAL_TIMEOUT,1);assert.equal(health.failures,1);
 assert.equal(store.inspect('provider-attempts').total,1);assert.equal(Object.keys(store.inspect('provider-attempts').active).length,0);assert.equal(Object.keys(store.inspect('quota').active).length,0);
});

test('caller cancellation after physical dispatch is classified as cancellation and never falls back',async()=>{
 const store=storage(),quotaEnv={SUTRA_MAX_DAILY_CALLS:'10',SUTRA_MAX_CLIENT_CALLS:'10',SUTRA_MAX_CONCURRENT:'4',SUTRA_MAX_DAILY_PROVIDER_ATTEMPTS:'10',SUTRA_MAX_CLIENT_PROVIDER_ATTEMPTS:'10',SUTRA_MAX_CONCURRENT_PROVIDER_ATTEMPTS:'1'},q=new InferenceQuota({storage:store},quotaEnv),binding={idFromName:x=>x,get:()=>({fetch:(url,opts)=>q.fetch(new Request(url,opts))})};
 const env=await qualifiedPool({...environment(),...quotaEnv,SUTRA_QUOTA:binding,SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool',SUTRA_PROVIDER_KEY_GROQ:'GROQ_DISPATCH_CANCEL',SUTRA_PROVIDER_KEY_NVIDIA:'NVIDIA_DISPATCH_CANCEL'},'GROQ_DISPATCH_CANCEL');
 const controller=new AbortController();let notify,contacts=0;const dispatched=new Promise(resolve=>{notify=resolve;});
 const req=new Request(request({...payload(),model:'sutra/public-pool'}),{signal:controller.signal});
 const pending=handleInference(req,env,{fetchImpl:async()=>{contacts++;notify();return new Promise(()=>{});}});
 await dispatched;controller.abort();const response=await pending;
 assert.equal(response.status,499);assert.equal((await response.json()).error.code,'CANCELLED');assert.equal(contacts,1,'caller cancellation must not trigger fallback');
 const health=store.inspect('provider-health:nvidia');assert.equal(health.lastOutcome,'CANCELLED');assert.equal(health.cancelled,1);assert.equal(health.failures,0);assert.equal(health.latencySamples.length,0);
 assert.equal(Object.keys(store.inspect('provider-attempts').active).length,0);assert.equal(Object.keys(store.inspect('quota').active).length,0);
});

test('invalid stream timeout configuration disables inference rather than silently widening deadlines',()=>{
 assert.equal(inferenceStatus({...environment(),SUTRA_TTFT_TIMEOUT_MS:'60000'}),false);
 assert.equal(inferenceStatus({...environment(),SUTRA_INTER_TOKEN_TIMEOUT_MS:'0'}),false);
 assert.equal(inferenceStatus({...environment(),SUTRA_TOTAL_TIMEOUT_MS:'999999'}),false);
});

test('status distinguishes an expired or mismatched approval without disclosing credentials',async()=>{
 const base={...environment(),SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool',SUTRA_PROVIDER_KEY_NVIDIA:'original-test-credential'};
 const approved=await qualifiedPool(base,null,{groq:false});
 const stale=JSON.parse(approved.SUTRA_POOL_FREE_ADMISSION);
 stale.nvidia.expiresAt=Date.now()-1;
 for(const [env,reason] of [[base,'approval-required'],[{...approved,SUTRA_PROVIDER_KEY_NVIDIA:{get:async()=>'rotated-test-credential'}},'approval-mismatch'],[{...approved,SUTRA_POOL_FREE_ADMISSION:JSON.stringify(stale)},'approval-expired']]){
  const status=await worker.fetch(new Request('https://sutra.test/api/status'),env);
  const body=await status.json();
  assert.equal(body.inference,'disabled');
  assert.equal(body.inferenceReason,reason);
  assert.doesNotMatch(JSON.stringify(body),/test-credential|credentialBinding|evidenceDigest/);
 }
});

test('a failed Groq binding leaves NVIDIA available, but never permits unapproved fallback',async()=>{
 let reads=0;
 const env=await qualifiedPool({...environment(),SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool',SUTRA_PROVIDER_KEY_NVIDIA:'PRIMARY_TEST',SUTRA_PROVIDER_KEY_GROQ:{get:async()=>{reads++;throw Error('private');}}},'FALLBACK_TEST');
 const status=await (await worker.fetch(new Request('https://sutra.test/api/status'),env)).json();
 assert.equal(status.inference,'configured');
 assert.deepEqual(status.providers.map(p=>p.provider),['nvidia']);
 assert.equal(reads,1);
 const makeRequest=()=>request({...payload(),model:'sutra/public-pool'},{'X-Sutra-Inference-Contract':status.inferenceContractId,'X-Sutra-Public-Free':'v1'});
 const calls=[];
 for(const code of [200,429]){
  const reply=await handleInference(makeRequest(),env,{fetchImpl:async url=>{calls.push(url);return code===200?poolSse():new Response(null,{status:429});}});
  assert.equal(reply.status,code);
  await reply.text();
 }
 assert.equal(reads,3);
 assert.deepEqual(calls,Array(2).fill('https://integrate.api.nvidia.com/v1/chat/completions'));
 const recovered={...env,SUTRA_PROVIDER_KEY_GROQ:'FALLBACK_TEST'};
 assert.notEqual(await inferenceContractId(recovered),status.inferenceContractId);
 assert.equal((await handleInference(makeRequest(),recovered,{fetchImpl:async()=>assert.fail('changed contract')})).status,409);
 const broken={...recovered,SUTRA_PROVIDER_KEY_NVIDIA:{get:async()=>{throw Error('private');}}};
 assert.equal((await (await worker.fetch(new Request('https://sutra.test/api/status'),broken)).json()).inference,'disabled');
});

async function durableRetryFixture({limits={},at=Date.now()}={}){
 const store=storage(),quotaEnv={SUTRA_MAX_DAILY_CALLS:'10',SUTRA_MAX_CLIENT_CALLS:'8',SUTRA_MAX_CONCURRENT:'2',SUTRA_MAX_DAILY_PROVIDER_ATTEMPTS:'10',SUTRA_MAX_CLIENT_PROVIDER_ATTEMPTS:'8',...limits};
 let clock=at;
 const q=new InferenceQuota({storage:store},quotaEnv,{clock:()=>clock});
 const binding={idFromName:x=>x,get:()=>({fetch:(url,opts)=>q.fetch(new Request(url,opts))})};
 const env=await qualifiedPool({...environment(),...quotaEnv,SUTRA_QUOTA:binding,SUTRA_INFERENCE_BACKEND:'hosted_pool',SUTRA_MODELS:'sutra/public-pool',SUTRA_PROVIDER_KEY_GROQ:'GROQ_DURABLE_RETRY',SUTRA_PROVIDER_KEY_NVIDIA:'NVIDIA_DURABLE_RETRY'},'GROQ_DURABLE_RETRY');
 const call=(fetchImpl,observations=[])=>{ clock=Date.now();return handleInference(request({...payload(),model:'sutra/public-pool'}),env,{fetchImpl,trustedReview:{clientKeys:{[new Date().toISOString().slice(0,10)]:'a'.repeat(64)},outputCeiling:320,onDiagnostic:v=>observations.push(v)}});};
 return {store,q,call,env};
}
test('durable critic can fall back to verified Groq with exact compact cap after NVIDIA 429',async()=>{
 const f=await durableRetryFixture(),notes=[];
 const r=await f.call(async(url,opts)=>{
  const body=JSON.parse(opts.body);
  assert.equal(body.max_tokens??body.max_completion_tokens,320);
  return url.includes('nvidia.com')?new Response('PRIVATE_UPSTREAM',{status:429,headers:{'Retry-After':'7200'}}):poolSse();
 },notes);
 assert.equal(r.status,200);assert.equal(r.headers.get('X-Sutra-Provider'),'groq');
 assert.match(await r.text(),/\[DONE\]/);
 assert.deepEqual(notes.filter(x=>x.kind==='provider-attempt').map(x=>[x.provider,x.fallback]),[['nvidia',false],['groq',true]]);
 assert.ok(notes.some(x=>x.kind==='provider-result'&&x.provider==='nvidia'&&x.outcome==='QUOTA'));
 assert.ok(f.store.inspect('provider-health:nvidia').cooldownUntil>Date.now()+7100000);
});
test('both throttled routes honor their own clocks; an already-cooling pool does not spend another logical call',async()=>{
 const f=await durableRetryFixture(),calls=[],notes=[];
 const r=await f.call(async url=>{calls.push(url);return new Response('PRIVATE_UPSTREAM',{status:429,headers:{'Retry-After':url.includes('nvidia.com')?'7200':'1800','X-Sutra-Provider-Error':'QUOTA'}});},notes);
 assert.equal(r.status,429);assert.ok(Number(r.headers.get('Retry-After'))>=1798&&Number(r.headers.get('Retry-After'))<=1801);
 assert.doesNotMatch(await r.text(),/PRIVATE_UPSTREAM/);assert.equal(calls.length,2);assert.equal(f.store.inspect('quota').total,1);
 const nextNotes=[];
 const second=await f.call(async()=>{throw Error('Must not contact cooling routes');},nextNotes);
 assert.equal(second.status,503);assert.ok(Number(second.headers.get('Retry-After'))>=1790);
 assert.equal(f.store.inspect('quota').total,1);assert.equal(nextNotes[0].kind,'pool-cooldown');
 assert.deepEqual(nextNotes[0].providers,['nvidia','groq']);
});
test('a confirmed site daily cap is distinguished from provider cooldown without a provider request',async()=>{
 const f=await durableRetryFixture({limits:{SUTRA_MAX_DAILY_CALLS:'1',SUTRA_MAX_CLIENT_CALLS:'1',SUTRA_MAX_CONCURRENT:'1'}}),notes=[];
 const first=await f.call(async()=>poolSse());assert.equal(first.status,200);await first.text();
 const r=await f.call(async()=>{throw Error('No provider call on site quota denial');},notes);
 assert.equal(r.status,429);assert.equal(r.headers.get('X-Sutra-Quota-Scope'),'daily');
 assert.deepEqual(notes,[{kind:'sutra-limit',scope:'daily'}]);
});

test('provider-attempt concurrency can use a free alternate lane and is not mislabeled as upstream throttling',async()=>{
 const f=await durableRetryFixture({limits:{SUTRA_MAX_CONCURRENT_PROVIDER_ATTEMPTS:'1'}}),notes=[],contacts=[];
 const hold=provider=>f.q.fetch(new Request('https://quota.internal/provider-attempt',{method:'POST',body:JSON.stringify({clientKey:'b'.repeat(64),provider,...admissionWindow()})}));
 assert.equal((await hold('nvidia')).status,200);
 const fallback=await f.call(async url=>{contacts.push(url);return poolSse();},notes);
 assert.equal(fallback.status,200);await fallback.text();assert.deepEqual(contacts,['https://api.groq.com/openai/v1/chat/completions']);
 assert.ok(notes.some(x=>x.kind==='sutra-limit'&&x.provider==='nvidia'&&x.scope==='attempt-concurrency'));
 assert.equal((await hold('groq')).status,200);
 const r=await f.call(async()=>{throw Error('No provider contact');});
 assert.equal(r.status,429);assert.equal(r.headers.get('X-Sutra-Quota-Scope'),'attempt-concurrency');
});
