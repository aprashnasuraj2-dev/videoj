import test from 'node:test';
import assert from 'node:assert/strict';
import {admitPublicFree,freeCredentialBinding} from '../free-admission.js';
import {inferenceBackend,configuredModels,handleInference,inferenceContractId} from '../inference.js';
const env={SUTRA_PUBLIC_FREE_ONLY:'true',SUTRA_ENABLE_INFERENCE:'true',SUTRA_INFERENCE_BACKEND:'hosted',SUTRA_HOSTED_PROVIDER:'groq',SUTRA_MODELS:'fixture-model',SUTRA_PROVIDER_KEY:'SYNTHETIC_FIXTURE_KEY',SUTRA_CLIENT_HASH_SECRET:'x'.repeat(32),SUTRA_ALLOWED_ORIGIN:'https://sutra.test',SUTRA_MAX_OUTPUT_TOKENS:'512',SUTRA_MAX_DAILY_CALLS:'10',SUTRA_MAX_CLIENT_CALLS:'8',SUTRA_MAX_CONCURRENT:'1',SUTRA_QUOTA:{}};
async function fixture(now=Date.now()){
 const p={profile:'sutra-public-free/v1',provider:'groq',model:'fixture-model',credentialBinding:await freeCredentialBinding(env,inferenceBackend(env),'fixture-model'),operatorApproved:true,entitlement:'operator-verified-free-tier',pricing:'zero-input-output-and-tool-fees',spendCap:'provider-enforced-zero',capabilities:['chat','tools','sse','usage'],checkedAt:now-100,expiresAt:now+60000,remainingCalls:10,maxConcurrent:1,evidenceDigest:'a'.repeat(64)};
 return {p,config:{...env,SUTRA_FREE_ADMISSION:JSON.stringify(p)},now};
}
const admit=(e,n)=>admitPublicFree(e,inferenceBackend(e),configuredModels(e),n);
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

test('expiry cannot carry an observed allowance across the local UTC quota reset',async()=>{
 const now=Date.parse('2026-12-11T23:59:30Z');
 const {config}=await fixture(now);
 assert.equal(await admit(config,now),null);
});
