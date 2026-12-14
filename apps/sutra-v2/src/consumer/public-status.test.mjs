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


test('publisher-configured Groq and NVIDIA pool requires the exact routing policy contract',()=>{
 const now=Date.UTC(2026,11,13,12);
 const providers=[{provider:'groq',model:'openai/gpt-oss-120b'},{provider:'nvidia',model:'nvidia/nemotron-3.5-lightning-30b-a3b'}];
 const comparisonRoute={provider:'nvidia',model:providers[1].model,requestHeader:'X-Sutra-Publisher-Route',requestValue:'nvidia',fallback:false};
 const base={inference:'configured',routerBase:'/api/v1',publisherFunded:true,byok:false,backend:'hosted_pool',provider:'publisher_pool',model:'sutra/public-pool',inferenceContractId:'e'.repeat(64),providers};
 const legacy={...base,publicIntegrated:{profile:'sutra-public-integrated/v1',qualification:'publisher-configured',providers}};
 assert.equal(!!admitPublicStatus(legacy,now),false,'new frontend must refuse an older Worker that does not advertise routing semantics');
 const r={...base,publicIntegrated:{profile:'sutra-public-integrated/v1',qualification:'publisher-configured',routingPolicy:'chat-groq-first-tools-nvidia-first/v1',providers,comparisonRoute}};
 assert.equal(admitPublicStatus(r,now),true);
 assert.equal(r.publicFree,undefined);
 assert.equal(!!admitPublicStatus({...r,publicIntegrated:{...r.publicIntegrated,routingPolicy:'chat-groq-first/v0'}},now),false);
 assert.equal(!!admitPublicStatus({...r,providers:[providers[1],providers[0]],publicIntegrated:{...r.publicIntegrated,providers:[providers[1],providers[0]]}},now),false);
 assert.equal(!!admitPublicStatus({...r,publicIntegrated:{...r.publicIntegrated,comparisonRoute:{...comparisonRoute,fallback:true}}},now),false);
 assert.equal(!!admitPublicStatus({...r,publicIntegrated:{...r.publicIntegrated,comparisonRoute:{...comparisonRoute,model:'nvidia/other'}}},now),false);
 assert.equal(!!admitPublicStatus({...r,provider:'groq'},now),false);
});

 test('NVIDIA-first transition preserves exact route order and comparison identity',()=>{
 const now=Date.UTC(2026,11,14),providers=[{provider:'nvidia',model:'nvidia/test'},{provider:'groq',model:'groq/test'}];
 const comparisonRoute={provider:'nvidia',model:providers[0].model,requestHeader:'X-Sutra-Publisher-Route',requestValue:'nvidia',fallback:false};
 const r={inference:'configured',routerBase:'/api/v1',publisherFunded:true,byok:false,backend:'hosted_pool',provider:'publisher_pool',model:'sutra/public-pool',inferenceContractId:'e'.repeat(64),providers,publicIntegrated:{profile:'sutra-public-integrated/v1',qualification:'publisher-configured',routingPolicy:'nvidia-first-bounded/v2',providers,comparisonRoute}};
 assert.equal(admitPublicStatus(r,now),true);
 const reversed=[...providers].reverse();
 assert.equal(!!admitPublicStatus({...r,providers:reversed,publicIntegrated:{...r.publicIntegrated,providers:reversed}},now),false);
 assert.equal(!!admitPublicStatus({...r,publicIntegrated:{...r.publicIntegrated,comparisonRoute:{...comparisonRoute,model:providers[1].model}}},now),false);
 });

 test('strict pool requires exact current proof for every advertised physical route',()=>{
 const now=Date.UTC(2026,11,14),model='nvidia/nemotron-3.5-lightning-30b-a3b',providers=[{provider:'nvidia',model}],comparisonRoute={provider:'nvidia',model,requestHeader:'X-Sutra-Publisher-Route',requestValue:'nvidia',fallback:false};
 const proof={profile:'sutra-public-free/v1',provider:'nvidia',model,checkedAt:now,expiresAt:now+60000,capabilities:['chat','tools','sse','usage'],qualification:'operator-attested',evidenceDigest:'a'.repeat(64)};
 const integrated={profile:'sutra-public-integrated/v1',qualification:'operator-attested-free-pool',routingPolicy:'nvidia-first-bounded-free/v3',providers,admissions:[proof],comparisonRoute};
 const r={inference:'configured',routerBase:'/api/v1',publisherFunded:true,byok:false,backend:'hosted_pool',provider:'publisher_pool',model:'sutra/public-pool',inferenceContractId:'e'.repeat(64),providers,publicIntegrated:integrated};
 assert.equal(admitPublicStatus(r,now),true);assert.equal(admitPublicStatus(r,now+60001),false);assert.equal(admitPublicStatus({...r,publicIntegrated:{...integrated,admissions:[]}},now),false);
 });


test('operational provider health distinguishes admitted, degraded and all-routes cooldown',()=>{
 const now=Date.UTC(2026,11,14),modelN='nvidia/nemotron-3.5-lightning-30b-a3b',modelG='openai/gpt-oss-120b',providers=[{provider:'nvidia',model:modelN},{provider:'groq',model:modelG}],comparisonRoute={provider:'nvidia',model:modelN,requestHeader:'X-Sutra-Publisher-Route',requestValue:'nvidia',fallback:false};
 const proof=(provider,model)=>({profile:'sutra-public-free/v1',provider,model,checkedAt:now,expiresAt:now+60000,capabilities:['chat','tools','sse','usage'],qualification:'operator-attested',evidenceDigest:'a'.repeat(64)});
 const base={inference:'configured',routerBase:'/api/v1',publisherFunded:true,byok:false,backend:'hosted_pool',provider:'publisher_pool',model:'sutra/public-pool',inferenceContractId:'e'.repeat(64),providers,publicIntegrated:{profile:'sutra-public-integrated/v1',qualification:'operator-attested-free-pool',routingPolicy:'nvidia-first-bounded-free/v3',providers,admissions:[proof('nvidia',modelN),proof('groq',modelG)],comparisonRoute}};
 const health=(n,g)=>[{provider:'nvidia',circuit:n,cooldownUntil:n==='open'?now+30000:0,score:n==='open'?40:100},{provider:'groq',circuit:g,cooldownUntil:g==='open'?now+30000:0,score:g==='open'?40:100}];
 assert.equal(publicAvailabilityFromStatus(base,now),'admitted');
 assert.equal(publicAvailabilityFromStatus({...base,publicIntegrated:{...base.publicIntegrated,operationalHealth:health('open','closed')}},now),'degraded');
 assert.equal(publicAvailabilityFromStatus({...base,publicIntegrated:{...base.publicIntegrated,operationalHealth:health('open','open')}},now),'cooldown');
 assert.equal(publicAvailabilityFromStatus({...base,publicIntegrated:{...base.publicIntegrated,operationalHealth:[{provider:'evil',circuit:'closed',cooldownUntil:0,score:100}]}},now),'unqualified');
});
