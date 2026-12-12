import test from 'node:test';import assert from 'node:assert/strict';
import {observeOwnerCatalog} from '../../qualify-provider-catalog.mjs';
const base={provider:'openrouter',key:'FIXTURE_CATALOG_KEY',authorizationRef:'owner-test',approved:true,clock:()=>100000};
test('owner catalog requires approval before any metadata contact',async()=>{
 let calls=0;const fetchImpl=async()=>{calls++;throw Error('unexpected')};
 for(const patch of [{approved:false},{provider:'custom'},{authorizationRef:'bad ref'},{provider:'otari',key:'code-not-an-inference-key'},{provider:'otari_eu',key:'otk_v1_global_FIXTURE'}])await assert.rejects(observeOwnerCatalog({...base,...patch,fetchImpl}));
 assert.equal(calls,0);
});
test('account-filtered catalog reports candidate hints, not admission or billing',async()=>{
 let calls=0;
 const r=await observeOwnerCatalog({...base,fetchImpl:async(url,init)=>{
  calls++;assert.equal(url,'https://openrouter.ai/api/v1/models/user?limit=50&offset=0');assert.equal(init.method,'GET');assert.equal(init.headers.Authorization,'Bearer '+base.key);assert.equal(init.redirect,'error');assert.equal(init.credentials,'omit');
  return Response.json({data:[{id:'example/model:free',pricing:{prompt:'0',completion:'0'},supported_parameters:['tools']},{id:'example/paid',pricing:{prompt:'1',completion:'2'},supported_parameters:['tools']},{id:'image-only',architecture:{output_modalities:['image']}},{id:'openrouter/free'},{id:'x'.repeat(121)}]});
 }});
 assert.equal(calls,1);assert.equal(r.status,'metadata-observed');assert.equal(r.complete,false);assert.equal(r.scope,'account-filtered');assert.equal(r.models.length,4);assert.equal(r.models.find(m=>m.id==='example/model:free').exactFreeSuffix,true);assert.equal(r.models.find(m=>m.id==='example/paid').candidateForProbe,true);assert.equal(r.models.find(m=>m.id==='image-only').candidateForProbe,false);assert.equal(r.models.find(m=>m.id==='openrouter/free').candidateForProbe,false);assert.doesNotMatch(JSON.stringify(r),/FIXTURE_CATALOG_KEY/);
});
test('Gemini catalog uses metadata header and native catalog only',async()=>{
 const r=await observeOwnerCatalog({...base,provider:'gemini',fetchImpl:async(url,init)=>{
  assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/models?pageSize=100');assert.equal(init.method,'GET');assert.equal(init.headers['x-goog-api-key'],base.key);assert.equal(init.headers.Authorization,undefined);
  return Response.json({models:[{name:'models/fixture-gemini',supportedGenerationMethods:['generateContent'],outputTokenLimit:2048}]});
 }});
 assert.equal(r.models[0].id,'fixture-gemini');assert.equal(r.models[0].candidateForProbe,true);assert.equal(r.models[0].exactFreeSuffix,false);assert.equal(r.models[0].outputLimit,2048);
});
