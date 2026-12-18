import test from 'node:test';
import assert from 'node:assert/strict';
import {admitPublicFree,freeCredentialBinding,providerCredentialBinding} from '../free-admission.js';
import {inferenceBackend,configuredModels,handleInference,inferenceContractId,resolveHostedCredential} from '../inference.js';
const env={SUTRA_PUBLIC_FREE_ONLY:'true',SUTRA_ENABLE_INFERENCE:'true',SUTRA_INFERENCE_BACKEND:'hosted',SUTRA_HOSTED_PROVIDER:'groq',SUTRA_MODELS:'fixture-model',SUTRA_PROVIDER_KEY:'SYNTHETIC_FIXTURE_KEY',SUTRA_CLIENT_HASH_SECRET:'x'.repeat(32),SUTRA_ALLOWED_ORIGIN:'https://sutra.test',SUTRA_MAX_OUTPUT_TOKENS:'512',SUTRA_MAX_DAILY_CALLS:'10',SUTRA_MAX_CLIENT_CALLS:'8',SUTRA_MAX_CONCURRENT:'1',SUTRA_QUOTA:{}};
async function fixture(now=Date.now()){
 const day=new Date(now).toISOString().slice(0,10),dayEnd=Date.parse(day+'T23:59:59.999Z');
 const expiresAt=Math.min(now+60000,dayEnd);
 if(expiresAt<=now)throw Error('FIXTURE_CLOCK');
 const p={profile:'sutra-public-free/v1',provider:'groq',model:'fixture-model',credentialBinding:await freeCredentialBinding(env,inferenceBackend(env),'fixture-model'),operatorApproved:true,entitlement:'operator-verified-free-tier',pricing:'zero-input-output-and-tool-fees',spendCap:'provider-enforced-zero',capabilities:['chat','tools','sse','usage'],checkedAt:now-100,expiresAt,remainingCalls:10,maxConcurrent:1,evidenceDigest:'a'.repeat(64)};
 return {p,config:{...env,SUTRA_FREE_ADMISSION:JSON.stringify(p)},now};
}
const admit=(e,n)=>admitPublicFree(e,inferenceBackend(e),configuredModels(e),n);
test('credential-backed binding is provider-keyed, deterministic and rotation-sensitive without client-hash-secret coupling',async()=>{
 const model='nvidia/nemotron-3.5-lightning-30b-a3b',a='nvapi-'+('a'.repeat(32)),b='nvapi-'+('b'.repeat(32));
 const one=await providerCredentialBinding('nvidia',model,a),same=await providerCredentialBinding('nvidia',model,a),rotated=await providerCredentialBinding('nvidia',model,b);
 assert.match(one,/^[a-f0-9]{64}$/);assert.equal(one,same);assert.notEqual(one,rotated);
 const backend={mode:'hosted',provider:'nvidia',credential:a};
 assert.equal(await freeCredentialBinding({...env,SUTRA_CLIENT_HASH_SECRET:undefined},backend,model),one);
});
test('explicit bounded policy, never exposes credential binding',async()=>{
 const {p,config,now}=await fixture();const r=await admit(config,now);
 assert.equal(r.model,p.model);assert.equal(r.qualification,'operator-attested');assert.equal(Object.hasOwn(r,'credentialBinding'),false);assert.doesNotMatch(JSON.stringify(r),/SYNTHETIC_FIXTURE_KEY/);
 for(const patch of [{operatorApproved:false},{entitlement:'unknown'},{pricing:'unknown'},{spendCap:'unknown'},{expiresAt:now},{checkedAt:now+1},{remainingCalls:9},{maxConcurrent:0},{capabilities:['chat']},{provider:'openai'},{model:'different'},{credentialBinding:'b'.repeat(64)},{extra:true}]){
  assert.equal(await admit({...config,SUTRA_FREE_ADMISSION:JSON.stringify({...p,...patch})},now),null,JSON.stringify(patch));
 }
 for(const patch of [{SUTRA_PROVIDER_KEY:'ROTATED_FIXTURE_KEY'},{SUTRA_MODELS:'fixture-model,other'},{SUTRA_FREE_ADMISSION:undefined},{SUTRA_PUBLIC_FREE_ONLY:'false'},{SUTRA_MAX_DAILY_CALLS:'11'}])assert.equal(await admit({...config,...patch},now),null);
});
test('missing, stale or wrong admission stops before quota or upstream; pin changes with evidence',async()=>{
 const {p,config}=await fixture();let quota=0,upstream=0;
 const guarded={...config,SUTRA_QUOTA:{idFromName(){quota++;throw Error('quota');}}};
 const req=headers=>new Request('https://sutra.test/api/v1/chat/completions',{method:'POST',headers:{Origin:'https://sutra.test','Content-Type':'application/json',...headers},body:'{}'});
 const fetchImpl=async()=>{upstream++;throw Error('upstream');};
 const pin=await inferenceContractId(config);
 for(const [e,headers,status] of [[guarded,{},503],[{...guarded,SUTRA_FREE_ADMISSION:undefined},{'X-Sutra-Public-Free':'v1'},503],[guarded,{'X-Sutra-Public-Free':'v1'},409],[guarded,{'X-Sutra-Public-Free':'v1','X-Sutra-Inference-Contract':pin},400]]){
  assert.equal((await handleInference(req(headers),e,{fetchImpl})).status,status);
 }
 assert.equal(quota,0);assert.equal(upstream,0);
 assert.notEqual(await inferenceContractId({...config,SUTRA_FREE_ADMISSION:JSON.stringify({...p,evidenceDigest:'b'.repeat(64)})}),pin);
});

