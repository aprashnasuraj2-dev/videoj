import test from 'node:test';import assert from 'node:assert/strict';
import {discoverProviderCatalog,classifyProviderStatus,retryAfterMillis} from './provider-catalog.js';
const apiKey='SYNTHETIC_FIXTURE_KEY',clock=()=>1000000;
const config={provider:'groq',apiKey,approved:true,clock};
test('no discovery without explicit approval or exact registered provider',async()=>{
 let contacts=0;const fetchImpl=()=>{contacts++;throw Error('unexpected')};
 for(const patch of [{approved:false},{provider:'https://example.invalid'},{provider:'constructor'},{apiKey:'bad\nkey'}])await assert.rejects(discoverProviderCatalog({...config,...patch,fetchImpl}));
 assert.equal(contacts,0);
});
test('official provider destinations, credential headers, no inferred free entitlement',async()=>{
 for(const [provider,url,body] of [
  ['groq','https://api.groq.com/openai/v1/models',{data:[{id:'m',context_length:10000}]}],
  ['gemini','https://generativelanguage.googleapis.com/v1beta/models?pageSize=100',{models:[{name:'models/m',supportedGenerationMethods:['generateContent'],inputTokenLimit:10000}],nextPageToken:'opaque'}],
  ['openrouter','https://openrouter.ai/api/v1/models',{data:[{id:'m',pricing:{prompt:'0',completion:'0'},supported_parameters:['tools'],architecture:{output_modalities:['text']}},{id:'m',pricing:{prompt:'1',completion:'0'}}]}]
 ]){
  const r=await discoverProviderCatalog({...config,provider,fetchImpl:async(actual,init)=>{
   assert.equal(actual,url);assert.equal(init.method,'GET');assert.equal(init.credentials,'omit');assert.equal(init.redirect,'error');
   assert.equal(provider==='gemini'?init.headers['x-goog-api-key']:init.headers.Authorization,provider==='gemini'?apiKey:'Bearer '+apiKey);
   return Response.json(body);
  }});
  assert.equal(r.models[0].id,'m');assert.equal(r.models[0].admitted,false);assert.equal(r.observedAt,clock());assert.equal(r.expiresAt,clock()+900000);assert.doesNotMatch(JSON.stringify(r),/SYNTHETIC_FIXTURE_KEY|opaque/);
  if(provider==='gemini')assert.equal(r.complete,false);
  if(provider==='openrouter')assert.equal(r.models[0].priceHint,'conflicting-duplicate');
  else assert.equal(r.models[0].priceHint,'unknown-or-nonzero');
 }
});
test('structured failures do not disclose body or retry automatically',async()=>{
 for(const [status,code] of [[401,'AUTHENTICATION'],[402,'PAYMENT_REQUIRED'],[403,'FORBIDDEN'],[404,'MODEL_OR_ENDPOINT_NOT_FOUND'],[429,'QUOTA'],[503,'UNAVAILABLE']]){
  let calls=0;await assert.rejects(discoverProviderCatalog({...config,fetchImpl:async()=>{calls++;return new Response(apiKey,{status})}}),e=>e.code===code&&!e.message.includes(apiKey));assert.equal(calls,1);
 }
 assert.equal(classifyProviderStatus(400),'REQUEST_REJECTED');assert.equal(retryAfterMillis('30',clock()),30000);assert.equal(retryAfterMillis('invalid',clock()),null);assert.equal(retryAfterMillis('0',clock()),null);
});
test('oversized response, malformed payload and cancellation are explicit',async()=>{
 await assert.rejects(discoverProviderCatalog({...config,fetchImpl:async()=>Response.json({data:[{id:'m',large:'x'.repeat(262144)}]})}),e=>e.code==='SIZE');
 await assert.rejects(discoverProviderCatalog({...config,fetchImpl:async()=>new Response('{"data":[],"data":[]}',{headers:{'Content-Type':'application/json'}})}),e=>e.code==='CATALOG_JSON');
 const c=new AbortController();c.abort();let calls=0;await assert.rejects(discoverProviderCatalog({...config,signal:c.signal,fetchImpl:async()=>{calls++;return Response.json({data:[]})}}),e=>e.code==='CANCELLED');assert.equal(calls,0);
});

