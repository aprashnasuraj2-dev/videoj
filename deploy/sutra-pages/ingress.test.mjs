import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {onRequest} from './functions/api/[[path]].js';
import {derivePreviewOrigin,renderPreviewOrigin} from './generate-preview-origin.mjs';
import worker from '../../services/sutra-api/worker.js';
const base='https://sutra-c70.pages.dev', req=(path,init)=>new Request(base+path,init);
test('Pages build derives preview authorization only from an immutable non-main deployment URL',()=>{
 const revision='a'.repeat(40);
 const preview='https://deadbeef.sutra-agentic-web.pages.dev';
 assert.equal(derivePreviewOrigin({CF_PAGES_BRANCH:'release/x',CF_PAGES_URL:preview,CF_PAGES_COMMIT_SHA:revision}),preview);
 assert.equal(derivePreviewOrigin({CF_PAGES_BRANCH:'main',CF_PAGES_URL:preview,CF_PAGES_COMMIT_SHA:revision}),null);
 assert.equal(derivePreviewOrigin({CF_PAGES_BRANCH:'feat/sutra-excellence-2026-12-14',CF_PAGES_URL:preview,CF_PAGES_COMMIT_SHA:revision}),null,'the authorized PR106 release branch is production-safe and therefore preview inference fails closed');
 assert.equal(derivePreviewOrigin({SUTRA_PAGES_PRODUCTION_BUILD:'true',CF_PAGES_BRANCH:'release/x',CF_PAGES_URL:preview,CF_PAGES_COMMIT_SHA:revision}),null);
 assert.equal(derivePreviewOrigin({SUTRA_PAGES_PRODUCTION_BUILD:'unexpected',CF_PAGES_BRANCH:'release/x',CF_PAGES_URL:preview,CF_PAGES_COMMIT_SHA:revision}),null,'any production-marker presence must fail closed rather than authorize preview translation');
 assert.equal(derivePreviewOrigin({CF_PAGES_BRANCH:'release/x',CF_PAGES_URL:'https://sutra-c70.pages.dev',CF_PAGES_COMMIT_SHA:revision}),null);
 assert.equal(derivePreviewOrigin({CF_PAGES_BRANCH:'release/x',CF_PAGES_URL:'https://deadbeef.other.pages.dev',CF_PAGES_COMMIT_SHA:revision}),null);
 assert.equal(derivePreviewOrigin({CF_PAGES_BRANCH:'release/x',CF_PAGES_URL:preview+'?x=1',CF_PAGES_COMMIT_SHA:revision}),null);
 assert.equal(derivePreviewOrigin({CF_PAGES_BRANCH:'release/x',CF_PAGES_URL:preview,CF_PAGES_COMMIT_SHA:'short'}),null);
 assert.ok(renderPreviewOrigin({CF_PAGES_BRANCH:'release/x',CF_PAGES_URL:preview,CF_PAGES_COMMIT_SHA:revision}).includes(preview));
});