test('generic free-tier expiry cannot carry an observed allowance across the UTC quota reset',async()=>{
 const now=Date.parse('2026-12-11T23:59:30Z');
 const {p}=await fixture(now);
 const config={...env,SUTRA_HOSTED_PROVIDER:'gemini',SUTRA_MODELS:'fixture-model'};
 const backend=inferenceBackend(config);
 const crossing={...p,provider:'gemini',credentialBinding:await freeCredentialBinding(config,backend,'fixture-model'),expiresAt:now+60000};
 assert.equal(await admit({...config,SUTRA_FREE_ADMISSION:JSON.stringify(crossing)},now),null);
});

test('verified Groq fallback evidence may cross UTC rollover but remains bounded to 60 days',async()=>{
 const checkedAt=Date.parse('2026-12-11T12:00:00Z');
 const {p,config}=await fixture(checkedAt);
 const record={...p,checkedAt,expiresAt:checkedAt+60*86400000};
 assert.ok(await admit({...config,SUTRA_FREE_ADMISSION:JSON.stringify(record)},checkedAt+59*86400000));
 assert.equal(await admit({...config,SUTRA_FREE_ADMISSION:JSON.stringify({...record,expiresAt:checkedAt+60*86400000+1})},checkedAt+1),null);
});

test('admitted free route sends only the exact model to its fixed endpoint and reports structured failures',async()=>{
 const {config}=await fixture();let reserved=0,released=0,contacts=0;
 const e={...config,SUTRA_QUOTA:{idFromName:x=>x,get:()=>({fetch:async(url,opts)=>{
  if(new URL(url).pathname==='/release'){released++;return Response.json({released:true});}
  reserved++;const body=JSON.parse(opts.body);assert.equal(body.outputTokens,512);
  return Response.json({allowed:true,lease:'00000000-0000-4000-8000-000000000111'});
 }})}};
 const pin=await inferenceContractId(e);
 const req=()=>new Request('https://sutra.test/api/v1/chat/completions',{method:'POST',headers:{Origin:'https://sutra.test','Content-Type':'application/json','X-Sutra-Public-Free':'v1','X-Sutra-Inference-Contract':pin},body:JSON.stringify({model:'fixture-model',stream:true,messages:[{role:'user',content:'synthetic'}],tools:[]})});
 for(const [status,expected,category] of [[401,503,'AUTHENTICATION'],[402,503,'PAYMENT_REQUIRED'],[403,503,'FORBIDDEN'],[404,503,'MODEL_OR_ENDPOINT_NOT_FOUND'],[429,429,'QUOTA'],[503,503,'UNAVAILABLE']]){
  const r=await handleInference(req(),e,{fetchImpl:async(url,opts)=>{
   contacts++;assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');assert.equal(opts.redirect,'manual');assert.equal(opts.headers.Authorization,'Bearer SYNTHETIC_FIXTURE_KEY');assert.equal(JSON.parse(opts.body).model,'fixture-model');return new Response('PRIVATE_FIXTURE_UPSTREAM_BODY',{status,headers:{'Retry-After':'30'}});
  }});
  assert.equal(r.status,expected);assert.equal(r.headers.get('X-Sutra-Provider-Error'),category);assert.doesNotMatch(await r.text(),/PRIVATE_FIXTURE_UPSTREAM_BODY|SYNTHETIC_FIXTURE_KEY/);
  assert.equal(r.headers.get('Retry-After'),status===429?'30':null);
 }
 assert.equal(contacts,6);assert.equal(reserved,6);assert.equal(released,6);
});