test('catalog identifiers cannot echo credential canaries',async()=>{await assert.rejects(discoverProviderCatalog({...config,fetchImpl:async()=>Response.json({data:[{id:apiKey}]})}),e=>e.code==='CATALOG_RESPONSE');});

test('bounded account-filtered OpenRouter pagination, cross-page duplicate refusal hint',async()=>{
 const urls=[];const r=await discoverProviderCatalog({...config,provider:'openrouter',scope:'account',maxPages:3,fetchImpl:async(url,init)=>{
  urls.push(url);assert.equal(init.headers.Authorization,'Bearer '+apiKey);
  const u=new URL(url);assert.equal(u.pathname,'/api/v1/models/user');assert.equal(u.searchParams.get('limit'),'50');
  if(urls.length===1)return Response.json({data:Array.from({length:50},(_,i)=>({id:'model-'+i,pricing:{prompt:'0',completion:'0'}}))});
  assert.equal(u.searchParams.get('offset'),'50');return Response.json({data:[{id:'model-0',pricing:{prompt:'1',completion:'1'}},{id:'paid-model'}]});
 }});
 assert.equal(r.scope,'account-filtered');assert.equal(r.pages,2);assert.equal(r.complete,true);assert.equal(r.models.length,51);assert.equal(r.models[0].priceHint,'conflicting-duplicate');assert.equal(r.models.at(-1).id,'paid-model');assert.equal(urls.length,2);
});
test('Gemini and Claude cursors stay within exact provider endpoints',async()=>{
 for(const provider of ['gemini','anthropic']){
  const urls=[];const r=await discoverProviderCatalog({...config,provider,maxPages:3,fetchImpl:async(url,init)=>{
   urls.push(url);const u=new URL(url);assert.ok(!url.includes(apiKey));
   if(provider==='gemini'){assert.equal(u.origin,'https://generativelanguage.googleapis.com');assert.equal(u.searchParams.get('pageSize'),'100');if(urls.length===2)assert.equal(u.searchParams.get('pageToken'),'opaque+token/next');return Response.json(urls.length===1?{models:[{name:'models/one',supportedGenerationMethods:['generateContent']}],nextPageToken:'opaque+token/next'}:{models:[{name:'models/two',supportedGenerationMethods:['generateContent']}]});}
   assert.equal(u.origin,'https://api.anthropic.com');if(urls.length===2)assert.equal(u.searchParams.get('after_id'),'one');return Response.json(urls.length===1?{data:[{id:'one'}],has_more:true,last_id:'one'}:{data:[{id:'two'}],has_more:false,last_id:'two'});
  }});
  assert.equal(r.pages,2);assert.equal(r.complete,true);assert.deepEqual(r.models.map(x=>x.id),['one','two']);assert.doesNotMatch(JSON.stringify(r),/opaque\+token/);
 }
});
test('pagination cap returns partial; repeated or credential-echo cursor refuses without further contact',async()=>{
 let calls=0;const fetchImpl=async()=>{calls++;return Response.json({models:[{name:'models/one'}],nextPageToken:'same'});};
 const p=await discoverProviderCatalog({...config,provider:'gemini',maxPages:1,fetchImpl});assert.equal(p.complete,false);assert.equal(calls,1);
 calls=0;await assert.rejects(discoverProviderCatalog({...config,provider:'gemini',maxPages:3,fetchImpl}),e=>e.code==='CATALOG_PAGINATION');assert.equal(calls,2);
 calls=0;await assert.rejects(discoverProviderCatalog({...config,provider:'gemini',maxPages:3,fetchImpl:async()=>{calls++;return Response.json({models:[],nextPageToken:apiKey});}}),e=>e.code==='CATALOG_PAGINATION');assert.equal(calls,1);
});
