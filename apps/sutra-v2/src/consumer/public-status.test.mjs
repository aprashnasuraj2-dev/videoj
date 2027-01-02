import test from 'node:test';import assert from 'node:assert/strict';import {admitPublicStatus,publicAvailabilityFromStatus,checkPublicAvailability,readPublicStatus} from './public-status.mjs';
test('public status requires exact recent operator-attested free route',()=>{
 const now=Date.UTC(2026,11,12,12),p={profile:'sutra-public-free/v1',provider:'groq',model:'fixture',checkedAt:now,expiresAt:now+60000,capabilities:['chat','tools','sse','usage'],qualification:'operator-attested',evidenceDigest:'a'.repeat(64)};
 const r={inference:'configured',routerBase:'/api/v1',publisherFunded:true,byok:false,backend:'hosted',provider:'groq',model:'fixture',inferenceContractId:'a'.repeat(64),publicFree:p};
 assert.equal(admitPublicStatus(r,now),true);
 for(const patch of [{publicFree:undefined},{backend:'self_hosted'},{model:'other'},{provider:'openai'},{inference:'disabled'},{publicFree:{...p,expiresAt:now}},{publicFree:{...p,capabilities:['chat']}},{publicFree:{...p,checkedAt:now+1}}])assert.equal(!!admitPublicStatus({...r,...patch},now),false);
});

test('public status mirrors exact free OpenRouter route and UTC quota-day boundary',()=>{
 const now=Date.UTC(2026,11,12,23,30),p={profile:'sutra-public-free/v1',provider:'openrouter',model:'vendor/model:free',checkedAt:now,expiresAt:now+60000,capabilities:['chat','tools','sse','usage'],qualification:'operator-attested',evidenceDigest:'a'.repeat(64)};
 const r={inference:'configured',routerBase:'/api/v1',publisherFunded:true,byok:false,backend:'hosted',provider:p.provider,model:p.model,inferenceContractId:'b'.repeat(64),publicFree:p};
 assert.equal(admitPublicStatus(r,now),true);
 for(const model of ['vendor/model','openrouter/auto','openrouter/free'])assert.equal(!!admitPublicStatus({...r,model,publicFree:{...p,model}},now),false);
 assert.equal(!!admitPublicStatus({...r,publicFree:{...p,expiresAt:now+1800001}},now),false);
 assert.equal(admitPublicStatus({...r,publicFree:{...p,expiresAt:now+1800000}},now),true);
});

test('disabled deployment, invalid response, and unreachable service are distinct',async()=>{
 const origin='https://sutra.example',response=value=>async(url,init)=>{assert.equal(url,origin+'/api/status');assert.equal(init.method,'GET');assert.equal(init.credentials,'omit');assert.equal(init.redirect,'error');return Response.json(value);};
 assert.equal(await checkPublicAvailability({origin,fetchImpl:response({inference:'disabled'})}),'disabled');
 assert.equal(await checkPublicAvailability({origin,fetchImpl:response({inference:'configured'})}),'unqualified');
 assert.equal(await checkPublicAvailability({origin,fetchImpl:async()=>new Response('no service',{status:503})}),'unreachable');
 await assert.rejects(readPublicStatus({origin,fetchImpl:async()=>new Promise(()=>{}),timeoutMs:10}),/PUBLIC_ROUTE_UNAVAILABLE/);
});


test('verified Workers AI public status admits only the exact @cf route',()=>{
 const now=Date.UTC(2026,11,12,12),model='@cf/zai-org/glm-4.7-flash';
 const p={profile:'sutra-public-free/v1',provider:'cloudflare_workers_ai',model,checkedAt:now,expiresAt:now+60000,capabilities:['chat','tools','sse','usage'],qualification:'operator-attested',evidenceDigest:'c'.repeat(64)};
 const r={inference:'configured',routerBase:'/api/v1',publisherFunded:true,byok:false,backend:'workers_ai',provider:p.provider,model,inferenceContractId:'d'.repeat(64),publicFree:p};
 assert.equal(admitPublicStatus(r,now),true);
 assert.equal(!!admitPublicStatus({...r,backend:'hosted'},now),false,'Workers AI provider cannot masquerade as a hosted credential route');
 assert.equal(!!admitPublicStatus({...r,model:'@cf/zai-org/glm-5.3',publicFree:{...p,model:'@cf/zai-org/glm-5.3'}},now),true,'plan/model eligibility is server admission evidence, not browser guesswork');
 assert.equal(!!admitPublicStatus({...r,model:'@evil/model',publicFree:{...p,model:'@evil/model'}},now),false);
});