test('private Worker config does not expose workers.dev or activate inference',async()=>{
 const cfg=JSON.parse(await readFile(new URL('../../services/sutra-api/wrangler.private.jsonc',import.meta.url)));
 const pages=JSON.parse(await readFile(new URL('./wrangler.jsonc',import.meta.url)));
 assert.equal(cfg.workers_dev,false);assert.equal(cfg.preview_urls,false);assert.equal(cfg.vars.SUTRA_ENABLE_INFERENCE,'false');assert.equal(cfg.assets,undefined);assert.equal(cfg.vars.SUTRA_PEER_ORIGINS,'https://sutra-guide-hul.pages.dev');
 assert.deepEqual(pages.services,[{binding:'SUTRA_API',service:cfg.name}]);assert.equal(cfg.durable_objects.bindings[0].class_name,'InferenceQuota');
 assert.deepEqual({daily:cfg.vars.SUTRA_MAX_DAILY_RESEARCH_SEARCHES,client:cfg.vars.SUTRA_MAX_CLIENT_RESEARCH_SEARCHES,concurrent:cfg.vars.SUTRA_MAX_CONCURRENT_RESEARCH,backends:cfg.vars.SUTRA_RESEARCH_BACKENDS},{daily:'200',client:'20',concurrent:'2',backends:'crossref'});
});
test('status and synthetic MCP use real Worker handler with original URL and headers',async()=>{
 let calls=0;const env={SUTRA_API:{fetch:r=>{calls++;return worker.fetch(r,{SUTRA_ENABLE_INFERENCE:'false'});}}};
 const status=await onRequest({request:req('/api/status'),env});assert.equal(status.status,200);assert.equal((await status.json()).inference,'disabled');assert.equal(status.headers.get('cache-control'),'no-store');
 const body={jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'ingress-test',version:'1'}}};
 const mcp=await onRequest({request:req('/api/source-tools',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify(body)}),env});
 assert.equal(mcp.status,200);assert.equal((await mcp.json()).result.protocolVersion,'2025-06-18');
 const denied=await onRequest({request:req('/api/source-tools',{method:'POST',headers:{Origin:'https://wrong.example','Content-Type':'application/json'},body:JSON.stringify(body)}),env});assert.equal(denied.status,403);
 assert.equal(calls,3);
});
test('exact opt-in preview rewrites only its own same-origin service request to canonical Worker origin',async()=>{
 const preview='https://deadbeef.sutra-agentic-web.pages.dev';
 let calls=0;
 const seen=[];
 const env={SUTRA_PREVIEW_SOURCE_ORIGIN:preview,SUTRA_API:{fetch:r=>{calls++;seen.push(r);return Response.json({ok:true});}}};
 const status=await onRequest({request:new Request(preview+'/api/status'),env});
 assert.equal(status.status,200);assert.equal(calls,1);assert.equal(seen[0].url,base+'/api/status');assert.equal(seen[0].headers.get('Origin'),null);
 const infer=await onRequest({request:new Request(preview+'/api/v1/chat/completions',{method:'POST',headers:{Origin:preview,'Content-Type':'application/json','X-Sutra-Inference-Contract':'a'.repeat(64)},body:'{}'}),env});
 assert.equal(infer.status,200);assert.equal(calls,2);assert.equal(seen[1].url,base+'/api/v1/chat/completions');assert.equal(seen[1].headers.get('Origin'),base);assert.equal(await seen[1].text(),'{}');
 const wrongOrigin='https://wrong.example';
 const denied=await onRequest({request:new Request(preview+'/api/v1/chat/completions',{method:'POST',headers:{Origin:wrongOrigin,'Content-Type':'application/json'},body:'{}'}),env});
 assert.equal(denied.status,403);assert.equal((await denied.json()).error.code,'PREVIEW_ORIGIN');assert.equal(calls,2,'wrong preview Origin must be rejected before private Worker contact');
 const other=await onRequest({request:req('/api/status'),env});assert.equal(other.status,403);assert.equal(calls,2,'configured preview origin must reject another host before private Worker contact');
});

test('Pages service binding exposes only the bounded Worker research search contract',async()=>{
 const lease='00000000-0000-4000-8000-000000000901';
 const quota={idFromName:x=>x,get:()=>({fetch:async(url)=>{
  const path=new URL(url).pathname;
  if(path==='/research-reserve')return Response.json({allowed:true,lease});
  if(path==='/research-release')return Response.json({released:true});
  return new Response('',{status:404});
 }})};
 const workerEnv={
  SUTRA_ENABLE_INFERENCE:'false',SUTRA_ALLOWED_ORIGIN:base,
  SUTRA_RESEARCH_APPROVAL_SECRET:'r'.repeat(48),SUTRA_CLIENT_HASH_SECRET:'c'.repeat(48),
  SUTRA_MAX_DAILY_RESEARCH_SEARCHES:'200',SUTRA_MAX_CLIENT_RESEARCH_SEARCHES:'20',SUTRA_MAX_CONCURRENT_RESEARCH:'2',
  SUTRA_RESEARCH_BACKENDS:'crossref',SUTRA_QUOTA:quota
 };
 let calls=0;const pages={SUTRA_API:{fetch:r=>{calls++;return worker.fetch(r,workerEnv);}}};
 const capabilities=await onRequest({request:req('/api/research/web/capabilities',{headers:{Origin:base}}),env:pages});
 assert.equal(capabilities.status,200);const cap=await capabilities.json();
 assert.equal(cap.schema,'sutra-web-access-capabilities/v1');assert.equal(cap.generalWeb,false);
 assert.deepEqual(cap.researchBudget,{dailySessions:200,perClientDailySessions:20,maxConcurrentSessions:2,maxProviderFanout:3});
 assert.deepEqual(cap.searchBackends,['auto','crossref']);assert.equal(cap.searchBackends.includes('brave'),false);assert.equal(cap.searchBackends.includes('tavily'),false);
 const input={operation:'search',resource:'bounded public research',backend:'crossref',render:false};
 const preview=await onRequest({request:req('/api/research/web/preview',{method:'POST',headers:{Origin:base,'Content-Type':'application/json','X-Sutra-Session':cap.sessionToken},body:JSON.stringify(input)}),env:pages});
 assert.equal(preview.status,200);const plan=await preview.json();assert.equal(plan.schema,'sutra-web-access-preview/v1');assert.equal(plan.request.resource,input.resource);
 assert.equal(plan.budget.maxSearches,3);assert.equal(plan.budget.maxDocuments,0);assert.equal(calls,2);
 for(const [path,method] of [['/api/research/web/status','GET'],['/api/research/web/cancel','POST'],['/api/research/web/fetch','POST']]){
  assert.equal((await onRequest({request:req(path,{method,headers:{Origin:base}}),env:pages})).status,404,path);
 }
 assert.equal(calls,2,'unlisted research routes never reach the private Worker');
});
test('only exact methods and paths reach service; no static fallback or retries',async()=>{
 let calls=0;const env={SUTRA_API:{fetch:()=>{calls++;throw Error('private canary');}}};
 for(const path of ['/','/api/unknown','/api/status?x=1','/api/status/','/api/%73tatus'])assert.equal((await onRequest({request:req(path),env})).status,404);
 assert.equal((await onRequest({request:req('/api/infer'),env})).status,405);
 assert.equal(calls,0);
 const result=await onRequest({request:req('/api/status'),env});assert.equal(result.status,502);assert.equal(calls,1);assert.ok(!(await result.text()).includes('private canary'));
 assert.equal((await onRequest({request:req('/api/status'),env:{}})).status,503);
});
test('SSE streaming is passed without buffering, preserved request and no-store',async()=>{
 const original=req('/api/infer',{method:'POST',headers:{Origin:base,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},body:'{}'});
 let controller;const stream=new ReadableStream({start:c=>controller=c});const encoder=new TextEncoder();
 const env={SUTRA_API:{fetch:r=>{assert.equal(r,original);return new Response(stream,{headers:{'Content-Type':'text/event-stream'}});}}};
 const result=await onRequest({request:original,env});assert.equal(result.headers.get('content-type'),'text/event-stream');assert.equal(result.headers.get('cache-control'),'no-store');
 const reader=result.body.getReader();controller.enqueue(encoder.encode('data: first\n\n'));assert.equal(new TextDecoder().decode((await reader.read()).value),'data: first\n\n');controller.close();assert.equal((await reader.read()).done,true);
});