test('publisher OpenRouter admission additionally requires an exact :free model',async()=>{
 const {p,now}=await fixture();
 for(const model of ['fixture/model','fixture/model:free']){
  const config={...env,SUTRA_HOSTED_PROVIDER:'openrouter',SUTRA_MODELS:model};
  const record={...p,provider:'openrouter',model,credentialBinding:await freeCredentialBinding(config,inferenceBackend(config),model)};
  const result=await admit({...config,SUTRA_FREE_ADMISSION:JSON.stringify(record)},now);
  assert.equal(!!result,model.endsWith(':free'));
 }
});
test('publisher terminal success requires actual bounded usage; native Groq usage is normalized',async()=>{
 const {config}=await fixture();let contacts=0,released=0;
 const e={...config,SUTRA_QUOTA:{idFromName:x=>x,get:()=>({fetch:async(url)=>new URL(url).pathname==='/release'?(released++,Response.json({released:true})):Response.json({allowed:true,lease:'00000000-0000-4000-8000-000000000111'})})}};
 const pin=await inferenceContractId(e),req=()=>new Request('https://sutra.test/api/v1/chat/completions',{method:'POST',headers:{Origin:'https://sutra.test','Content-Type':'application/json','X-Sutra-Public-Free':'v1','X-Sutra-Inference-Contract':pin},body:JSON.stringify({model:'fixture-model',stream:true,messages:[{role:'user',content:'synthetic'}],tools:[]})});
 const frame=x=>'data: '+JSON.stringify(x)+'\n\n',usage={prompt_tokens:8,completion_tokens:4,total_tokens:12};
 for(const [extra,expected] of [[{x_groq:{usage}},true],[{usage},true],[{},false],[{usage:{prompt_tokens:8,completion_tokens:513,total_tokens:521}},false],[{usage,x_groq:{usage:{prompt_tokens:8,completion_tokens:5,total_tokens:13}}},false]]){
  const response=await handleInference(req(),e,{fetchImpl:async()=>{contacts++;return new Response(frame({choices:[{index:0,delta:{content:'answer'},finish_reason:null}]})+frame({choices:[{index:0,delta:{},finish_reason:'stop'}],...extra})+'data: [DONE]\n\n',{headers:{'Content-Type':'text/event-stream'}});}});
  const text=await response.text();assert.equal(text.includes('[DONE]'),expected);assert.equal(text.includes('INCOMPLETE_STREAM'),!expected);assert.doesNotMatch(text,/x_groq|SYNTHETIC_FIXTURE_KEY/);
  if(expected)assert.match(text,/"total_tokens":12/);
 }
 assert.equal(contacts,5);assert.equal(released,5);
});


