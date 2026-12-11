// Clean adaptation of llmwork's registered-provider discovery and error
// classification, pinned 4df5a26ecdaa7bd598f733a9cc8458f131b6ef33.
// MIT Copyright (c) 2026 Tashfeen Ahmed; see docs/sutra-v3/LLMWORK-LICENSE.txt.
// Operator-only metadata inspection, not a public relay or entitlement grant.
import {readBoundedCatalogResponse,isFullJson} from '../sutra-runtime/bounded-response.js';
import {parseUniqueJson} from '../sutra-runtime/strict-json.js';
import {normalizeCatalog} from './catalog.js';
const profiles=Object.freeze({
 groq:Object.freeze({url:'https://api.groq.com/openai/v1/models',auth:'bearer'}),
 openrouter:Object.freeze({url:'https://openrouter.ai/api/v1/models',auth:'bearer'}),
 gemini:Object.freeze({url:'https://generativelanguage.googleapis.com/v1beta/models?pageSize=100',auth:'google'})
});
const fail=code=>{const e=Error(code);e.code=code;throw e;};
const safeInt=v=>Number.isSafeInteger(v)&&v>0;
const idPattern=/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,255}$/;
// Only actual structured HTTP status determines quota, credit and auth. Do
// not infer daily exhaustion or retryability from arbitrary provider prose.
export function classifyProviderStatus(status){
 if(status===401)return 'AUTHENTICATION';
 if(status===402)return 'PAYMENT_REQUIRED';
 if(status===403)return 'FORBIDDEN';
 if(status===404||status===410)return 'MODEL_OR_ENDPOINT_NOT_FOUND';
 if(status===429)return 'QUOTA';
 if(status===408||status>=500&&status<=599)return 'UNAVAILABLE';
 return 'REQUEST_REJECTED';
}
export function retryAfterMillis(value,now){
 if(typeof value!=='string'||value.length>128||!Number.isSafeInteger(now))return null;
 let ms;
 if(/^\d{1,10}$/.test(value.trim()))ms=Number(value.trim())*1000;
 else if(/^[A-Za-z]{3}, \d{2} [A-Za-z]{3} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(value))ms=Date.parse(value)-now;
 else return null;
 // An invalid or expired value is unknown. Never shorten provider cooldowns.
 return Number.isSafeInteger(ms)&&ms>0&&ms<=7*86400000?ms:null;
}
function mapRows(provider,payload){
 const rows=provider==='gemini'?payload?.models:payload?.data;
 if(!Array.isArray(rows)||rows.length>5000)fail('CATALOG_SHAPE');
 const counts=new Map(),metadata=new Map(),normalized=[];
 for(const raw of rows){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))continue;
  const id=provider==='gemini'&&typeof raw.name==='string'&&raw.name.startsWith('models/')?raw.name.slice(7):raw.id;
  if(typeof id!=='string'||!idPattern.test(id))continue;
  counts.set(id,(counts.get(id)??0)+1);
  if(counts.get(id)>1)continue;
  const methods=Array.isArray(raw.supportedGenerationMethods)?raw.supportedGenerationMethods:[];
  const parameters=Array.isArray(raw.supported_parameters)?raw.supported_parameters:[];
  const modalities=raw.architecture?.output_modalities;
  const chatHint=provider==='gemini'?(methods.includes('generateContent')?'listed':'not-listed'):Array.isArray(modalities)?(modalities.includes('text')?'listed':'not-listed'):'unknown';
  const toolsHint=provider==='openrouter'?(parameters.includes('tools')?'listed':'not-listed'):'unknown';
  const context=provider==='gemini'?raw.inputTokenLimit:raw.context_length;
  const out=provider==='gemini'?raw.outputTokenLimit:raw.top_provider?.max_completion_tokens??raw.max_completion_tokens;
  normalized.push({id,pricing:raw.pricing,context_length:safeInt(context)?context:null});
  metadata.set(id,{chatHint,toolsHint,outputLimit:safeInt(out)?out:null});
 }
 return {rows:normalizeCatalog(normalized).map(row=>({...row,...metadata.get(row.id),priceHint:counts.get(row.id)>1?'conflicting-duplicate':row.priceHint,duplicate:counts.get(row.id)>1,admitted:false})),complete:counts.size<=500&&!(provider==='gemini'&&payload.nextPageToken),totalEntries:rows.length};
}
export async function discoverProviderCatalog({provider,apiKey,approved=false,fetchImpl=fetch,signal,timeoutMs=8000,clock=Date.now}={}){
 if(approved!==true)fail('DISCOVERY_APPROVAL_REQUIRED');
 if(typeof provider!=='string'||!Object.hasOwn(profiles,provider)||typeof apiKey!=='string'||apiKey.length<8||apiKey.length>4096||/[\x00-\x20\x7f]/.test(apiKey)||typeof fetchImpl!=='function'||!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>10000||typeof clock!=='function')fail('DISCOVERY_CONFIG');
 const profile=profiles[provider],controller=new AbortController();
 const abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();const timer=setTimeout(abort,timeoutMs);
 try{
  const headers={Accept:'application/json',...(profile.auth==='google'?{'x-goog-api-key':apiKey}:{Authorization:'Bearer '+apiKey})};
  let failure=null;
  const {bytes}=await readBoundedCatalogResponse({url:profile.url,fetchImpl,signal:controller.signal,maxBytes:262144,init:{method:'GET',headers},inspect:r=>{
   if(r.status!==200){failure=classifyProviderStatus(r.status);return false;}
   if(!isFullJson(r)){failure='CATALOG_RESPONSE';return false;}
   return true;
  }});
  if(failure)fail(failure);
  let payload;try{payload=parseUniqueJson(new TextDecoder('utf-8',{fatal:true}).decode(bytes),{maxChars:262144,maxDepth:24});}catch{fail('CATALOG_JSON');}
  const result=mapRows(provider,payload),observedAt=clock();
  if(result.rows.some(row=>row.id.includes(apiKey)))fail('CATALOG_RESPONSE');
  if(!Number.isSafeInteger(observedAt)||observedAt<0||observedAt>Number.MAX_SAFE_INTEGER-900000)fail('DISCOVERY_CLOCK');
  return Object.freeze({profile:'sutra-provider-catalog/v1',provider,observedAt,expiresAt:observedAt+900000,complete:result.complete,totalEntries:result.totalEntries,models:Object.freeze(result.rows.map(Object.freeze)),qualification:'discovered-metadata-only'});
 }catch(e){if(controller.signal.aborted)fail(signal?.aborted?'CANCELLED':'DISCOVERY_TIMEOUT');if(typeof e?.code==='string'&&/^[A-Z_]{1,60}$/.test(e.code))fail(e.code);fail('DISCOVERY_FAILED');}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);controller.abort();}
}
