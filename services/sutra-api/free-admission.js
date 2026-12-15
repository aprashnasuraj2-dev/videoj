// Operator-attested, expiring admission record. This is not independent pricing,
// account, quota or provider-health verification. No upstream probes run here.
import {parseUniqueJson} from '../../packages/sutra-runtime/strict-json.js';
import {quotaLimits} from './quota.js';
const keys=['profile','provider','model','credentialBinding','operatorApproved','entitlement','pricing','spendCap','capabilities','checkedAt','expiresAt','remainingCalls','maxConcurrent','evidenceDigest'];
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const allowed=new Set(['gemini','groq','openrouter','cloudflare_workers_ai','nvidia']);
const nvidiaFreeEndpoints=new Set(['nvidia/nemotron-3.5-super-vl-120b-a12b','nvidia/nemotron-3.5-lightning-30b-a3b']);
const MAX_AGE=60*60*1000;
const GROQ_MAX_AGE=31*24*60*60*1000;
const NVIDIA_MAX_AGE=31*24*60*60*1000;
const caps=['chat','tools','sse','usage'];
// Credential-backed hosted routes use the provider credential itself as the
// HMAC key over a public, domain-separated provider/model message. The
// resulting 64-hex binding is non-reversible and changes on credential
// rotation without requiring a second secret to leave its owning environment.
export async function providerCredentialBinding(provider,model,credential){
 if(typeof provider!=='string'||!allowed.has(provider)||typeof model!=='string'||!model||typeof credential!=='string'||credential.length<8)throw Error('FREE_CONFIG');
 const enc=new TextEncoder(),key=await crypto.subtle.importKey('raw',enc.encode(credential),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const bytes=await crypto.subtle.sign('HMAC',key,enc.encode(JSON.stringify(['sutra-free-credential/v2',provider,model])));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
// Non-credential bindings (Workers AI identity and sealed NVIDIA ciphertext)
// retain the private client-hash-secret keyed v1 identity path.
export async function freeCredentialBinding(env,backend,model){
 if(!backend)throw Error('FREE_CONFIG');
 if(typeof backend.credential==='string')return providerCredentialBinding(backend.provider,model,backend.credential);
 const identity=typeof backend?.bindingIdentity==='string'?backend.bindingIdentity:backend?.provider==='nvidia'&&typeof backend?.credentialCiphertext==='string'?backend.credentialCiphertext:undefined;
 if(typeof identity!=='string'||identity.length<8||typeof env.SUTRA_CLIENT_HASH_SECRET!=='string'||env.SUTRA_CLIENT_HASH_SECRET.length<32)throw Error('FREE_CONFIG');
 const enc=new TextEncoder(),key=await crypto.subtle.importKey('raw',enc.encode(env.SUTRA_CLIENT_HASH_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const bytes=await crypto.subtle.sign('HMAC',key,enc.encode(JSON.stringify(['sutra-free-credential/v1',backend.provider,model,identity])));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function admitPublicFree(env,backend,models,now=Date.now(),onRefusal){
 try{
  if(env.SUTRA_PUBLIC_FREE_ONLY!=='true'||!['hosted','workers_ai'].includes(backend?.mode)||!allowed.has(backend.provider)||models.length!==1||!int(now,0,Number.MAX_SAFE_INTEGER)||typeof env.SUTRA_FREE_ADMISSION!=='string'||env.SUTRA_FREE_ADMISSION.length>4096)return null;
  // Do not admit a paid or automatic OpenRouter model under a free-only label.
  // The suffix is necessary but not sufficient evidence of free entitlement.
  if(backend.provider==='openrouter'&&!models[0].endsWith(':free'))return null;
  if(backend.provider==='nvidia'&&!nvidiaFreeEndpoints.has(models[0]))return null;
  const p=parseUniqueJson(env.SUTRA_FREE_ADMISSION,{maxChars:4096,maxDepth:8});
  if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==keys.length||keys.some(k=>!Object.hasOwn(p,k)))return null;
  const workersAi=backend.provider==='cloudflare_workers_ai',groq=backend.provider==='groq',nvidia=backend.provider==='nvidia';
  const proofOk=workersAi
   ?p.entitlement==='operator-verified-workers-free-plan'&&p.pricing==='included-daily-free-allocation'&&p.spendCap==='provider-enforced-no-overage'
   :nvidia
    ?p.entitlement==='nvidia-build-free-endpoint'&&p.pricing==='free-hosted-prototype-endpoint'&&p.spendCap==='provider-free-endpoint-no-paid-fallback'
    :p.entitlement==='operator-verified-free-tier'&&p.pricing==='zero-input-output-and-tool-fees'&&p.spendCap==='provider-enforced-zero';
  if(p.profile!=='sutra-public-free/v1'||p.provider!==backend.provider||p.model!==models[0]||!hex(p.credentialBinding)||p.operatorApproved!==true||!proofOk||!hex(p.evidenceDigest))return null;
  if(!Array.isArray(p.capabilities)||p.capabilities.length!==caps.length||caps.some((c,i)=>p.capabilities[i]!==c))return null;
  const age=nvidia?NVIDIA_MAX_AGE:groq?GROQ_MAX_AGE:MAX_AGE;
  if(!int(p.checkedAt,now-age,now)||!int(p.expiresAt,now+1,p.checkedAt+age)||!int(p.remainingCalls,1,1000)||!int(p.maxConcurrent,1,10))return null;
  // NVIDIA Build and an operator-verified Groq Free account may carry a
  // credential-bound attestation across UTC rollover for at most 31 days.
  // Other generic free-tier proofs remain same-day to minimize stale billing risk.
  if(!nvidia&&!groq&&new Date(p.checkedAt).toISOString().slice(0,10)!==new Date(p.expiresAt-1).toISOString().slice(0,10))return null;
  const limits=quotaLimits(env);
  if(!limits||limits.max>p.remainingCalls||limits.maxConcurrent>p.maxConcurrent)return null;
  // Every approval is bound to the exact credential identity in use. For a
  // sealed standalone NVIDIA route the ciphertext is the stable private
  // configuration identity; pooled routes bind the resolved provider key.
  if(p.credentialBinding!==await freeCredentialBinding(env,backend,models[0])){
   onRefusal?.('approval-mismatch');
   return null;
  }
  return Object.freeze({profile:p.profile,provider:p.provider,model:p.model,checkedAt:p.checkedAt,expiresAt:p.expiresAt,capabilities:Object.freeze([...caps]),qualification:'operator-attested',evidenceDigest:p.evidenceDigest});
 }catch{return null;}
}

// A publisher pool is not free merely because it is configured. Evaluate each
// exact physical route using the existing operator-attested free contract.
// A missing or expired route is excluded; it cannot be a fallback.
export async function admitPublicPool(env,backend,models,resolveCredential,now=Date.now(),onRefusal){
 if(backend?.mode!=='hosted_pool'||models.length!==1||models[0]!=='sutra/public-pool'||typeof resolveCredential!=='function'||typeof env.SUTRA_POOL_FREE_ADMISSION!=='string'||env.SUTRA_POOL_FREE_ADMISSION.length>8192)return Object.freeze([]);
 let records;try{records=parseUniqueJson(env.SUTRA_POOL_FREE_ADMISSION,{maxChars:8192,maxDepth:10});}catch{return Object.freeze([]);}
 if(!records||typeof records!=='object'||Array.isArray(records)||Object.keys(records).some(k=>!['nvidia','groq'].includes(k)))return Object.freeze([]);
 const admitted=[];
 for(const [i,route] of backend.routes.entries()){
  if(!Object.hasOwn(records,route.provider))continue;
  try{
   const credential=await resolveCredential(route.credentialRef,i);
   if(!credential)continue;
   const report=route.provider==='nvidia'?onRefusal:undefined;
   if(Number.isSafeInteger(records[route.provider]?.expiresAt)&&records[route.provider].expiresAt<=now)report?.('approval-expired');
   const proof=await admitPublicFree({...env,SUTRA_PUBLIC_FREE_ONLY:'true',SUTRA_FREE_ADMISSION:JSON.stringify(records[route.provider])},{...route,mode:'hosted',credential},[route.model],now,report);
   if(proof)admitted.push(proof);
  }catch{/* no secret, provider response or unqualified route is exposed */}
 }
 if(!admitted.some(x=>x.provider==='nvidia'))return Object.freeze([]);
 return Object.freeze(admitted);
}