test('candidate service binding does not allow an arbitrary forwarded hostname',async()=>{
 const request=new Request('https://sutra-c70.pages.dev/api/source-tools',{method:'POST',headers:{Origin:'https://wrong.example','Content-Type':'application/json','X-Forwarded-Host':'sutra.aafnaipatro.com'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'initialize'})});
 const response=await onRequest({request,env:{SUTRA_API:{fetch:r=>worker.fetch(r,{SUTRA_ENABLE_INFERENCE:'false'})}}});
 assert.equal(response.status,403);
});

test('Worker asset response cache policy rejects partial, mutable and ambiguous reviewed media',async()=>{
 const hash='a'.repeat(64),prefix='/media/release/'+hash,immutable='public, max-age=31536000, immutable',mutable='public, max-age=0, must-revalidate';
 for(const [path,status,range,expected] of [
  [prefix+'/lesson.mp4',200,null,immutable],
  [prefix+'/lesson.webm?v='+hash,200,null,immutable],
  [prefix+'/lesson.mp4?v='+hash+'&v='+hash,200,null,mutable],
  [prefix+'/captions.vtt?v='+hash,200,null,mutable],
  [prefix+'/poster.svg?v='+hash,200,null,mutable],
  [prefix+'/lesson.mp4',206,'bytes 0-1/10',mutable],
  [prefix+'/lesson.mp4',200,'bytes 0-1/10',mutable],
  ['/assets/index-hash.js',200,'bytes 0-1/10',mutable],
  [prefix+'/lesson.mp4',404,null,mutable]
 ]){
  const response=await worker.fetch(req(path),{ASSETS:{fetch:()=>new Response('xx',{status,headers:range?{'Content-Range':range}:{}})}});
  assert.equal(response.status,status,path);
  assert.equal(response.headers.get('cache-control'),expected,path);
  assert.equal(await response.text(),'xx',path);
 }
});

