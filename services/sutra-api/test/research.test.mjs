import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker.js';
import {configuredResearchBackends,handleResearchWeb,researchCapabilities} from '../research.js';

const origin='https://sutra.test';
const lease='00000000-0000-4000-8000-000000000321';
const quotaNamespace=(handler=async(url)=>{
 const path=new URL(url).pathname;
 if(path==='/research-reserve'||path==='/browser-reserve')return Response.json({allowed:true,lease});
 if(path==='/research-release'||path==='/browser-release')return Response.json({released:true});
 return new Response('',{status:404});
})=>({idFromName:x=>x,get:()=>({fetch:handler})});
const environment=(quota=quotaNamespace())=>({
 SUTRA_RESEARCH_APPROVAL_SECRET:'r'.repeat(48),SUTRA_CLIENT_HASH_SECRET:'c'.repeat(48),
 SUTRA_MAX_DAILY_RESEARCH_SEARCHES:'100',SUTRA_MAX_CLIENT_RESEARCH_SEARCHES:'10',SUTRA_MAX_CONCURRENT_RESEARCH:'2',
 SUTRA_MAX_DAILY_BROWSER_RETRIEVALS:'20',SUTRA_MAX_CLIENT_BROWSER_RETRIEVALS:'3',SUTRA_MAX_CONCURRENT_BROWSER_RETRIEVALS:'1',SUTRA_BROWSER_MIN_START_INTERVAL_MS:'20000',
 SUTRA_QUOTA:quota
});
const env=environment();

test('worker research capabilities expose fixed public backends, enforced budget and no false broad-general-web claim',async()=>{
 const response=await worker.fetch(new Request(origin+'/api/research/web/capabilities'),env);
 assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
 const body=await response.json();
 assert.equal(body.schema,'sutra-web-access-capabilities/v1');assert.deepEqual(body.operations,['search']);
 assert.equal(body.fullTextFetch,false);assert.equal(body.generalWeb,false);assert.equal(body.maxConcurrentOperations,2);assert.equal(body.browserBudget,null);
 assert.deepEqual(body.researchBudget,{dailySessions:100,perClientDailySessions:10,maxConcurrentSessions:2,maxProviderFanout:3});
 assert.deepEqual(body.searchBackends,['auto','openalex','crossref','europepmc','semanticscholar','arxiv','wikipedia']);
 assert.match(body.sessionToken,/^[0-9a-f]{64}$/);assert.doesNotMatch(JSON.stringify(body),/rrrrrrrr|cccccccc|SUTRA_SEARCH_/);
});

test('research is disabled unless secret, client HMAC, quota limits and Durable Object binding are all configured',async()=>{
 for(const bad of [
  {},{SUTRA_RESEARCH_APPROVAL_SECRET:'r'.repeat(48)},
  {...env,SUTRA_CLIENT_HASH_SECRET:undefined},
  {...env,SUTRA_MAX_DAILY_RESEARCH_SEARCHES:undefined},
  {...env,SUTRA_MAX_CONCURRENT_RESEARCH:'0'},
  {...env,SUTRA_QUOTA:undefined}
 ]){
  const response=await worker.fetch(new Request(origin+'/api/research/web/capabilities'),bad);
  assert.equal(response.status,503);assert.equal((await response.json()).error,'RESEARCH_NOT_CONFIGURED');
 }
});

test('deployment backend allowlist advertises only explicitly admitted healthy routes',async()=>{
 const admitted={...env,SUTRA_RESEARCH_BACKENDS:'crossref'};
 assert.deepEqual(configuredResearchBackends(admitted),['crossref']);
 const cap=await researchCapabilities(admitted,origin);
 assert.deepEqual(cap.searchBackends,['auto','crossref']);assert.equal(cap.generalWeb,false);
 for(const bad of ['',',crossref','crossref,','crossref,crossref','unknown',' crossref','crossref ']){
  assert.throws(()=>configuredResearchBackends({...env,SUTRA_RESEARCH_BACKENDS:bad}),e=>e.code==='RESEARCH_CONFIG',bad);
 }
});