test('public status admits durable NVIDIA hosted free endpoint evidence',()=>{
 const checkedAt=Date.UTC(2026,11,13),now=checkedAt+10*86400000,expiresAt=checkedAt+30*86400000,model='nvidia/nemotron-3.5-lightning-30b-a3b';
 const p={profile:'sutra-public-free/v1',provider:'nvidia',model,checkedAt,expiresAt,capabilities:['chat','tools','sse','usage'],qualification:'operator-attested',evidenceDigest:'f'.repeat(64)};
 const r={inference:'configured',routerBase:'/api/v1',publisherFunded:true,byok:false,backend:'hosted',provider:'nvidia',model,inferenceContractId:'f'.repeat(64),publicFree:p};
 assert.equal(admitPublicStatus(r,now),true);
 const groq={...p,provider:'groq',model:'fixture'};
 assert.equal(!!admitPublicStatus({...r,provider:'groq',model:'fixture',publicFree:groq},now),false);
 assert.equal(!!admitPublicStatus({...r,backend:'workers_ai'},now),false);
});


test('legacy publisher-configured hosted pool is refused because configuration is not free-entitlement evidence',()=>{
 const now=Date.UTC(2026,11,14),providers=[{provider:'groq',model:'openai/gpt-oss-120b'},{provider:'nvidia',model:'nvidia/nemotron-3.5-lightning-30b-a3b'}],comparisonRoute={provider:'nvidia',model:providers[1].model,requestHeader:'X-Sutra-Publisher-Route',requestValue:'nvidia',fallback:false};
 const r={inference:'configured',routerBase:'/api/v1',publisherFunded:true,byok:false,backend:'hosted_pool',provider:'publisher_pool',model:'sutra/public-pool',inferenceContractId:'e'.repeat(64),providers,publicIntegrated:{profile:'sutra-public-integrated/v1',qualification:'publisher-configured',routingPolicy:'chat-groq-first-tools-nvidia-first/v1',providers,comparisonRoute}};
 assert.equal(admitPublicStatus(r,now),false);assert.equal(publicAvailabilityFromStatus(r,now),'unqualified');
});

