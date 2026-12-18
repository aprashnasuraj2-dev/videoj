import {plain,InferenceError,readSse,makeAccumulator,abortable,MAX_SSE_BYTES} from '../../packages/sutra-inference/protocol.js';
import {checkSchema,validateData} from '../../packages/sutra-runtime/vendor/nsdeploy/actions.js';
import {parseUniqueJson} from '../../packages/sutra-runtime/strict-json.js';
import {quotaLimits,sourceQuotaLimits,providerAttemptLimits,MAX_INPUT_BYTES,admissionWindow,ADMISSION_MS,MAX_STREAM_TOTAL_TIMEOUT_MS} from './quota.js';
import {routeOrder} from './provider-health.js';
import {readQuotaReply} from './quota-transport.js';
import {admitPublicFree,admitPublicPool} from './free-admission.js';
import {classifyProviderStatus,retryAfterMillis} from '../../packages/sutra-inference/provider-errors.js';
import {groqUsageChunk} from '../../packages/sutra-inference/groq-usage.js';
export const UPSTREAM='https://api.openai.com/v1/chat/completions';
// Operator-selected exact routes. No client-directed endpoint or fallback.
const HOSTED_PROFILES=Object.freeze({
 openai:Object.freeze({url:UPSTREAM,tokenField:'max_completion_tokens'}),
 gemini:Object.freeze({url:'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',tokenField:'max_tokens'}),
 groq:Object.freeze({url:'https://api.groq.com/openai/v1/chat/completions',tokenField:'max_tokens'}),
 openrouter:Object.freeze({url:'https://openrouter.ai/api/v1/chat/completions',tokenField:'max_tokens'}),
 nvidia:Object.freeze({url:'https://integrate.api.nvidia.com/v1/chat/completions',tokenField:'max_tokens'})
});
const WORKERS_AI_PROVIDER='cloudflare_workers_ai';
export const PUBLISHER_POOL_MODEL='sutra/public-pool';
const PUBLISHER_POOL_DEFAULTS=Object.freeze({groq:'openai/gpt-oss-120b',nvidia:'nvidia/nemotron-3.5-lightning-30b-a3b'});
export const PUBLISHER_POOL_ROUTING_POLICY='nvidia-first-bounded-free/v3';
const PUBLISHER_POOL_COMPARISON_PROVIDER='nvidia';
// Bounded by operator ceiling; fixed comparisons reserve the same cap for both arms.
export function publisherOutputBudget(body,ceiling,pinned=false){
 if(!Number.isSafeInteger(ceiling)||ceiling<64||ceiling>1024)throw Error('OUTPUT_BUDGET');
 const needsTools=body.tools.length>0||body.messages.some(m=>m.role==='tool');
 return Math.min(ceiling,pinned||needsTools?768:512);
}
export async function clientKeyForRequest(request,secretValue,day=new Date().toISOString().slice(0,10)){
 if(typeof secretValue!=='string'||secretValue.length<32)throw Error('CLIENT_KEY_CONFIG');
 const secret=await crypto.subtle.importKey('raw',new TextEncoder().encode(secretValue),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const identity=`${day}:${(request.headers.get('CF-Connecting-IP')??'unknown').slice(0,64)}`;
 const signature=await crypto.subtle.sign('HMAC',secret,new TextEncoder().encode(identity));
 return Array.from(new Uint8Array(signature),b=>b.toString(16).padStart(2,'0')).join('');
}
const validNvidiaDecryptKey=key=>!!key&&typeof key==='object'&&key.type==='private'&&key.algorithm?.name==='RSA-OAEP'&&Array.isArray(key.usages)&&key.usages.includes('decrypt');
const sealedCipherPattern=/^[A-Za-z0-9+/]{160,1024}={0,2}$/;
const decodeBase64=value=>{
 try{const raw=atob(value),out=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out;}catch{throw Error('SEALED_CREDENTIAL');}
};
export async function resolveCredentialReference(reference){
 let credential;
 if(typeof reference==='string')credential=reference;
 else if(reference&&typeof reference==='object'&&typeof reference.get==='function')credential=await reference.get();
 else throw Error('CREDENTIAL_CONFIG');
 if(typeof credential!=='string'||credential.length<8||credential.length>4096||/[\x00-\x20\x7f]/.test(credential))throw Error('CREDENTIAL_CONFIG');
 return credential;
}
// A missing optional binding must never take the primary offline. Use the same
// per-request snapshot for the contract, free-route checks and provider dispatch.
export function resolvePoolCredentials(backend){
 return Promise.all(backend.routes.map(async route=>{
  try{return await resolveCredentialReference(route.credentialRef);}
  catch(e){if(route.provider==='groq')return null;throw e;}
 }));
}
export async function resolveHostedCredential(backend){
 if(backend?.mode!=='hosted')return null;
 if(typeof backend.credential==='string'&&backend.credential.length>=8)return backend.credential;
 if(backend.provider!=='nvidia'||!sealedCipherPattern.test(backend.credentialCiphertext??'')||!validNvidiaDecryptKey(backend.decryptKey))throw Error('SEALED_CREDENTIAL');
 let bytes;
 try{bytes=await crypto.subtle.decrypt({name:'RSA-OAEP'},backend.decryptKey,decodeBase64(backend.credentialCiphertext));}catch{throw Error('SEALED_CREDENTIAL');}
 let credential;try{credential=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw Error('SEALED_CREDENTIAL');}
 if(!/^nvapi-[A-Za-z0-9_-]{20,256}$/.test(credential))throw Error('SEALED_CREDENTIAL');
 return credential;
}
// No inference backend is selected implicitly. The self-hosted mode requires a
// private authenticated HTTPS gateway; never forward to caller-supplied URLs.
export function inferenceBackend(env={}){
 const mode=env.SUTRA_INFERENCE_BACKEND;
 if(mode==='hosted_pool'){
  if(env.SUTRA_SELF_HOSTED_UPSTREAM_URL!==undefined||env.SUTRA_SELF_HOSTED_TOKEN!==undefined)return null;
  const models=configuredModels(env);
  if(models.length!==1||models[0]!==PUBLISHER_POOL_MODEL)return null;
  const routeModel=(value,fallback)=>typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,99}$/.test(value)?value:fallback;
  const referenceConfigured=ref=>typeof ref==='string'&&ref.length>=8||!!ref&&typeof ref==='object'&&typeof ref.get==='function';
  const nvidia={provider:'nvidia',model:routeModel(env.SUTRA_NVIDIA_MODEL,PUBLISHER_POOL_DEFAULTS.nvidia),credentialRef:env.SUTRA_PROVIDER_KEY_NVIDIA,...HOSTED_PROFILES.nvidia};
  const groq={provider:'groq',model:routeModel(env.SUTRA_GROQ_MODEL,PUBLISHER_POOL_DEFAULTS.groq),credentialRef:env.SUTRA_PROVIDER_KEY_GROQ,...HOSTED_PROFILES.groq};
  if(!referenceConfigured(nvidia.credentialRef))return null;
  const routes=[nvidia,...(referenceConfigured(groq.credentialRef)?[groq]:[])];
  return Object.freeze({mode,provider:'publisher_pool',tokenField:'max_tokens',routes:Object.freeze(routes.map(Object.freeze))});
 }
 if(mode==='workers_ai'){
  if(env.SUTRA_SELF_HOSTED_UPSTREAM_URL!==undefined||env.SUTRA_SELF_HOSTED_TOKEN!==undefined||env.SUTRA_HOSTED_PROVIDER!==undefined)return null;
  const models=configuredModels(env);
  if(models.length!==1||!models[0].startsWith('@cf/')||!env.AI||typeof env.AI.run!=='function')return null;
  return Object.freeze({mode,provider:WORKERS_AI_PROVIDER,tokenField:'max_completion_tokens',bindingIdentity:'workers-ai-binding-v1',run:env.AI.run.bind(env.AI)});
 }
 if(mode==='hosted'){
  if(env.SUTRA_SELF_HOSTED_UPSTREAM_URL!==undefined)return null;
  const provider=env.SUTRA_HOSTED_PROVIDER===undefined?'openai':env.SUTRA_HOSTED_PROVIDER;
  if(typeof provider!=='string'||!Object.hasOwn(HOSTED_PROFILES,provider))return null;
  if(provider==='openrouter'&&configuredModels(env).some(m=>['openrouter/auto','openrouter/free'].includes(m)))return null;
  if(provider==='nvidia'&&typeof env.SUTRA_NVIDIA_KEY_CIPHERTEXT==='string'&&sealedCipherPattern.test(env.SUTRA_NVIDIA_KEY_CIPHERTEXT)&&validNvidiaDecryptKey(env.SUTRA_NVIDIA_DECRYPT_KEY)){
   return Object.freeze({mode,provider,...HOSTED_PROFILES[provider],credentialCiphertext:env.SUTRA_NVIDIA_KEY_CIPHERTEXT,decryptKey:env.SUTRA_NVIDIA_DECRYPT_KEY});
  }
  return typeof env.SUTRA_PROVIDER_KEY==='string'&&env.SUTRA_PROVIDER_KEY.length>=8
   ?Object.freeze({mode,provider,...HOSTED_PROFILES[provider],credential:env.SUTRA_PROVIDER_KEY}):null;
 }
 if(mode!=='self_hosted'||env.SUTRA_HOSTED_PROVIDER!==undefined)return null;
 if(typeof env.SUTRA_SELF_HOSTED_UPSTREAM_URL!=='string'||typeof env.SUTRA_SELF_HOSTED_TOKEN!=='string'||env.SUTRA_SELF_HOSTED_TOKEN.length<32)return null;
 let url;try{url=new URL(env.SUTRA_SELF_HOSTED_UPSTREAM_URL);}catch{return null;}
 const host=url.hostname;
 const labels=host.split('.');
 if(url.protocol!=='https:'||url.port||url.username||url.password||url.search||url.hash||url.pathname!=='/v1/chat/completions'||url.href!==env.SUTRA_SELF_HOSTED_UPSTREAM_URL||
  !/^[a-z0-9.-]+$/.test(host)||labels.length<2||labels.some(label=>!label||label.startsWith('-')||label.endsWith('-'))||
  /^(?:[0-9.]+|localhost)$/i.test(host)||['local','localhost','internal','invalid'].includes(labels.at(-1)))return null;
 return Object.freeze({mode,provider:'self_hosted',tokenField:'max_tokens',url:url.href,credential:env.SUTRA_SELF_HOSTED_TOKEN});
}

