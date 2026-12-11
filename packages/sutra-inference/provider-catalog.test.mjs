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
