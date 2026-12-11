import test from 'node:test';import assert from 'node:assert/strict';import {admitPublicStatus} from './public-status.mjs';
test('public status requires exact recent operator-attested free route',()=>{
 const now=Date.now(),p={profile:'sutra-public-free/v1',provider:'groq',model:'fixture',checkedAt:now,expiresAt:now+60000,capabilities:['chat','tools','sse','usage'],qualification:'operator-attested',evidenceDigest:'a'.repeat(64)};
 const r={inference:'configured',routerBase:'/api/v1',publisherFunded:true,byok:false,backend:'hosted',provider:'groq',model:'fixture',inferenceContractId:'a'.repeat(64),publicFree:p};
 assert.equal(admitPublicStatus(r,now),true);
 for(const patch of [{publicFree:undefined},{backend:'self_hosted'},{model:'other'},{provider:'openai'},{inference:'disabled'},{publicFree:{...p,expiresAt:now}},{publicFree:{...p,capabilities:['chat']}},{publicFree:{...p,checkedAt:now+1}}])assert.equal(!!admitPublicStatus({...r,...patch},now),false);
});