test('Workers AI backend requires explicit Workers Free proof and reuses the bounded SSE pipeline',async()=>{
 const model='@cf/zai-org/glm-4.7-flash',calls=[];
 const base={
  SUTRA_PUBLIC_FREE_ONLY:'true',SUTRA_ENABLE_INFERENCE:'true',SUTRA_INFERENCE_BACKEND:'workers_ai',SUTRA_MODELS:model,
  SUTRA_CLIENT_HASH_SECRET:'w'.repeat(32),SUTRA_ALLOWED_ORIGIN:'https://sutra.test',SUTRA_MAX_OUTPUT_TOKENS:'256',
  SUTRA_MAX_DAILY_CALLS:'3',SUTRA_MAX_CLIENT_CALLS:'2',SUTRA_MAX_CONCURRENT:'1',
  AI:{run:async(selected,input)=>{
   calls.push({selected,input});
   const usage={prompt_tokens:7,completion_tokens:3,total_tokens:10};
   const text='data: '+JSON.stringify({choices:[{index:0,delta:{content:'worker answer'},finish_reason:null}]})+'\n\n'
    +'data: '+JSON.stringify({choices:[{index:0,delta:{},finish_reason:'stop'}],usage})+'\n\n'
    +'data: [DONE]\n\n';
   const bytes=new TextEncoder().encode(text);
   return new ReadableStream({start(controller){controller.enqueue(bytes);controller.close();}});
  }},
  SUTRA_QUOTA:{idFromName:x=>x,get:()=>({fetch:async(url)=>{
   return new URL(url).pathname==='/release'?Response.json({released:true}):Response.json({allowed:true,lease:'00000000-0000-4000-8000-000000000771'});
  }})}
 };
 const backend=inferenceBackend(base);assert.equal(backend.provider,'cloudflare_workers_ai');assert.equal(backend.mode,'workers_ai');
 const now=Date.now(),record={
  profile:'sutra-public-free/v1',provider:'cloudflare_workers_ai',model,
  credentialBinding:await freeCredentialBinding(base,backend,model),operatorApproved:true,
  entitlement:'operator-verified-workers-free-plan',pricing:'included-daily-free-allocation',spendCap:'provider-enforced-no-overage',
  capabilities:['chat','tools','sse','usage'],checkedAt:now-100,expiresAt:now+60000,remainingCalls:3,maxConcurrent:1,evidenceDigest:'c'.repeat(64)
 };
 const config={...base,SUTRA_FREE_ADMISSION:JSON.stringify(record)};
 assert.ok(await admit(config,now));
 for(const patch of [
  {entitlement:'operator-verified-free-tier'},{pricing:'zero-input-output-and-tool-fees'},{spendCap:'provider-enforced-zero'}
 ])assert.equal(await admit({...config,SUTRA_FREE_ADMISSION:JSON.stringify({...record,...patch})},now),null);
 const pin=await inferenceContractId(config);
 const request=new Request('https://sutra.test/api/v1/chat/completions',{method:'POST',headers:{
  Origin:'https://sutra.test','Content-Type':'application/json','X-Sutra-Public-Free':'v1','X-Sutra-Inference-Contract':pin
 },body:JSON.stringify({model,stream:true,messages:[{role:'user',content:'synthetic'}],tools:[]})});
 let externalFetches=0;
 const response=await handleInference(request,config,{fetchImpl:async()=>{externalFetches++;throw Error('Workers AI must use its binding');}});
 assert.equal(response.status,200);const body=await response.text();assert.match(body,/worker answer/);assert.match(body,/\[DONE\]/);
 assert.equal(externalFetches,0);assert.equal(calls.length,1);assert.equal(calls[0].selected,model);assert.equal(Object.hasOwn(calls[0].input,'model'),false);
 assert.equal(calls[0].input.stream,true);assert.equal(calls[0].input.max_completion_tokens,256);assert.deepEqual(calls[0].input.stream_options,{include_usage:true});
});