test('operational provider health distinguishes admitted, degraded and all-routes cooldown',()=>{
 const now=Date.UTC(2026,11,14),modelN='nvidia/nemotron-3.5-lightning-30b-a3b',modelG='openai/gpt-oss-120b',providers=[{provider:'nvidia',model:modelN},{provider:'groq',model:modelG}],comparisonRoute={provider:'nvidia',model:modelN,requestHeader:'X-Sutra-Publisher-Route',requestValue:'nvidia',fallback:false};
 const proof=(provider,model)=>({profile:'sutra-public-free/v1',provider,model,checkedAt:now,expiresAt:now+60000,capabilities:['chat','tools','sse','usage'],qualification:'operator-attested',evidenceDigest:'a'.repeat(64)});
 const base={inference:'configured',routerBase:'/api/v1',publisherFunded:true,byok:false,backend:'hosted_pool',provider:'publisher_pool',model:'sutra/public-pool',inferenceContractId:'e'.repeat(64),providers,publicIntegrated:{profile:'sutra-public-integrated/v1',qualification:'operator-attested-free-pool',routingPolicy:'nvidia-first-bounded-free/v3',providers,admissions:[proof('nvidia',modelN),proof('groq',modelG)],comparisonRoute}};
 const health=(n,g)=>[{provider:'nvidia',circuit:n,cooldownUntil:n==='open'?now+30000:0,score:n==='open'?40:100},{provider:'groq',circuit:g,cooldownUntil:g==='open'?now+30000:0,score:g==='open'?40:100}];
 assert.equal(publicAvailabilityFromStatus(base,now),'unqualified','configured pooled status without complete shared health is not admitted');
 assert.equal(publicAvailabilityFromStatus({...base,publicIntegrated:{...base.publicIntegrated,operationalHealth:health('closed','closed')}},now),'admitted');
 assert.equal(publicAvailabilityFromStatus({...base,publicIntegrated:{...base.publicIntegrated,operationalHealth:health('open','closed')}},now),'degraded');
 const durableGroq={...proof('groq',modelG),checkedAt:now-4*86400000,expiresAt:now+27*86400000};
 const withGroq=record=>({...base,publicIntegrated:{...base.publicIntegrated,operationalHealth:health('closed','closed'),admissions:[proof('nvidia',modelN),record]}});
 assert.equal(publicAvailabilityFromStatus(withGroq(durableGroq),now),'admitted','honors valid durable Groq evidence only inside the verified NVIDIA-first free pool');
 assert.equal(admitPublicStatus(withGroq({...durableGroq,expiresAt:durableGroq.checkedAt+60*86400000+1}),now),false,'rejects an attestation window longer than the Worker allows');
 assert.equal(admitPublicStatus(withGroq({...durableGroq,expiresAt:durableGroq.checkedAt+60*86400000}),now),true,'matches Worker 60-day boundary');
 assert.equal(admitPublicStatus(withGroq({...durableGroq,expiresAt:now}),now),false,'rejects expired evidence');
 assert.equal(admitPublicStatus(withGroq({...durableGroq,model:'another-model'}),now),false,'rejects evidence for a different route');
 const groqOnlyProviders=[providers[1]],groqOnly={...base,providers:groqOnlyProviders,publicIntegrated:{...base.publicIntegrated,providers:groqOnlyProviders,admissions:[proof('groq',modelG)],operationalHealth:[{provider:'groq',circuit:'closed',cooldownUntil:0,score:100}],comparisonRoute:undefined}};
 assert.equal(admitPublicStatus(groqOnly,now),false);assert.equal(publicAvailabilityFromStatus(groqOnly,now),'unqualified');
 assert.equal(publicAvailabilityFromStatus({...base,publicIntegrated:{...base.publicIntegrated,operationalHealth:health('open','open')}},now),'cooldown');
 assert.equal(publicAvailabilityFromStatus({...base,publicIntegrated:{...base.publicIntegrated,operationalHealth:[{provider:'evil',circuit:'closed',cooldownUntil:0,score:100}]}},now),'unqualified');
});


test('temporary provider-health failure stays distinct from disabled and unqualified',()=>{
 const now=Date.UTC(2026,11,14);
 assert.equal(publicAvailabilityFromStatus({inference:'disabled',inferenceReason:'provider-health-unavailable'},now),'health-unavailable');
 assert.equal(publicAvailabilityFromStatus({inference:'disabled'},now),'disabled');
 assert.equal(publicAvailabilityFromStatus({inference:'configured'},now),'unqualified');
});
test('developer configuration issues give visitors safe next steps',()=>{
 for(const inferenceReason of ['approval-expired','approval-mismatch','approval-required']){
  assert.equal(publicAvailabilityFromStatus({inference:'disabled',inferenceReason}),'setup-required');
 }
 assert.equal(publicAvailabilityFromStatus({inference:'disabled',inferenceReason:'unknown'}),'disabled');
});


test('default run admission accepts a cold status read beyond 5s but fails closed at 15s',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const origin='https://sutra.example';let started;
 const delayed=readPublicStatus({origin,fetchImpl:async()=>{started=true;await new Promise(resolve=>setTimeout(resolve,6000));return Response.json({inference:'configured'});}});
 await Promise.resolve();assert.equal(started,true);t.mock.timers.tick(6000);
 assert.deepEqual(await delayed,{inference:'configured'});
 let signal;const stalled=readPublicStatus({origin,fetchImpl:async(_url,init)=>{signal=init.signal;return new Promise(()=>{});}});
 await Promise.resolve();const rejection=assert.rejects(stalled,/PUBLIC_ROUTE_UNAVAILABLE/);
 t.mock.timers.tick(14999);assert.equal(signal.aborted,false);t.mock.timers.tick(1);await rejection;assert.equal(signal.aborted,true);
});
