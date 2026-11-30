import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker.js';
import {configuredResearchBackends,handleResearchWeb,researchCapabilities} from '../research.js';

const origin='https://sutra.test';
const env={SUTRA_RESEARCH_APPROVAL_SECRET:'r'.repeat(48)};

test('worker research capabilities expose fixed public backends without claiming broad general web',async()=>{
 const response=await worker.fetch(new Request(origin+'/api/research/web/capabilities'),env);
 assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
 const body=await response.json();
 assert.equal(body.schema,'sutra-web-access-capabilities/v1');
 assert.deepEqual(body.operations,['search']);assert.equal(body.fullTextFetch,false);assert.equal(body.generalWeb,false);
 assert.deepEqual(body.searchBackends,['auto','openalex','crossref','europepmc','semanticscholar','arxiv','wikipedia']);
 assert.match(body.sessionToken,/^[0-9a-f]{64}$/);assert.doesNotMatch(JSON.stringify(body),/rrrrrrrr|SUTRA_SEARCH_/);
});

test('general-web capability appears only when a valid server-side provider key is configured',async()=>{
 const base=await researchCapabilities(env,origin),paid=await researchCapabilities({...env,SUTRA_SEARCH_BRAVE:'B'.repeat(32)},origin);
 assert.equal(base.generalWeb,false);assert.equal(paid.generalWeb,true);assert.ok(paid.searchBackends.includes('brave'));
 assert.doesNotMatch(JSON.stringify(paid),/BBBBBBBB/);
 assert.throws(()=>configuredResearchBackends({...env,SUTRA_SEARCH_BRAVE:'bad'}),e=>e.code==='RESEARCH_CONFIG');
});

test('synchronous worker search contacts only the fixed provider endpoint and returns discovery-only rows',async()=>{
 const cap=await researchCapabilities(env,origin);let contacted=null;
 const fetchImpl=async(url,options)=>{contacted={url:String(url),options};return new Response(JSON.stringify({query:{search:[{title:'Cloudflare Workers',snippet:'ignored'}]}}),{status:200,headers:{'content-type':'application/json'}});};
 const request=new Request(origin+'/api/research/web/auto/start',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Sutra-Session':cap.sessionToken},body:JSON.stringify({operation:'search',resource:'Cloudflare Workers research',backend:'wikipedia',render:false})});
 const response=await handleResearchWeb(request,env,new URL(request.url).pathname,{fetchImpl});
 assert.equal(response.status,200);const body=await response.json();
 assert.equal(body.state,'closed');assert.equal(body.report.operation,'search');assert.equal(body.report.authority,'NONE');
 assert.equal(body.report.results[0].provider,'wikipedia');assert.match(body.report.results[0].url,/^https:\/\/en\.wikipedia\.org\/wiki\/Cloudflare_Workers$/);
 assert.equal(new URL(contacted.url).origin,'https://en.wikipedia.org');assert.equal(new URL(contacted.url).pathname,'/w/api.php');
 assert.equal(contacted.options.redirect,'error');assert.equal(contacted.options.credentials,'omit');
});

test('worker adapter rejects arbitrary fetch operations and cross-origin/sessionless POSTs before network',async()=>{
 const cap=await researchCapabilities(env,origin),payload={operation:'fetch',resource:'https://example.com/',backend:null,render:false};
 let calls=0;const fetchImpl=async()=>{calls++;throw Error('network should not run');};
 const noSession=new Request(origin+'/api/research/web/auto/start',{method:'POST',headers:{Origin:'https://evil.test','Content-Type':'application/json'},body:JSON.stringify(payload)});
 assert.equal((await handleResearchWeb(noSession,env,new URL(noSession.url).pathname,{fetchImpl})).status,403);
 const denied=new Request(origin+'/api/research/web/auto/start',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Sutra-Session':cap.sessionToken},body:JSON.stringify(payload)});
 const response=await handleResearchWeb(denied,env,new URL(denied.url).pathname,{fetchImpl});assert.equal(response.status,400);assert.equal(calls,0);
});

test('review/start binding is stateless, signed, exact-request scoped, and executes once approved',async()=>{
 const cap=await researchCapabilities(env,origin),headers={Origin:origin,'Content-Type':'application/json','X-Sutra-Session':cap.sessionToken};
 const input={operation:'search',resource:'SUTRA research adapter',backend:'wikipedia',render:false};
 const preview=await (await handleResearchWeb(new Request(origin+'/api/research/web/preview',{method:'POST',headers,body:JSON.stringify(input)}),env,'/api/research/web/preview')).json();
 assert.equal(preview.schema,'sutra-web-access-preview/v1');assert.ok(preview.approvalId.includes('.'));
 let calls=0;const fetchImpl=async()=>{calls++;return new Response(JSON.stringify({query:{search:[{title:'SUTRA'}]}}),{headers:{'content-type':'application/json'}});};
 const approved={planPin:preview.planPin,requestPin:preview.requestPin,approvalId:preview.approvalId,approvePublicContact:true,approveEstimatedCost:true};
 const done=await handleResearchWeb(new Request(origin+'/api/research/web/start',{method:'POST',headers,body:JSON.stringify(approved)}),env,'/api/research/web/start',{fetchImpl});
 assert.equal(done.status,200);assert.equal((await done.json()).state,'closed');assert.equal(calls,1);
 const tampered={...approved,requestPin:'sha256:'+'0'.repeat(64)};
 const refused=await handleResearchWeb(new Request(origin+'/api/research/web/start',{method:'POST',headers,body:JSON.stringify(tampered)}),env,'/api/research/web/start',{fetchImpl});
 assert.equal(refused.status,400);assert.equal(calls,1);
});