test('publisher NVIDIA admission is restricted to exact Build free endpoint models and proof class',async()=>{
 const now=Date.now(),models=['nvidia/nemotron-3.5-super-vl-120b-a12b','nvidia/nemotron-3.5-lightning-30b-a3b','nvidia/paid-or-unknown-model'];
 for(const model of models){
  const config={...env,SUTRA_HOSTED_PROVIDER:'nvidia',SUTRA_MODELS:model,SUTRA_MAX_DAILY_CALLS:'2',SUTRA_MAX_CLIENT_CALLS:'2'};
  const backend=inferenceBackend(config);assert.equal(backend?.provider,'nvidia');
  const record={profile:'sutra-public-free/v1',provider:'nvidia',model,credentialBinding:await freeCredentialBinding(config,backend,model),operatorApproved:true,
   entitlement:'nvidia-build-free-endpoint',pricing:'free-hosted-prototype-endpoint',spendCap:'provider-free-endpoint-no-paid-fallback',
   capabilities:['chat','tools','sse','usage'],checkedAt:now-100,expiresAt:now+60000,remainingCalls:2,maxConcurrent:1,evidenceDigest:'d'.repeat(64)};
  const admitted=await admit({...config,SUTRA_FREE_ADMISSION:JSON.stringify(record)},now);
  assert.equal(!!admitted,model==='nvidia/nemotron-3.5-super-vl-120b-a12b'||model==='nvidia/nemotron-3.5-lightning-30b-a3b');
  if(model.includes('super-vl'))for(const patch of [
   {entitlement:'operator-verified-free-tier'},{pricing:'zero-input-output-and-tool-fees'},{spendCap:'provider-enforced-zero'}
  ])assert.equal(await admit({...config,SUTRA_FREE_ADMISSION:JSON.stringify({...record,...patch})},now),null);
 }
});

test('NVIDIA hosted route stays fixed to integrate API and reuses bounded SSE usage pipeline',async()=>{
 const now=Date.now(),model='nvidia/nemotron-3.5-lightning-30b-a3b';
 const base={...env,SUTRA_HOSTED_PROVIDER:'nvidia',SUTRA_MODELS:model,SUTRA_MAX_DAILY_CALLS:'1',SUTRA_MAX_CLIENT_CALLS:'1',SUTRA_MAX_OUTPUT_TOKENS:'64'};
 const backend=inferenceBackend(base),record={profile:'sutra-public-free/v1',provider:'nvidia',model,credentialBinding:await freeCredentialBinding(base,backend,model),operatorApproved:true,
  entitlement:'nvidia-build-free-endpoint',pricing:'free-hosted-prototype-endpoint',spendCap:'provider-free-endpoint-no-paid-fallback',
  capabilities:['chat','tools','sse','usage'],checkedAt:now-100,expiresAt:now+60000,remainingCalls:1,maxConcurrent:1,evidenceDigest:'e'.repeat(64)};
 const e={...base,SUTRA_FREE_ADMISSION:JSON.stringify(record),SUTRA_QUOTA:{idFromName:x=>x,get:()=>({fetch:async url=>new URL(url).pathname==='/release'?Response.json({released:true}):Response.json({allowed:true,lease:'00000000-0000-4000-8000-000000000991'})})}};
 const pin=await inferenceContractId(e);let contacts=0;
 const req=new Request('https://sutra.test/api/v1/chat/completions',{method:'POST',headers:{Origin:'https://sutra.test','Content-Type':'application/json','X-Sutra-Public-Free':'v1','X-Sutra-Inference-Contract':pin},body:JSON.stringify({model,stream:true,messages:[{role:'user',content:'synthetic'}],tools:[]})});
 const usage={prompt_tokens:4,completion_tokens:2,total_tokens:6};
 const response=await handleInference(req,e,{fetchImpl:async(url,opts)=>{
  contacts++;assert.equal(url,'https://integrate.api.nvidia.com/v1/chat/completions');assert.equal(opts.headers.Authorization,'Bearer SYNTHETIC_FIXTURE_KEY');
  const outbound=JSON.parse(opts.body);assert.equal(outbound.model,model);assert.deepEqual(outbound.chat_template_kwargs,{enable_thinking:false});
  return new Response('data: '+JSON.stringify({choices:[{index:0,delta:{content:'nvidia answer'},finish_reason:null}]})+'\n\n'+'data: '+JSON.stringify({choices:[{index:0,delta:{},finish_reason:'stop'}],usage})+'\n\n'+'data: [DONE]\n\n',{headers:{'Content-Type':'text/event-stream'}});
 }});
 const text=await response.text();assert.equal(contacts,1);assert.match(text,/nvidia answer/);assert.match(text,/\[DONE\]/);assert.match(text,/"total_tokens":6/);
});