test('general-web capability requires both explicit admission and a valid server-side provider key',async()=>{
 const key='B'.repeat(32);
 const notAdmitted=await researchCapabilities({...env,SUTRA_SEARCH_BRAVE:key,SUTRA_RESEARCH_BACKENDS:'crossref'},origin);
 assert.equal(notAdmitted.generalWeb,false);assert.equal(notAdmitted.searchBackends.includes('brave'),false);
 const admitted=await researchCapabilities({...env,SUTRA_SEARCH_BRAVE:key,SUTRA_RESEARCH_BACKENDS:'brave,crossref'},origin);
 assert.equal(admitted.generalWeb,true);assert.ok(admitted.searchBackends.includes('brave'));
 assert.doesNotMatch(JSON.stringify(admitted),/BBBBBBBB/);
 const noKey=await researchCapabilities({...env,SUTRA_RESEARCH_BACKENDS:'brave,crossref'},origin);
 assert.deepEqual(noKey.searchBackends,['auto','crossref']);assert.equal(noKey.generalWeb,false);
 assert.throws(()=>configuredResearchBackends({...env,SUTRA_SEARCH_BRAVE:'bad',SUTRA_RESEARCH_BACKENDS:'brave,crossref'}),e=>e.code==='RESEARCH_CONFIG');
});