// Match the media type, not a prefix such as application/jsonp.
export const isJsonRequest=request=>/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')??'');
const error=(code,status)=>Response.json({error:{code,message:'Inference is unavailable or stopped; no complete result is claimed.'}},{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function readJson(request,max=32768){
 request.signal.throwIfAborted();
 if(!Number.isSafeInteger(max)||max<1||max>32768)throw Error('size');
 const reader=request.body?.getReader();if(!reader)throw Error('body');
 const data=new Uint8Array(max);let total=0,empty=0,chunks=0;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5000);const cancel=()=>controller.abort();
 request.signal.addEventListener('abort',cancel,{once:true});if(request.signal.aborted)cancel();
 try{
  for(;;){
   controller.signal.throwIfAborted();
   const {value,done}=await abortable(reader.read(),controller.signal);
   controller.signal.throwIfAborted();
   if(done)break;
   if(!(value instanceof Uint8Array)||value.byteLength>max-total||!value.byteLength&&++empty>256)throw Error('size');
   if(++chunks%1024===0){await new Promise(resolve=>setTimeout(resolve,0));controller.signal.throwIfAborted();}
   if(!value.byteLength)continue;
   data.set(value,total);total+=value.byteLength;
  }
  return parseUniqueJson(new TextDecoder('utf-8',{fatal:true}).decode(data.subarray(0,total)),{maxChars:max,maxDepth:32});
 }finally{
  clearTimeout(timer);request.signal.removeEventListener('abort',cancel);
  try{void Promise.resolve(reader.cancel()).catch(()=>{});}catch{}
  try{reader.releaseLock();}catch{}
 }
}
function validPayload(body,models){
 if(!plain(body)||Object.keys(body).some(k=>!['model','messages','tools','tool_choice','stream'].includes(k))||!models.includes(body.model)||body.stream!==true||!Array.isArray(body.messages)||body.messages.length<1||body.messages.length>32)throw Error();
 const tools=body.tools===undefined?[]:body.tools;if(!Array.isArray(tools)||tools.length>16)throw Error();
 if(body.tool_choice!==undefined&&(body.tool_choice!=='auto'||!tools.length))throw Error();
 const toolByName=new Map();
 for(const tool of tools){
  if(!plain(tool)||Object.keys(tool).some(k=>!['type','function'].includes(k))||tool.type!=='function'||!plain(tool.function)||Object.keys(tool.function).some(k=>!['name','description','parameters'].includes(k))||!/^\w{1,100}$/.test(tool.function.name??'')||typeof tool.function.description!=='string'||tool.function.description.length>2000||toolByName.has(tool.function.name))throw Error();
  checkSchema(tool.function.parameters);if(tool.function.parameters.type!=='object'||tool.function.parameters.additionalProperties!==false)throw Error();
  toolByName.set(tool.function.name,tool.function.parameters);
 }
 let chars=0,user=false;const seenCalls=new Set(),pending=new Map();
 for(const message of body.messages){
  if(!plain(message)||!['system','user','assistant','tool'].includes(message.role)||Object.keys(message).some(k=>!['role','content','tool_calls','tool_call_id','name'].includes(k)))throw Error();
  if(typeof message.content!=='string'&&!(message.role==='assistant'&&message.content===null))throw Error();
  chars+=(message.content??'').length;if(chars>24000)throw Error();if(message.role==='user')user=true;
  if(message.role==='tool'){
   if(message.tool_calls!==undefined||typeof message.tool_call_id!=='string'||!pending.has(message.tool_call_id)||message.name!==pending.get(message.tool_call_id))throw Error();
   pending.delete(message.tool_call_id);continue;
  }
  if(message.tool_call_id!==undefined||message.name!==undefined||pending.size)throw Error();
  if(message.tool_calls!==undefined){
   if(message.role!=='assistant'||!Array.isArray(message.tool_calls)||!message.tool_calls.length||message.tool_calls.length>8)throw Error();
   for(const call of message.tool_calls){
    if(!plain(call)||Object.keys(call).some(k=>!['id','type','function'].includes(k))||call.type!=='function'||typeof call.id!=='string'||!call.id||call.id.length>100||seenCalls.has(call.id)||!plain(call.function)||Object.keys(call.function).some(k=>!['name','arguments'].includes(k))||!/^\w{1,100}$/.test(call.function.name??'')||typeof call.function.arguments!=='string'||call.function.arguments.length>8000)throw Error();
    const schema=toolByName.get(call.function.name);if(!schema)throw Error();
    let args;try{args=parseUniqueJson(call.function.arguments,{maxChars:8000,maxDepth:16});validateData(schema,args);}catch{throw Error();}
    seenCalls.add(call.id);pending.set(call.id,call.function.name);
   }
  }
 }
 if(!user||pending.size)throw Error();
 return {model:body.model,messages:body.messages,tools,stream:true};
}
const modelPattern=/^(?:[A-Za-z0-9][A-Za-z0-9._:/-]{0,99}|@cf\/[A-Za-z0-9][A-Za-z0-9._/-]{0,94})$/;
export function configuredModels(env={}){
 if(typeof env.SUTRA_MODELS!=='string')return [];
 const models=env.SUTRA_MODELS.split(',').map(s=>s.trim());
 return models.length<=3&&new Set(models).size===models.length&&models.every(m=>modelPattern.test(m)&&m!=='mock-1')?models:[];
}
export function streamTimeouts(env={}){
 const total=Number(env.SUTRA_TOTAL_TIMEOUT_MS??30000),ttft=Number(env.SUTRA_TTFT_TIMEOUT_MS??15000),idle=Number(env.SUTRA_INTER_TOKEN_TIMEOUT_MS??12000);
 return Number.isInteger(total)&&total>=5000&&total<=MAX_STREAM_TOTAL_TIMEOUT_MS&&Number.isInteger(ttft)&&ttft>=1000&&ttft<total&&Number.isInteger(idle)&&idle>=1000&&idle<total?Object.freeze({total,ttft,idle}):null;
}
export function inferenceStatus(env={}){
 const concurrent=Number(env.SUTRA_MAX_CONCURRENT);
 const sourceQuotaRequested=env.SUTRA_MAX_DAILY_SOURCE_READS!==undefined||env.SUTRA_MAX_CLIENT_SOURCE_READS!==undefined;
 return (!sourceQuotaRequested||!!sourceQuotaLimits(env))&& typeof env.SUTRA_ALLOWED_ORIGIN==='string'&&/^https:\/\/[^/]+$/.test(env.SUTRA_ALLOWED_ORIGIN)&&
  Number.isInteger(Number(env.SUTRA_MAX_OUTPUT_TOKENS))&&Number(env.SUTRA_MAX_OUTPUT_TOKENS)>=64&&Number(env.SUTRA_MAX_OUTPUT_TOKENS)<=1024&&
  Number.isInteger(concurrent)&&concurrent>=1&&concurrent<=10&&!!quotaLimits(env)&&!!streamTimeouts(env)&&(!inferenceBackend(env)||inferenceBackend(env).mode!=='hosted_pool'||!!providerAttemptLimits(env))&&
  configuredModels(env).length>0&&env.SUTRA_ENABLE_INFERENCE==='true'&&
  !!inferenceBackend(env)&&
  typeof env.SUTRA_CLIENT_HASH_SECRET==='string'&&env.SUTRA_CLIENT_HASH_SECRET.length>=32&&!!env.SUTRA_QUOTA&&typeof env.SUTRA_MODELS==='string';
}
// Public, opaque configuration version; NOT a credential, model attestation or consent token.
// Domain-separated from daily client HMACs. No question, client identifier or raw secret leaves this function.
export async function inferenceContractId(env={},snapshot={backend:inferenceBackend(env),models:configuredModels(env),maxOutput:Number(env.SUTRA_MAX_OUTPUT_TOKENS)}){
 const {backend,models,maxOutput,poolCredentials}=snapshot;
 if(!backend||typeof env.SUTRA_CLIENT_HASH_SECRET!=='string'||env.SUTRA_CLIENT_HASH_SECRET.length<32)throw Error('CONTRACT_CONFIG');
 const enc=new TextEncoder(),key=await crypto.subtle.importKey('raw',enc.encode(env.SUTRA_CLIENT_HASH_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const resolved=backend.mode==='hosted_pool'?(poolCredentials??await resolvePoolCredentials(backend)):null;
 const credentialIdentity=backend.mode==='hosted'?await resolveHostedCredential(backend):backend.mode==='hosted_pool'?backend.routes.map((r,i)=>[r.provider,r.model,resolved[i]]):backend.mode==='self_hosted'?backend.credential:backend.bindingIdentity??null;
 const destinations=backend.mode==='hosted_pool'?backend.routes.map(r=>[r.provider,r.model,r.url,r.tokenField]):[backend.provider,backend.url??null,backend.tokenField];
 const message=JSON.stringify(['sutra-inference-contract-v8',env.SUTRA_PUBLIC_FREE_ONLY??null,env.SUTRA_FREE_ADMISSION??null,env.SUTRA_POOL_FREE_ADMISSION??null,backend.mode,backend.mode==='hosted_pool'?[PUBLISHER_POOL_ROUTING_POLICY,PUBLISHER_POOL_COMPARISON_PROVIDER]:null,destinations,credentialIdentity,models,maxOutput,env.SUTRA_ALLOWED_ORIGIN,quotaLimits(env),providerAttemptLimits(env),streamTimeouts(env),sourceQuotaLimits(env),[env.SUTRA_CONTENT_MODE,env.SUTRA_CONTENT_VERSION,env.SUTRA_CATALOG_SHA256,env.SUTRA_TRANSCRIPT_SHA256]]);
 const signature=await crypto.subtle.sign('HMAC',key,enc.encode(message));
 return Array.from(new Uint8Array(signature),b=>b.toString(16).padStart(2,'0')).join('');
}
const intReview=n=>Number.isSafeInteger(n)&&n>=64&&n<=512;
export async function handleInference(request,env,{fetchImpl=fetch,trustedReview=null}={}){
 if(request.method!=='POST')return error('METHOD',405);
 if(request.signal.aborted)return error('CANCELLED',499);
 if(!inferenceStatus(env))return error('DISABLED',503);
 const origin=new URL(request.url).origin;if(request.headers.get('Origin')!==origin||origin!==env.SUTRA_ALLOWED_ORIGIN||request.headers.has('Authorization')||!isJsonRequest(request))return error('ORIGIN_OR_HEADERS',403);
 const models=configuredModels(env),backend=inferenceBackend(env);const maxOutput=Number(env.SUTRA_MAX_OUTPUT_TOKENS);
 if(!models.length||models.length>3||models.some(m=>!m||m.length>100)||!Number.isInteger(maxOutput)||maxOutput<64||maxOutput>1024)return error('CONFIG',503);
 const notify=entry=>{if(trustedReview?.onDiagnostic)try{trustedReview.onDiagnostic(entry);}catch{/* diagnostics are never on the critical path */}};
 const requestedPublisherRoute=request.headers.get('X-Sutra-Publisher-Route');
 let pinnedPoolRoute=null;
 if(requestedPublisherRoute!==null){
  if(backend?.mode!=='hosted_pool'||requestedPublisherRoute!==PUBLISHER_POOL_COMPARISON_PROVIDER)return error('PUBLISHER_ROUTE_MISMATCH',409);
  const matches=backend.routes.filter(r=>r.provider===requestedPublisherRoute);
  if(matches.length!==1)return error('PUBLISHER_ROUTE_MISMATCH',409);
  pinnedPoolRoute=matches[0];
 }
 const poolMode=backend.mode==='hosted_pool';
 let poolCredentials=null;
 if(poolMode){try{poolCredentials=await resolvePoolCredentials(backend);}catch{return error('CONFIG',503);}}
 const poolAdmissions=poolMode?await admitPublicPool(env,backend,models,async (_,i)=>poolCredentials[i]):null;
 const standaloneFreeRequired=!poolMode&&(env.SUTRA_PUBLIC_FREE_ONLY!==undefined||request.headers.has('X-Sutra-Public-Free'));
 const freeRequired=poolMode||standaloneFreeRequired;
 const freeAdmission=standaloneFreeRequired?await admitPublicFree(env,backend,models):null;
 if(poolMode&&!poolAdmissions.length||standaloneFreeRequired&&(!freeAdmission||request.headers.get('X-Sutra-Public-Free')!=='v1'))return error('FREE_ADMISSION_REQUIRED',503);
 const eligiblePoolRoute=(r,now=Date.now())=>poolAdmissions?.some(a=>a.provider===r.provider&&a.model===r.model&&a.expiresAt>now)===true;
 if(pinnedPoolRoute&&!eligiblePoolRoute(pinnedPoolRoute))return error('PUBLISHER_ROUTE_MISMATCH',409);
 const freeExpired=()=>poolMode?!backend.routes.some(r=>(!pinnedPoolRoute||r===pinnedPoolRoute)&&eligiblePoolRoute(r)):standaloneFreeRequired&&Date.now()>=freeAdmission.expiresAt;
 // Snapshot-aware requests must pin the exact server configuration before body read,
 // quota or upstream contact. Generic portable callers may omit both preconditions.
 const expected=request.headers.get('X-Sutra-Inference-Contract');
 if(standaloneFreeRequired||expected!==null||request.headers.has('X-Sutra-Catalog-Sha256')||poolMode&&request.headers.has('X-Sutra-Public-Free')){
  let matches=false;
  try{matches=/^[a-f0-9]{64}$/.test(expected??'')&&expected===await inferenceContractId(env,{backend,models,maxOutput,poolCredentials});}catch{}
  if(!matches)return Response.json({error:{code:'INFERENCE_CONTRACT_MISMATCH'}},{status:409,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Sutra-Precondition':'inference'}});
 }
 if(request.signal.aborted)return error('CANCELLED',499);
 let hostedCredential=backend.mode==='self_hosted'?backend.credential:null;
 if(backend.mode==='hosted'){try{hostedCredential=await resolveHostedCredential(backend);}catch{return error('CONFIG',503);}}
 let body;try{body=validPayload(await readJson(request),models);}catch{return error(request.signal.aborted?'CANCELLED':'PAYLOAD',request.signal.aborted?499:400);}
 if(request.signal.aborted)return error('CANCELLED',499);
 let outputBudget=backend.mode==='hosted_pool'?publisherOutputBudget(body,maxOutput,!!pinnedPoolRoute):maxOutput;
 if(trustedReview!==null){if(!intReview(trustedReview.outputCeiling)||backend.mode!=='hosted_pool'||body.tools.length||body.messages.some(m=>m.role==='tool'||m.tool_calls))return error('REVIEW_INFERENCE',400);outputBudget=Math.min(outputBudget,trustedReview.outputCeiling);}
 const upstreamPayload={...body,
  [backend.tokenField]:outputBudget,
  stream_options:{include_usage:true},
  ...(backend.mode==='hosted'&&backend.provider==='nvidia'?{chat_template_kwargs:{enable_thinking:false}}:{}),
  ...((backend.mode==='hosted'||backend.mode==='hosted_pool'||backend.mode==='workers_ai')&&body.tools.length?{tool_choice:'auto'}:{})
 };
 const upstreamBody=JSON.stringify(upstreamPayload);
 const inputBytes=new TextEncoder().encode(upstreamBody).byteLength;
 if(inputBytes<1||inputBytes>MAX_INPUT_BYTES)return error('PAYLOAD',400);
 if(freeExpired())return error('FREE_ADMISSION_EXPIRED',503);
 let quota,lease,released=false,clientKey=null,poolHealth=[];
 const releaseQuota=async()=>{
  if(released||!quota||!lease)return;released=true;
  try{const signal=AbortSignal.timeout(ADMISSION_MS);await readQuotaReply(quota,'/release',{lease},signal);}catch{}
 };
 try{
  const window=admissionWindow(),quotaSignal=AbortSignal.any([request.signal,AbortSignal.timeout(ADMISSION_MS)]);
  clientKey=trustedReview===null?await clientKeyForRequest(request,env.SUTRA_CLIENT_HASH_SECRET,window.day):trustedReview.clientKeys?.[window.day];
  if(typeof clientKey!=='string'||! /^[a-f0-9]{64}$/.test(clientKey))return error('REVIEW_AGE',403);
  quotaSignal.throwIfAborted();
  if(freeExpired())return error('FREE_ADMISSION_EXPIRED',503);
  quota=env.SUTRA_QUOTA.get(env.SUTRA_QUOTA.idFromName('sutra-inference-global-v1'));
  // Durable jobs can wait without spending a logical call on a pool that
  // already knows all admitted routes are cooling down.
  if(trustedReview&&poolMode){
   const routes=backend.routes.filter(r=>(!pinnedPoolRoute||r===pinnedPoolRoute)&&eligiblePoolRoute(r));
   const providers=[...new Set(poolAdmissions.map(x=>x.provider))];
   const probe=await readQuotaReply(quota,'/provider-health-read',{providers},quotaSignal);
   if(probe.status!==200||probe.data.providers.length!==providers.length||providers.some(provider=>!probe.data.providers.some(x=>x.provider===provider)))throw Error('PROVIDER_HEALTH_UNAVAILABLE');
   poolHealth=probe.data.providers;
   const now=Date.now();
   if(routes.length&&!routeOrder(routes,poolHealth,now).length){
    const retryAt=Math.min(...poolHealth.filter(h=>routes.some(r=>r.provider===h.provider)&&h.cooldownUntil>now).map(h=>h.cooldownUntil));
    notify({kind:'pool-cooldown',retryAt,providers:routes.map(x=>x.provider),routes:poolHealth.filter(h=>routes.some(r=>r.provider===h.provider)).map(h=>({provider:h.provider,outcome:h.lastOutcome??null,retryAt:h.cooldownUntil}))});
    const r=error('PROVIDER_CIRCUIT_OPEN',503);
    if(Number.isSafeInteger(retryAt))r.headers.set('Retry-After',String(Math.ceil((retryAt-now)/1000)));
    return r;
   }
  }
  const reservation=await readQuotaReply(quota,'/reserve',{clientKey,inputBytes,outputTokens:outputBudget,...window},quotaSignal,{includeDenial:trustedReview!==null});
  if(reservation.status!==200){const r=error(reservation.status===429?'QUOTA':'QUOTA_UNAVAILABLE',reservation.status===429?429:503);if(reservation.reason)r.headers.set('X-Sutra-Quota-Scope',reservation.reason);notify({kind:'sutra-limit',scope:reservation.reason??'admission'});return r;}
  lease=reservation.data.lease;
  if(Date.now()>=window.admitUntil){await releaseQuota();return error('QUOTA_UNAVAILABLE',503);}
 }catch{return error(request.signal.aborted?'CANCELLED':'QUOTA_UNAVAILABLE',request.signal.aborted?499:503);}
 if(request.signal.aborted){await releaseQuota();return error('CANCELLED',499);}
 if(freeExpired()){await releaseQuota();return error('FREE_ADMISSION_EXPIRED',503);}
 const timeouts=streamTimeouts(env),controller=new AbortController();let totalExpired=false,streamExpiredCode=null;const cancel=()=>controller.abort();request.signal.addEventListener('abort',cancel,{once:true});const timer=setTimeout(()=>{totalExpired=true;controller.abort();},timeouts.total);
 const cleanup=()=>{clearTimeout(timer);request.signal.removeEventListener('abort',cancel);};
 let syntheticPoolResponse=null;
 let upstream,received,finished=false,selectedProvider=backend.provider,selectedUrl=backend.url??null,selectedAttemptStartedAt=null,firstFrameAt=null,lastFrameAt=null,maxIdleGapMs=0,providerAttemptLease=null,providerAttemptHealthReported=false,selectedWasFallback=false;
 if(poolMode&&!poolHealth.length){
  try{
   const providers=[...new Set(poolAdmissions.map(x=>x.provider))],signal=AbortSignal.timeout(1000),health=await readQuotaReply(quota,'/provider-health-read',{providers},signal);
   if(health.status!==200||health.data.providers.length!==providers.length||new Set(health.data.providers.map(x=>x.provider)).size!==providers.length||providers.some(provider=>!health.data.providers.some(x=>x.provider===provider)))throw Error('PROVIDER_HEALTH_UNAVAILABLE');
   routeOrder(poolAdmissions,health.data.providers,Date.now());
   poolHealth=health.data.providers;
  }catch{controller.abort();cleanup();await releaseQuota();return error('PROVIDER_HEALTH_UNAVAILABLE',503);}
 }
 const reportHealth=async(outcome,{retryAfterMs=null,reportedTokens=null,fallback=selectedWasFallback}={})=>{
  if(!poolMode||!selectedProvider||selectedProvider==='publisher_pool'||selectedAttemptStartedAt===null||providerAttemptHealthReported)return;
  providerAttemptHealthReported=true;
  const latencyMs=Math.max(0,Math.min(300000,Date.now()-selectedAttemptStartedAt)),ttftMs=firstFrameAt===null?null:Math.max(0,Math.min(300000,firstFrameAt-selectedAttemptStartedAt));
  try{const signal=AbortSignal.timeout(1000);await readQuotaReply(quota,'/provider-health-report',{provider:selectedProvider,outcome,latencyMs,ttftMs,idleGapMs:maxIdleGapMs||null,retryAfterMs,reportedTokens,fallback},signal);}catch{}
 };
 const releaseAttempt=async()=>{if(!providerAttemptLease)return;const active=providerAttemptLease;providerAttemptLease=null;try{const signal=AbortSignal.timeout(ADMISSION_MS);await readQuotaReply(quota,'/provider-attempt-release',{lease:active},signal);}catch{}};
 const chargeAttempt=async provider=>{
  if(!poolMode)return;
  const window=admissionWindow(),signal=AbortSignal.any([controller.signal,AbortSignal.timeout(ADMISSION_MS)]);
  const admission=await readQuotaReply(quota,'/provider-attempt',{clientKey,provider,...window},signal,{includeDenial:trustedReview!==null});
  if(admission.status===429){const e=new InferenceError('ATTEMPT_QUOTA');if(admission.reason)e.scope='attempt-'+admission.reason;throw e;}
  if(admission.status!==200||Date.now()>=window.admitUntil)throw new InferenceError('ATTEMPT_QUOTA_UNAVAILABLE');
  providerAttemptLease=admission.data.lease;
 };
 const dispose=body=>{try{void Promise.resolve(body?.cancel()).catch(()=>{});}catch{}};
 try{
  // An injected or upstream transport may ignore AbortSignal and return a
  // response after the public request has timed out. Such late bodies must
  // never be streamed, retained or represented as a successful provider call.
  const incoming=Promise.resolve().then(async()=>{
   controller.signal.throwIfAborted();
   if(freeExpired())throw Error('FREE_ADMISSION_EXPIRED');
   if(backend.mode==='workers_ai'){
    const {model,...input}=upstreamPayload;
    return Promise.resolve(backend.run(model,input)).then(value=>{
     controller.signal.throwIfAborted();
     if(value instanceof Response)return value;
     if(!value||typeof value.getReader!=='function')throw Error('WORKERS_AI_STREAM');
     return new Response(value,{status:200,headers:{'Content-Type':'text/event-stream'}});
    });
   }
   if(backend.mode==='hosted_pool'){
    let last=null,lastRoute=null,softAttemptRefusal=null;
    const routeRetryAt=new Map();
    const waitForPool=()=>{
     const retryAt=Math.min(...routeRetryAt.values());
     notify({kind:'retry-window',retryAt});
     dispose(last?.body);
     syntheticPoolResponse=error('UPSTREAM_QUOTA_OR_COOLDOWN',429);
     syntheticPoolResponse.headers.set('Retry-After',String(Math.max(1,Math.ceil((retryAt-Date.now())/1000))));
     syntheticPoolResponse.headers.set('X-Sutra-Provider-Error','QUOTA');
     return syntheticPoolResponse;
    };
    // NVIDIA is the configured primary for all public turns. Fallback remains
    // pre-stream only; pinned comparisons never fail over.
    const baseRoutes=(pinnedPoolRoute?[pinnedPoolRoute]:backend.routes).filter(r=>eligiblePoolRoute(r));
    const ordered=routeOrder(baseRoutes,poolHealth,Date.now());
    for(const r of baseRoutes){const h=poolHealth.find(v=>v.provider===r.provider);if(h?.cooldownUntil>Date.now())routeRetryAt.set(r.provider,h.cooldownUntil);}
    if(!ordered.length){const e=new InferenceError('PROVIDER_CIRCUIT_OPEN');e.retryAt=Math.min(...routeRetryAt.values());throw e;}
    const routeIndexes=ordered.map(route=>backend.routes.indexOf(route));
    for(let position=0;position<routeIndexes.length;position++){
     const i=routeIndexes[position],route=backend.routes[i],credential=poolCredentials[i];
     controller.signal.throwIfAborted();
     if(!eligiblePoolRoute(route))continue;
     const routePayload={...upstreamPayload,model:route.model,[route.tokenField]:outputBudget,...(route.provider==='nvidia'?{chat_template_kwargs:{enable_thinking:false}}:{})};
     let value;selectedProvider=route.provider;selectedUrl=route.url;selectedAttemptStartedAt=null;firstFrameAt=null;lastFrameAt=null;maxIdleGapMs=0;providerAttemptHealthReported=false;selectedWasFallback=route.provider!==PUBLISHER_POOL_COMPARISON_PROVIDER;
     try{await chargeAttempt(route.provider);}
     catch(error){
      if(error instanceof InferenceError&&error.code==='ATTEMPT_QUOTA'){
       notify({kind:'sutra-limit',provider:route.provider,scope:error.scope??'provider-attempt'});
       if(trustedReview&&error.scope==='attempt-concurrency'){
        routeRetryAt.set(route.provider,Date.now()+30000);softAttemptRefusal=error;
        if(position<routeIndexes.length-1)continue;
        if(routeRetryAt.size>1&&last)return waitForPool();
       }
      }
      if(last?.body)dispose(last.body);
      throw error;
     }
     selectedAttemptStartedAt=Date.now();
     notify({kind:'provider-attempt',provider:route.provider,fallback:selectedWasFallback});
     try{value=await fetchImpl(route.url,{method:'POST',redirect:'manual',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json',Authorization:`Bearer ${credential}`},body:JSON.stringify(routePayload),signal:controller.signal});}
     catch(e){
      const outcome=request.signal.aborted?'CANCELLED':totalExpired?'TOTAL_TIMEOUT':'TRANSPORT';
      notify({kind:'provider-result',provider:route.provider,outcome});
      if(outcome==='TRANSPORT')routeRetryAt.set(route.provider,Date.now()+30000);
      await reportHealth(outcome);await releaseAttempt();
      if(request.signal.aborted||totalExpired||position===routeIndexes.length-1){if(trustedReview&&!request.signal.aborted&&!totalExpired&&routeRetryAt.size)return waitForPool();throw e;}
      continue;
     }
     const acceptable=!value?.redirected&&(!value?.url||value.url===route.url)&&value?.status===200&&!value.headers.has('content-range')&&/^text\/event-stream(?:\s*;|$)/i.test(value.headers.get('content-type')??'');
     if(acceptable){notify({kind:'provider-result',provider:route.provider,outcome:'STREAM_ACCEPTED'});if(last?.body)dispose(last.body);return value;}
     const category=!value?.redirected&&(!value?.url||value.url===route.url)&&Number.isInteger(value?.status)?classifyProviderStatus(value.status):'UNAVAILABLE';
     const observedAt=Date.now();
     const retry=['QUOTA','UNAVAILABLE'].includes(category)?retryAfterMillis(value.headers?.get?.('Retry-After'),observedAt):null;
     if(['QUOTA','UNAVAILABLE'].includes(category))routeRetryAt.set(route.provider,observedAt+(retry??30000));
     notify({kind:'provider-result',provider:route.provider,outcome:category,...(retry!==null?{retryAt:observedAt+retry}:{})});
     await reportHealth(category,{retryAfterMs:retry});await releaseAttempt();
     if(last?.body)dispose(last.body);last=value;lastRoute=route;
    }
    if(lastRoute){selectedProvider=lastRoute.provider;selectedUrl=lastRoute.url;}
    if(trustedReview&&routeRetryAt.size)return waitForPool();
    if(softAttemptRefusal&&!last)throw softAttemptRefusal;
    return last??new Response(null,{status:503});
   }
   // Cloudflare Workers supports manual, not redirect:'error'. Never follow
   // a redirect carrying a server credential; require exact full SSE 200.
   return fetchImpl(backend.url,{method:'POST',redirect:'manual',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json',Authorization:`Bearer ${hostedCredential}`},body:upstreamBody,signal:controller.signal});
  }).then(value=>{
   if(finished||controller.signal.aborted){dispose(value?.body);throw Error('Cancelled upstream');}
   received=value;return value;
  });
  upstream=await abortable(incoming,controller.signal);
  controller.signal.throwIfAborted();
 }catch(cause){
  finished=true;dispose((upstream??received)?.body);
  if(request.signal.aborted)await reportHealth('CANCELLED');
  else if(totalExpired)await reportHealth('TOTAL_TIMEOUT');
  controller.abort();cleanup();await releaseAttempt();await releaseQuota();
  if(request.signal.aborted)return error('CANCELLED',499);
  if(cause instanceof InferenceError&&cause.code==='ATTEMPT_QUOTA'){const r=error('QUOTA',429);if(cause.scope)r.headers.set('X-Sutra-Quota-Scope',cause.scope);return r;}
  if(cause instanceof InferenceError&&['ATTEMPT_QUOTA_UNAVAILABLE','PROVIDER_CIRCUIT_OPEN'].includes(cause.code)){
   const r=error(cause.code,503);
   if(trustedReview&&Number.isSafeInteger(cause.retryAt)&&cause.retryAt>Date.now())r.headers.set('Retry-After',String(Math.ceil((cause.retryAt-Date.now())/1000)));
   return r;
  }
  if(totalExpired)return error('UPSTREAM_TOTAL_TIMEOUT',504);
  return error('UPSTREAM_UNAVAILABLE',502);
 }
 finally{finished=true;}
 if(syntheticPoolResponse&&upstream===syntheticPoolResponse){
  // This response was synthesized by the bounded pool loop above.
  controller.abort();cleanup();await releaseAttempt();await releaseQuota();return upstream;
 }
 if(upstream?.redirected||upstream?.url&&selectedUrl&&upstream.url!==selectedUrl||upstream?.status!==200||upstream.headers.has('content-range')||
    !/^text\/event-stream(?:\s*;|$)/i.test(upstream.headers.get('content-type')??'')){
  // New free-only caller gets a narrow structured category, never the upstream
  // body or headers other than a validated Retry-After interval. No retry here.
  const sameDestination=backend.mode==='workers_ai'?!!upstream:upstream&&!upstream.redirected&&(!upstream.url||!selectedUrl||upstream.url===selectedUrl);
  const category=sameDestination&&Number.isInteger(upstream.status)&&upstream.status!==200?classifyProviderStatus(upstream.status):null;
  const retry=sameDestination&&category==='QUOTA'?retryAfterMillis(upstream.headers.get('Retry-After'),Date.now()):null;
  dispose(upstream?.body);controller.abort();cleanup();await releaseAttempt();await releaseQuota();
  if(freeRequired&&category){const response=error('UPSTREAM_'+category,category==='QUOTA'?429:category==='REQUEST_REJECTED'?502:503);response.headers.set('X-Sutra-Provider-Error',category);if(retry!==null)response.headers.set('Retry-After',String(Math.ceil(retry/1000)));return response;}
  return error('UPSTREAM_REJECTED',502);
 }
 const encoder=new TextEncoder(),accumulator=makeAccumulator();let groqUsage=null;
 const iterator=readSse(upstream,{signal:controller.signal,allowCleanEof:selectedProvider==='groq'})[Symbol.asyncIterator]();
 let terminal=false,finalized,sink,emitted=0,consumerCancelled=false,pulling=false;
 // Finalize exactly once on EOF, parser rejection, client cancellation or
 // deadline, including while a backpressured consumer issues no more reads.
 const streamOutcome=error=>{
  const code=error instanceof InferenceError?error.code:'INCOMPLETE_STREAM';
  if(code==='CANCELLED')return 'CANCELLED';if(code==='TTFT_TIMEOUT')return 'TTFT_TIMEOUT';if(code==='IDLE_TIMEOUT')return 'IDLE_TIMEOUT';if(code==='TOTAL_TIMEOUT')return 'TOTAL_TIMEOUT';if(code==='MAX_TOKENS')return 'MAX_TOKENS';if(code==='CONTENT_FILTER')return 'CONTENT_FILTER';
  if(['TOOL_SHAPE','TOOL_ID'].includes(code))return 'TOOL_INVALID';
  if(['STREAM_SHAPE','STREAM_FORMAT','STREAM_JSON','STREAM_EVENT','STREAM_ENCODING','USAGE_INCONSISTENT','USAGE_SEQUENCE','FREE_USAGE_UNQUALIFIED','INCOMPLETE_RESULT','INCOMPLETE_STREAM','UPSTREAM_STREAM','AFTER_FINISH'].includes(code))return 'STREAM_INCOMPLETE';
  return 'STREAM_INCOMPLETE';
 };
 const finish=(outcome='CANCELLED',metrics={})=>{
  if(finalized)return finalized;
  terminal=true;controller.signal.removeEventListener('abort',onAbort);
  controller.abort();cleanup();
  finalized=(async()=>{
   await reportHealth(outcome,metrics);
   try{await iterator.return();}catch{}
   // The generator may never have been entered. Dispose an unlocked
   // upstream body in that case as well as after iterator cleanup.
   dispose(upstream.body);
   await releaseAttempt();
   await releaseQuota();
  })();
  return finalized;
 };
 const onAbort=()=>{
  if(terminal)return;
  const code=request.signal.aborted?'CANCELLED':streamExpiredCode??(totalExpired?'TOTAL_TIMEOUT':'CANCELLED');
  // A caller cancellation is terminal immediately. Internal total timeout during
  // an active pull is instead classified by that pull so the client can receive
  // the narrow structured timeout event before closure. With no active reader,
  // settle leases here rather than retaining provider capacity until TTL.
  if(!request.signal.aborted&&pulling)return;
  try{sink?.error(new InferenceError(code));}catch{}
  void finish(code);
 };
 const send=(out,text)=>{
  const bytes=encoder.encode(text);
  if(bytes.byteLength>MAX_SSE_BYTES-emitted)throw new InferenceError('STREAM_SIZE');
  emitted+=bytes.byteLength;out.enqueue(bytes);
 };
 const closeCompleted=async(out,completed,{cleanEof=false}={})=>{
  controller.signal.throwIfAborted();
  // Groq's observed OpenAI-compatible stream can end cleanly after a terminal
  // finish+usage event without a [DONE] sentinel. Only that exact provider and
  // only a fully validated result with usage may use the transport exception.
  if(cleanEof&&(!completed.usage||selectedProvider!=='groq'))throw new InferenceError('INCOMPLETE_STREAM');
  // The publisher admission promises usage capability. Missing or over-cap
  // reported output cannot be certified as a successful free-route result.
  if(freeRequired&&(!completed.usage||completed.usage.completion_tokens>outputBudget))throw new InferenceError('FREE_USAGE_UNQUALIFIED');
  const doneBytes=encoder.encode('data: [DONE]\n\n');
  if(doneBytes.byteLength>MAX_SSE_BYTES-emitted)throw new InferenceError('STREAM_SIZE');
  // Do not expose successful terminal completion before the bounded lease
  // release attempt settles. The next explicit run should not race our
  // own successful teardown. Failed release still falls back to lease TTL.
  await finish('success',{reportedTokens:completed.usage?.total_tokens??null});
  if(consumerCancelled)return;
  if(request.signal.aborted){try{out.error(new InferenceError('CANCELLED'));}catch{}return;}
  try{out.enqueue(doneBytes);out.close();}catch{try{out.error(new InferenceError('INCOMPLETE_STREAM'));}catch{}}
 };
 const nextFrame=async()=>{
  const code=firstFrameAt===null?'TTFT_TIMEOUT':'IDLE_TIMEOUT',ms=firstFrameAt===null?timeouts.ttft:timeouts.idle,pending=iterator.next();let timerId;
  const timed=new Promise((_,reject)=>{timerId=setTimeout(()=>{streamExpiredCode=code;controller.abort();reject(new InferenceError(code));},ms);});
  try{return await Promise.race([pending,timed]);}finally{clearTimeout(timerId);}
 };
 const stream=new ReadableStream({
  start(out){
   sink=out;controller.signal.addEventListener('abort',onAbort,{once:true});
   if(controller.signal.aborted)onAbort();
  },
  async pull(out){
   if(terminal)return;
   pulling=true;
   try{
    controller.signal.throwIfAborted();
    const frame=await nextFrame();
    const observedAt=Date.now();if(firstFrameAt===null)firstFrameAt=observedAt;if(lastFrameAt!==null)maxIdleGapMs=Math.max(maxIdleGapMs,Math.min(300000,observedAt-lastFrameAt));lastFrameAt=observedAt;
    if(terminal)return;
    controller.signal.throwIfAborted();
    if(frame.done){
     if(selectedProvider!=='groq')throw new InferenceError('INCOMPLETE_STREAM');
     await closeCompleted(out,accumulator.finish(),{cleanEof:true});return;
    }
    if(frame.value.done){await closeCompleted(out,accumulator.finish());return;}
    let providerChunk=frame.value.data;
    if(selectedProvider==='groq'){
     providerChunk=groqUsageChunk(providerChunk,groqUsage);
     if(providerChunk.usage)groqUsage=providerChunk.usage;
    }
    const clean=accumulator.accept(providerChunk);
    send(out,`data: ${JSON.stringify(clean)}\n\n`);
   }catch(error){
    if(terminal)return;
    const outcome=request.signal.aborted?'CANCELLED':streamExpiredCode??(totalExpired?'TOTAL_TIMEOUT':streamOutcome(error));
    // Settle the bounded release attempt before exposing terminal failure,
    // just as for a successful stream. A failed release still has lease TTL.
    await finish(outcome);
    if(consumerCancelled)return;
    if(request.signal.aborted){try{out.error(new InferenceError('CANCELLED'));}catch{}return;}
    const publicCode=['TTFT_TIMEOUT','IDLE_TIMEOUT','TOTAL_TIMEOUT','MAX_TOKENS','CONTENT_FILTER'].includes(outcome)?outcome:'INCOMPLETE_STREAM';
    try{send(out,`data: ${JSON.stringify({error:{code:publicCode}})}\n\n`);out.close();}
    catch{try{out.error(new InferenceError(publicCode));}catch{}}
   }finally{pulling=false;}
  },
  cancel(){consumerCancelled=true;return finish('CANCELLED');},
 });
 return new Response(stream,{headers:{'Content-Type':'text/event-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Sutra-Provider':selectedProvider}});
}