test('NVIDIA free endpoint evidence survives hourly and UTC rollover but is bounded to 60 days; credential rotation invalidates admission and contract',async()=>{
 const model='nvidia/nemotron-3.5-lightning-30b-a3b',checkedAt=Date.parse('2026-12-13T00:00:00Z');
 const config={...env,SUTRA_HOSTED_PROVIDER:'nvidia',SUTRA_MODELS:model,SUTRA_MAX_DAILY_CALLS:'10',SUTRA_MAX_CLIENT_CALLS:'4'};
 const record={profile:'sutra-public-free/v1',provider:'nvidia',model,credentialBinding:await freeCredentialBinding(config,inferenceBackend(config),model),operatorApproved:true,
  entitlement:'nvidia-build-free-endpoint',pricing:'free-hosted-prototype-endpoint',spendCap:'provider-free-endpoint-no-paid-fallback',
  capabilities:['chat','tools','sse','usage'],checkedAt,expiresAt:checkedAt+60*86400000,remainingCalls:10,maxConcurrent:1,evidenceDigest:'f'.repeat(64)};
 assert.ok(await admit({...config,SUTRA_FREE_ADMISSION:JSON.stringify(record)},checkedAt+59*86400000));
 assert.equal(await admit({...config,SUTRA_FREE_ADMISSION:JSON.stringify({...record,expiresAt:checkedAt+60*86400000+1})},checkedAt+1),null);
 const a={...config,SUTRA_FREE_ADMISSION:JSON.stringify(record)},b={...a,SUTRA_PROVIDER_KEY:'ROTATED_NVIDIA_FIXTURE_KEY'};
 assert.equal(await admit(b,checkedAt+10*86400000),null,'credential rotation must invalidate the existing NVIDIA admission');
 assert.notEqual(await inferenceContractId(a),await inferenceContractId(b));
});