test('published router path reaches the exact same disabled inference handler as the legacy alias',async()=>{
 const seen=[];const env={SUTRA_API:{fetch:r=>{seen.push(r);return worker.fetch(r,{SUTRA_ENABLE_INFERENCE:'false'});}}};
 for(const path of ['/api/infer','/api/v1/chat/completions']){
  const original=req(path,{method:'POST',headers:{Origin:base,'Content-Type':'application/json','X-Sutra-Inference-Contract':'a'.repeat(64)},body:'{}'});
  const result=await onRequest({request:original,env});
  assert.equal(result.status,503);assert.match(await result.text(),/DISABLED/);assert.equal(seen.at(-1),original);
 }
 assert.equal(seen.length,2);
 for(const path of ['/api/v1/chat/completions?x=1','/api/v1/chat/completions/','/api/v1/chat/%63ompletions'])assert.equal((await onRequest({request:req(path,{method:'POST'}),env})).status,404);
 assert.equal((await onRequest({request:req('/api/v1/chat/completions'),env})).status,405);
 assert.equal(seen.length,2);
});
test('ingress cancellation during binding response wait disposes late body without exposing stale success',async()=>{
 const controller=new AbortController();let enter,resolve,cancelled=0,contacts=0;
 const ready=new Promise(r=>{enter=r;});
 const pending=onRequest({request:req('/api/status',{signal:controller.signal}),env:{SUTRA_API:{fetch(){contacts++;enter();return new Promise(r=>{resolve=r;});}}}});
 await ready;controller.abort();
 assert.equal((await pending).status,499);
 resolve(new Response(new ReadableStream({cancel(){cancelled++;}})));
 for(let i=0;i<30&&!cancelled;i++)await new Promise(r=>setTimeout(r,0));
 assert.equal(cancelled,1);assert.equal(contacts,1);
});
test('ingress never forwards unexpected binding redirects or substituted response identity',async()=>{
 for(const scenario of ['redirect','url','redirected']){
  let cancelled=0,contacts=0;
  const response=new Response(new ReadableStream({cancel(){cancelled++;}}),{status:scenario==='redirect'?307:200,headers:{Location:'https://not-approved.invalid/private'}});
  if(scenario==='url')Object.defineProperty(response,'url',{value:base+'/api/other'});
  if(scenario==='redirected')Object.defineProperty(response,'redirected',{value:true});
  const result=await onRequest({request:req('/api/status'),env:{SUTRA_API:{fetch(){contacts++;return response;}}}});
  assert.equal(result.status,502);assert.equal(result.headers.has('location'),false);assert.equal(cancelled,1);assert.equal(contacts,1);
 }
});

test('direct Worker and Pages both refuse query-bearing API routes',async()=>{
 for(const path of ['/api/status?x=1','/api/infer?x=1','/api/v1/chat/completions?x=1','/api/source-tools?x=1','/api/research/web/capabilities?x=1','/api/research/web/auto/start?x=1']){
  const original=req(path,{method:path.includes('status')?'GET':'POST'});
  let calls=0;
  const env={SUTRA_QUOTA:{idFromName(){calls++;throw Error('quota must not be contacted');}},ASSETS:{fetch(){calls++;throw Error('asset must not be contacted');}}};
  assert.equal((await worker.fetch(original,env)).status,404);assert.equal(calls,0);
 }
});

test('public ingress and private Worker do not expose durable research-session operations',async()=>{
 let contacts=0;
 const pages={SUTRA_API:{fetch(){contacts++;throw Error('unexpected binding contact');}}};
 const workerEnv={SUTRA_QUOTA:{idFromName(){contacts++;throw Error('unexpected quota contact');}},ASSETS:{fetch(){contacts++;throw Error('unexpected asset contact');}}};
 for(const [path,method] of [
  ['/api/research/capabilities','GET'],['/api/research/preview','POST'],
  ['/api/research/start','POST'],['/api/research/status','GET'],['/api/research/cancel','POST'],
  ['/api/research/status?id=other&after=0','GET'],['/api/research/resume','POST'],['/api/research/report','GET']
 ]){
  const request=()=>req(path,{method,headers:{Origin:base,'X-Sutra-Session':'untrusted-session'}});
  for(const response of [await onRequest({request:request(),env:pages}),await worker.fetch(request(),workerEnv)]){
   assert.equal(response.status,404,path);
   assert.equal(response.headers.get('cache-control'),'no-store');
   assert.equal(response.headers.has('access-control-allow-origin'),false);
  }
 }
 assert.equal(contacts,0);
});

test('public release accepts only matching browser origins over the existing private binding',async()=>{
 const origin='https://sutra-agentic-web.pages.dev',seen=[];
 const env={SUTRA_API:{fetch:async r=>{
  seen.push([r.url,r.headers.get('origin'),await r.text()]);
  return Response.json({ok:true});
 }}};
 const post=from=>onRequest({request:new Request(origin+'/api/source-tools',{method:'POST',headers:{Origin:from},body:'{}'}),env});
 for(const other of [base,origin+'.example.org','null'])assert.equal((await post(other)).status,403);
 assert.equal((await post(origin)).status,200);
 assert.equal((await onRequest({request:new Request(origin+'/api/status'),env})).status,200);
 assert.deepEqual(seen,[[base+'/api/source-tools',base,'{}'],[base+'/api/status',null,'']]);
});