test('synchronous worker search reserves quota, contacts only the fixed provider endpoint, rejects redirects and releases',async()=>{
 const events=[];const q=quotaNamespace(async(url)=>{
  const path=new URL(url).pathname;events.push(path);
  if(path==='/research-reserve')return Response.json({allowed:true,lease});
  if(path==='/research-release')return Response.json({released:true});
  return new Response('',{status:404});
 });
 const e=environment(q),cap=await researchCapabilities(e,origin);let contacted=null;
 const fetchImpl=async(url,options)=>{events.push('provider');contacted={url:String(url),options};return new Response(JSON.stringify({query:{search:[{title:'Cloudflare Workers',snippet:'ignored'}]}}),{status:200,headers:{'content-type':'application/json'}});};
 const request=new Request(origin+'/api/research/web/auto/start',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Sutra-Session':cap.sessionToken,'CF-Connecting-IP':'192.0.2.10'},body:JSON.stringify({operation:'search',resource:'Cloudflare Workers research',backend:'wikipedia',render:false})});
 const response=await handleResearchWeb(request,e,new URL(request.url).pathname,{fetchImpl});
 assert.equal(response.status,200);const body=await response.json();
 assert.equal(body.state,'closed');assert.equal(body.report.operation,'search');assert.equal(body.report.authority,'NONE');
 assert.equal(body.report.results[0].provider,'wikipedia');assert.match(body.report.results[0].url,/^https:\/\/en\.wikipedia\.org\/wiki\/Cloudflare_Workers$/);
 assert.equal(new URL(contacted.url).origin,'https://en.wikipedia.org');assert.equal(new URL(contacted.url).pathname,'/w/api.php');
 assert.equal(contacted.options.redirect,'manual');assert.equal(Object.hasOwn(contacted.options,'credentials'),false);
 assert.deepEqual(events,['/research-reserve','provider','/research-release']);

 let redirectCalls=0;
 const redirectRequest=new Request(origin+'/api/research/web/auto/start',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Sutra-Session':cap.sessionToken},body:JSON.stringify({operation:'search',resource:'redirect test',backend:'wikipedia',render:false})});
 const redirected=await handleResearchWeb(redirectRequest,e,new URL(redirectRequest.url).pathname,{fetchImpl:async()=>{redirectCalls++;return new Response(null,{status:302,headers:{location:'https://example.org/'}});}});
 assert.equal(redirected.status,502);assert.equal(redirectCalls,1);assert.equal((await redirected.json()).error,'WEB_SEARCH_UNAVAILABLE');
});

test('quota denial blocks every provider call and reports 429 without leaking internal state',async()=>{
 let provider=0,releases=0;
 const q=quotaNamespace(async url=>{const path=new URL(url).pathname;if(path==='/research-reserve')return new Response('',{status:429});if(path==='/research-release'){releases++;return Response.json({released:true});}return new Response('',{status:404});});
 const e=environment(q),cap=await researchCapabilities(e,origin);
 const request=new Request(origin+'/api/research/web/auto/start',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Sutra-Session':cap.sessionToken},body:JSON.stringify({operation:'search',resource:'quota protected search',backend:'wikipedia',render:false})});
 const response=await handleResearchWeb(request,e,new URL(request.url).pathname,{fetchImpl:async()=>{provider++;throw Error('must not run');}});
 assert.equal(response.status,429);assert.equal((await response.json()).error,'RESEARCH_QUOTA');assert.equal(provider,0);assert.equal(releases,0);
});

test('worker adapter rejects arbitrary fetch operations and cross-origin/sessionless POSTs before quota or network',async()=>{
 let quota=0,calls=0;const q=quotaNamespace(async()=>{quota++;return Response.json({allowed:true,lease});}),e=environment(q);
 const cap=await researchCapabilities(e,origin),payload={operation:'fetch',resource:'https://example.com/',backend:null,render:false};
 const fetchImpl=async()=>{calls++;throw Error('network should not run');};
 const noSession=new Request(origin+'/api/research/web/auto/start',{method:'POST',headers:{Origin:'https://evil.test','Content-Type':'application/json'},body:JSON.stringify(payload)});
 assert.equal((await handleResearchWeb(noSession,e,new URL(noSession.url).pathname,{fetchImpl})).status,403);
 const denied=new Request(origin+'/api/research/web/auto/start',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Sutra-Session':cap.sessionToken},body:JSON.stringify(payload)});
 const response=await handleResearchWeb(denied,e,new URL(denied.url).pathname,{fetchImpl});assert.equal(response.status,400);assert.equal(calls,0);assert.equal(quota,0);
});

test('review/start binding is stateless, signed, exact-request scoped; quota is spent only after exact approval',async()=>{
 const events=[];const q=quotaNamespace(async url=>{const path=new URL(url).pathname;events.push(path);return path==='/research-reserve'?Response.json({allowed:true,lease}):Response.json({released:true});});
 const e=environment(q),cap=await researchCapabilities(e,origin),headers={Origin:origin,'Content-Type':'application/json','X-Sutra-Session':cap.sessionToken};
 const input={operation:'search',resource:'SUTRA research adapter',backend:'wikipedia',render:false};
 const preview=await (await handleResearchWeb(new Request(origin+'/api/research/web/preview',{method:'POST',headers,body:JSON.stringify(input)}),e,'/api/research/web/preview')).json();
 assert.equal(preview.schema,'sutra-web-access-preview/v1');assert.ok(preview.approvalId.includes('.'));assert.equal(preview.budget.maxSearches,3);assert.deepEqual(events,[]);
 let calls=0;const fetchImpl=async()=>{calls++;return new Response(JSON.stringify({query:{search:[{title:'SUTRA'}]}}),{headers:{'content-type':'application/json'}});};
 const approved={planPin:preview.planPin,requestPin:preview.requestPin,approvalId:preview.approvalId,approvePublicContact:true,approveEstimatedCost:true};
 const done=await handleResearchWeb(new Request(origin+'/api/research/web/start',{method:'POST',headers,body:JSON.stringify(approved)}),e,'/api/research/web/start',{fetchImpl});
 assert.equal(done.status,200);assert.equal((await done.json()).state,'closed');assert.equal(calls,1);assert.deepEqual(events,['/research-reserve','/research-release']);
 const tampered={...approved,requestPin:'sha256:'+'0'.repeat(64)};
 const refused=await handleResearchWeb(new Request(origin+'/api/research/web/start',{method:'POST',headers,body:JSON.stringify(tampered)}),e,'/api/research/web/start',{fetchImpl});
 assert.equal(refused.status,400);assert.equal(calls,1);assert.deepEqual(events,['/research-reserve','/research-release']);
});


test('bounded static exact-URL retrieval is approval-gated, uses only research quota and preserves evidence provenance',async()=>{
 const events=[];const q=quotaNamespace(async url=>{const p=new URL(url).pathname;events.push(p);if(p==='/research-reserve')return Response.json({allowed:true,lease});if(p==='/research-release')return Response.json({released:true});return new Response('',{status:404});});
 const e={...environment(q),SUTRA_ENABLE_STATIC_RETRIEVAL:'true'},cap=await researchCapabilities(e,origin);
 assert.deepEqual(cap.operations,['search','fetch']);assert.equal(cap.staticHttp,'worker_public_fetch_guarded');assert.equal(cap.jsRendering,'unavailable');assert.equal(cap.fullTextFetch,true);
 assert.deepEqual(cap.staticRetrievalBudget,{maxNetworkBytes:851968,maxBodyBytes:786432,maxRobotsBytes:65536,maxRedirects:2,maxDurationSeconds:8});assert.equal(cap.browserBudget,null);
 const headers={Origin:origin,'Content-Type':'application/json','X-Sutra-Session':cap.sessionToken};
 const input={operation:'fetch',resource:'https://www.example.org/article',backend:null,render:false,discovery:{provider:'crossref',query:'static provenance fixture',candidateUrl:'https://www.example.org/article'}};
 const automatic=await handleResearchWeb(new Request(origin+'/api/research/web/auto/start',{method:'POST',headers,body:JSON.stringify(input)}),e,'/api/research/web/auto/start');
 assert.equal(automatic.status,400);assert.equal((await automatic.json()).error,'APPROVAL_REQUIRED');assert.deepEqual(events,[]);
 const preview=await (await handleResearchWeb(new Request(origin+'/api/research/web/preview',{method:'POST',headers,body:JSON.stringify(input)}),e,'/api/research/web/preview')).json();
 assert.equal(preview.budget.maxDocuments,1);assert.equal(preview.budget.maxDownloadBytes,851968);assert.equal(preview.budget.maxDocumentBytes,786432);assert.equal(preview.budget.maxRobotsBytes,65536);assert.equal(preview.budget.maxRedirects,2);assert.match(preview.disclosure,/robots\.txt/);assert.match(preview.disclosure,/Worker outbound HTTP path/);assert.match(preview.caveat,/executes no page JavaScript/);
 const approved={planPin:preview.planPin,requestPin:preview.requestPin,approvalId:preview.approvalId,approvePublicContact:true,approveEstimatedCost:true};
 let reads=0;
 const staticRetriever=async resource=>{reads++;assert.equal(resource,input.resource);return {
  requestedUrl:resource,finalUrl:resource,retrievalMode:'worker_public_fetch',rendered:false,retrievalTimestamp:'2026-11-30T07:00:00.000Z',
  mediaType:'text/html',sourceBytes:3072,policyBytes:128,robotsStatus:200,rawDigest:'sha256:'+'b'.repeat(64),rawDigestKind:'retrieved_response_body',fullTextDigest:'sha256:'+'a'.repeat(64),
  extractedTextDigest:'sha256:'+'a'.repeat(64),textDigest:'sha256:'+'a'.repeat(64),text:'Static source fixture',textTruncated:false,links:[],metadata:{title:'Static fixture'},
  evidenceStatus:'RETRIEVED_UNVERIFIED',authority:'NONE',egressPolicy:{mode:'cloudflare_worker_public_http_proxy',publicInternetOnly:true,dnsIpPinning:false}
 };};
 const done=await handleResearchWeb(new Request(origin+'/api/research/web/start',{method:'POST',headers,body:JSON.stringify(approved)}),e,'/api/research/web/start',{staticRetriever});
 assert.equal(done.status,200);const body=await done.json(),d=body.report.documents[0];
 assert.equal(d.id,'source_1');assert.equal(d.retrievalMode,'worker_public_fetch');assert.equal(d.rendered,false);assert.equal(d.rawDigestKind,'retrieved_response_body');assert.equal(d.verificationStatus,'unverified_public_extraction');assert.equal(d.robotsStatus,200);assert.equal(d.policyBytes,128);
 assert.equal(d.discoveryProvider,'crossref');assert.equal(d.discoveryQuery,'static provenance fixture');assert.equal(d.candidateUrl,input.resource);assert.equal(d.retrievedUrl,input.resource);assert.equal(d.evidenceStatus,'RETRIEVED_UNVERIFIED');
 assert.match(body.report.qualification,/not evidence until explicit review/i);assert.equal(reads,1);assert.deepEqual(events,['/research-reserve','/research-release']);
});

test('guarded Browser Run fetch is capability-gated and cannot bypass exact preview approval',async()=>{
 let quota=0;
 const q=quotaNamespace(async url=>{quota++;const p=new URL(url).pathname;return p==='/research-reserve'||p==='/browser-reserve'?Response.json({allowed:true,lease}):Response.json({released:true});});
 const e={...environment(q),SUTRA_ENABLE_BROWSER_RETRIEVAL:'true',SUTRA_BROWSER:{acquire(){},script(){},closeSession(){}}};
 const cap=await researchCapabilities(e,origin);
 assert.deepEqual(cap.operations,['search','fetch']);assert.equal(cap.fullTextFetch,true);assert.equal(cap.jsRendering,'browser_run_guarded');assert.deepEqual(cap.browserBudget,{dailyRetrievals:20,perClientDailyRetrievals:3,maxConcurrentRetrievals:1,minStartIntervalMs:20000,maxScriptSeconds:12});
 assert.equal(cap.retrievalSecurity.exactHostnameGuardrails,true);assert.equal(cap.retrievalSecurity.dnsIpPinning,false);
 const headers={Origin:origin,'Content-Type':'application/json','X-Sutra-Session':cap.sessionToken};
 const input={operation:'fetch',resource:'https://www.example.org/article?id=7',backend:null,render:true,discovery:{provider:'crossref',query:'guarded retrieval provenance',candidateUrl:'https://www.example.org/article?id=7'}};
 const automatic=await handleResearchWeb(new Request(origin+'/api/research/web/auto/start',{method:'POST',headers,body:JSON.stringify(input)}),e,'/api/research/web/auto/start');
 assert.equal(automatic.status,400);assert.equal((await automatic.json()).error,'APPROVAL_REQUIRED');assert.equal(quota,0);
 const previewResponse=await handleResearchWeb(new Request(origin+'/api/research/web/preview',{method:'POST',headers,body:JSON.stringify(input)}),e,'/api/research/web/preview');
 assert.equal(previewResponse.status,200);const preview=await previewResponse.json();assert.equal(preview.request.resource,input.resource);assert.equal(preview.budget.maxDocuments,1);assert.equal(preview.budget.maxRequests,64);assert.equal(quota,0);
 const approved={planPin:preview.planPin,requestPin:preview.requestPin,approvalId:preview.approvalId,approvePublicContact:true,approveEstimatedCost:true};
 let retrievals=0;
 const browserRetriever=async resource=>{retrievals++;assert.equal(resource,input.resource);return {
  requestedUrl:resource,finalUrl:resource,retrievalMode:'cloudflare_browser_run',rendered:true,retrievalTimestamp:'2026-11-30T06:00:00.000Z',
  mediaType:'text/html',sourceBytes:4096,extractedTextDigest:'sha256:'+'a'.repeat(64),textDigest:'sha256:'+'a'.repeat(64),rawDigest:'sha256:'+'b'.repeat(64),rawDigestKind:'rendered_extraction_record',
  text:'Actual rendered source fixture',links:[],metadata:{title:'Fixture'},textTruncated:false,requests:4,blockedRequests:2,browserSubresourceBytesMeasured:true,
  egressPolicy:{mode:'browser_run_guardrails_exact_host',allowedDomains:['www.example.org'],dnsIpPinning:false},evidenceStatus:'RETRIEVED_UNVERIFIED',authority:'NONE'
 };};
 const done=await handleResearchWeb(new Request(origin+'/api/research/web/start',{method:'POST',headers,body:JSON.stringify(approved)}),e,'/api/research/web/start',{browserRetriever});
 assert.equal(done.status,200);const body=await done.json();assert.equal(body.state,'closed');assert.equal(body.report.operation,'fetch');assert.equal(body.report.documents.length,1);
 assert.equal(body.report.documents[0].retrievalMode,'cloudflare_browser_run');assert.equal(body.report.documents[0].evidenceStatus,'RETRIEVED_UNVERIFIED');assert.equal(body.report.documents[0].id,'source_1');assert.equal(body.report.documents[0].verificationStatus,'unverified_public_extraction');assert.equal(body.report.documents[0].discoveryProvider,'crossref');assert.equal(body.report.documents[0].discoveryQuery,'guarded retrieval provenance');assert.equal(body.report.documents[0].candidateUrl,input.resource);assert.equal(body.report.documents[0].retrievedUrl,input.resource);assert.match(body.report.qualification,/not evidence until explicit review/i);
 assert.equal(retrievals,1);assert.equal(quota,4,'research and browser reservations/releases occur only after approved start');
});

test('discovery success remains visible truth while a later retrieval failure produces no fabricated document',async()=>{
 const e={...env,SUTRA_ENABLE_BROWSER_RETRIEVAL:'true',SUTRA_BROWSER:{acquire(){},script(){},closeSession(){}}},cap=await researchCapabilities(e,origin);
 const headers={Origin:origin,'Content-Type':'application/json','X-Sutra-Session':cap.sessionToken};
 const search={operation:'search',resource:'retrieval counterexample',backend:'wikipedia',render:false};
 const found=await handleResearchWeb(new Request(origin+'/api/research/web/auto/start',{method:'POST',headers,body:JSON.stringify(search)}),e,'/api/research/web/auto/start',{fetchImpl:async()=>new Response(JSON.stringify({query:{search:[{title:'Candidate source'}]}}),{headers:{'content-type':'application/json'}})});
 assert.equal(found.status,200);const discovery=await found.json();assert.equal(discovery.report.results.length,1);assert.equal(discovery.report.documents.length,0);
 const input={operation:'fetch',resource:'https://www.example.org/article',backend:null,render:true};
 const preview=await (await handleResearchWeb(new Request(origin+'/api/research/web/preview',{method:'POST',headers,body:JSON.stringify(input)}),e,'/api/research/web/preview')).json();
 const approved={planPin:preview.planPin,requestPin:preview.requestPin,approvalId:preview.approvalId,approvePublicContact:true,approveEstimatedCost:true};
 const failed=await handleResearchWeb(new Request(origin+'/api/research/web/start',{method:'POST',headers,body:JSON.stringify(approved)}),e,'/api/research/web/start',{browserRetriever:async()=>{throw Object.assign(Error('unavailable'),{code:'BROWSER_UNAVAILABLE'});}});
 assert.equal(failed.status,503);assert.equal((await failed.json()).error,'BROWSER_UNAVAILABLE');
});


test('browser budget denial blocks Browser Run acquisition and releases the research lease',async()=>{
 const events=[];const q=quotaNamespace(async url=>{
  const p=new URL(url).pathname;events.push(p);
  if(p==='/research-reserve')return Response.json({allowed:true,lease});
  if(p==='/browser-reserve')return Response.json({allowed:false,reason:'daily'},{status:429});
  if(p==='/research-release')return Response.json({released:true});
  if(p==='/browser-release')return Response.json({released:true});
  return new Response('',{status:404});
 });
 const e={...environment(q),SUTRA_ENABLE_BROWSER_RETRIEVAL:'true',SUTRA_BROWSER:{acquire(){},script(){},closeSession(){}}},cap=await researchCapabilities(e,origin);
 const headers={Origin:origin,'Content-Type':'application/json','X-Sutra-Session':cap.sessionToken};
 const input={operation:'fetch',resource:'https://www.example.org/article',backend:null,render:true};
 const preview=await (await handleResearchWeb(new Request(origin+'/api/research/web/preview',{method:'POST',headers,body:JSON.stringify(input)}),e,'/api/research/web/preview')).json();
 const approved={planPin:preview.planPin,requestPin:preview.requestPin,approvalId:preview.approvalId,approvePublicContact:true,approveEstimatedCost:true};
 let retrievals=0;
 const response=await handleResearchWeb(new Request(origin+'/api/research/web/start',{method:'POST',headers,body:JSON.stringify(approved)}),e,'/api/research/web/start',{browserRetriever:async()=>{retrievals++;throw Error('must not run');}});
 assert.equal(response.status,429);assert.equal((await response.json()).error,'BROWSER_QUOTA');assert.equal(retrievals,0);
 assert.deepEqual(events,['/research-reserve','/browser-reserve','/research-release']);
});