test('sealed NVIDIA credential decrypts only in Worker memory and overrides retained rollback provider key',async()=>{
 const algorithm={name:'RSA-OAEP',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'};
 const pair=await crypto.subtle.generateKey(algorithm,false,['encrypt','decrypt']);
 const credential='nvapi-'+ 'A'.repeat(48);
 const encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'RSA-OAEP'},pair.publicKey,new TextEncoder().encode(credential)));
 const ciphertext=Buffer.from(encrypted).toString('base64'),model='nvidia/nemotron-3.5-lightning-30b-a3b',now=Date.now();
 const base={...env,SUTRA_HOSTED_PROVIDER:'nvidia',SUTRA_MODELS:model,SUTRA_PROVIDER_KEY:'LEGACY_GEMINI_ROLLBACK_KEY',
  SUTRA_NVIDIA_KEY_CIPHERTEXT:ciphertext,SUTRA_NVIDIA_DECRYPT_KEY:pair.privateKey,SUTRA_MAX_DAILY_CALLS:'1',SUTRA_MAX_CLIENT_CALLS:'1',SUTRA_MAX_OUTPUT_TOKENS:'64'};
 const backend=inferenceBackend(base);assert.equal(backend.provider,'nvidia');assert.equal(Object.hasOwn(backend,'credential'),false);
 assert.equal(await resolveHostedCredential(backend),credential);
 const record={profile:'sutra-public-free/v1',provider:'nvidia',model,credentialBinding:await freeCredentialBinding(base,backend,model),operatorApproved:true,
  entitlement:'nvidia-build-free-endpoint',pricing:'free-hosted-prototype-endpoint',spendCap:'provider-free-endpoint-no-paid-fallback',
  capabilities:['chat','tools','sse','usage'],checkedAt:now-100,expiresAt:now+60000,remainingCalls:1,maxConcurrent:1,evidenceDigest:'1'.repeat(64)};
 const e={...base,SUTRA_FREE_ADMISSION:JSON.stringify(record),SUTRA_QUOTA:{idFromName:x=>x,get:()=>({fetch:async url=>new URL(url).pathname==='/release'?Response.json({released:true}):Response.json({allowed:true,lease:'00000000-0000-4000-8000-000000000992'})})}};
 const pin=await inferenceContractId(e),usage={prompt_tokens:1,completion_tokens:1,total_tokens:2};let contacts=0;
 const request=new Request('https://sutra.test/api/v1/chat/completions',{method:'POST',headers:{Origin:'https://sutra.test','Content-Type':'application/json','X-Sutra-Public-Free':'v1','X-Sutra-Inference-Contract':pin},body:JSON.stringify({model,stream:true,messages:[{role:'user',content:'synthetic'}],tools:[]})});
 const response=await handleInference(request,e,{fetchImpl:async(url,opts)=>{
  contacts++;assert.equal(opts.headers.Authorization,'Bearer '+credential);assert.doesNotMatch(opts.headers.Authorization,/LEGACY_GEMINI/);
  return new Response('data: '+JSON.stringify({choices:[{index:0,delta:{content:'ok'},finish_reason:null}]})+'\n\n'+'data: '+JSON.stringify({choices:[{index:0,delta:{},finish_reason:'stop'}],usage})+'\n\n'+'data: [DONE]\n\n',{headers:{'Content-Type':'text/event-stream'}});
 }});
 assert.equal(response.status,200);assert.match(await response.text(),/\[DONE\]/);assert.equal(contacts,1);
 const wrong=await crypto.subtle.generateKey(algorithm,false,['encrypt','decrypt']);
 const broken=inferenceBackend({...base,SUTRA_NVIDIA_DECRYPT_KEY:wrong.privateKey});
 await assert.rejects(resolveHostedCredential(broken),/SEALED_CREDENTIAL/);
 await assert.rejects(inferenceContractId({...e,SUTRA_NVIDIA_DECRYPT_KEY:wrong.privateKey}),/SEALED_CREDENTIAL/);
});

test('browser and Worker agree at the 60-day NVIDIA-first pool boundary',async()=>{
 const {admitPublicStatus}=await import('../../../apps/sutra-v2/src/consumer/public-status.mjs');
 const checkedAt=Date.parse('2026-12-18T09:00:00Z'),expiresAt=checkedAt+60*86400000;
 const providers=[{provider:'nvidia',model:'nvidia/nemotron-3.5-lightning-30b-a3b'},{provider:'groq',model:'openai/gpt-oss-120b'}];
 const admissions=providers.map(x=>({...x,profile:'sutra-public-free/v1',qualification:'operator-attested',evidenceDigest:'f'.repeat(64),checkedAt,expiresAt,capabilities:['chat','tools','sse','usage']}));
 const status={inference:'configured',routerBase:'/api/v1',publisherFunded:true,byok:false,backend:'hosted_pool',provider:'publisher_pool',model:'sutra/public-pool',inferenceContractId:'a'.repeat(64),providers,publicIntegrated:{profile:'sutra-public-integrated/v1',qualification:'operator-attested-free-pool',routingPolicy:'nvidia-first-bounded-free/v3',providers,admissions,operationalHealth:providers.map(x=>({provider:x.provider,circuit:'closed',cooldownUntil:0,score:100})),comparisonRoute:{...providers[0],requestHeader:'X-Sutra-Publisher-Route',requestValue:'nvidia',fallback:false}}};
 assert.equal(admitPublicStatus(status,expiresAt-1),true);
 assert.equal(admitPublicStatus(status,expiresAt),false);
 admissions[1].expiresAt++;
 assert.equal(admitPublicStatus(status,checkedAt+1),false);
 assert.equal(admitPublicStatus({...status,backend:'hosted',provider:'groq',model:providers[1].model,publicFree:{...admissions[1],expiresAt}},checkedAt+1),false,'standalone browser Groq stays hourly');
});
