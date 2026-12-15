// Clean adaptation of llmwork's registered-provider discovery and error
// classification, pinned 4df5a26ecdaa7bd598f733a9cc8458f131b6ef33.
// MIT Copyright (c) 2026 Tashfeen Ahmed; see docs/engineering/LLMWORK-LICENSE.txt.
// Explicitly approved operator or BYOK metadata inspection, not a public relay or entitlement grant.
import {readBoundedCatalogResponse,isFullJson} from '../sutra-runtime/bounded-response.js';
import {parseUniqueJson} from '../sutra-runtime/strict-json.js';
import {normalizeCatalog} from './catalog.js';
import {anthropicHeaders} from './anthropic-byok.js';
const profiles=Object.freeze({
 otari:Object.freeze({url:'https://api.otari.ai/api/v1/models',auth:'bearer'}),
 otari_eu:Object.freeze({url:'https://eu.api.otari.ai/api/v1/models',auth:'bearer'}),
 openai:Object.freeze({url:'https://api.openai.com/v1/models',auth:'bearer'}),
 anthropic:Object.freeze({url:'https://api.anthropic.com/v1/models',auth:'anthropic'}),
 nvidia:Object.freeze({url:'https://integrate.api.nvidia.com/v1/models',auth:'bearer'}),
 cerebras:Object.freeze({url:'https://api.cerebras.ai/v1/models',auth:'bearer'}),
 groq:Object.freeze({url:'https://api.groq.com/openai/v1/models',auth:'bearer'}),
 openrouter:Object.freeze({url:'https://openrouter.ai/api/v1/models',auth:'bearer'}),
 gemini:Object.freeze({url:'https://generativelanguage.googleapis.com/v1beta/models?pageSize=100',auth:'google'})
});
const fail=code=>{const e=Error(code);e.code=code;throw e;};
const safeInt=v=>Number.isSafeInteger(v)&&v>0;
const idPattern=/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,255}$/;
import {classifyProviderStatus} from './provider-errors.js';
export {classifyProviderStatus,retryAfterMillis} from './provider-errors.js';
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
  const toolsHint=provider==='openrouter'&&Array.isArray(raw.supported_parameters)?(parameters.includes('tools')?'listed':'not-listed'):'unknown';
  const context=provider==='gemini'?raw.inputTokenLimit:raw.context_length;
  const out=provider==='gemini'?raw.outputTokenLimit:raw.top_provider?.max_completion_tokens??raw.max_completion_tokens;
  normalized.push({id,pricing:raw.pricing,context_length:safeInt(context)?context:null});
  metadata.set(id,{chatHint,toolsHint,outputLimit:safeInt(out)?out:null});
 }
 return {rows:normalizeCatalog(normalized).map(row=>({...row,...metadata.get(row.id),priceHint:counts.get(row.id)>1?'conflicting-duplicate':row.priceHint,duplicate:counts.get(row.id)>1,admitted:false})),complete:counts.size<=500&&!(provider==='gemini'&&payload.nextPageToken)&&!(provider==='anthropic'&&payload.has_more),totalEntries:rows.length};
}
export async function discoverProviderCatalog({provider,apiKey,approved=false,fetchImpl=fetch,signal,timeoutMs=8000,clock=Date.now,scope='general',maxPages=1}={}){
 if(approved!==true)fail('DISCOVERY_APPROVAL_REQUIRED');
 if(typeof provider!=='string'||!Object.hasOwn(profiles,provider)||typeof apiKey!=='string'||apiKey.length<8||apiKey.length>4096||/[\x00-\x20\x7f]/.test(apiKey)||typeof fetchImpl!=='function'||!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>10000||typeof clock!=='function'||!['general','account'].includes(scope)||!Number.isInteger(maxPages)||maxPages<1||maxPages>10)fail('DISCOVERY_CONFIG');
 const profile=profiles[provider],controller=new AbortController();
 const abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();const timer=setTimeout(abort,timeoutMs);
 try{
  const headers={Accept:'application/json',...(profile.auth==='google'?{'x-goog-api-key':apiKey}:profile.auth==='anthropic'?anthropicHeaders(apiKey):{Authorization:'Bearer '+apiKey})};
  // Account-filtered OpenRouter listing uses documented limit/offset. Other
  // provider cursors are opaque values, never provider-supplied destinations.
  const accountRouter=provider==='openrouter'&&scope==='account';
  const base=new URL(accountRouter?'https://openrouter.ai/api/v1/models/user':profile.url);
  if(accountRouter){base.searchParams.set('limit','50');base.searchParams.set('offset','0');}
  const rows=[],seenCursors=new Set();let nextUrl=base.href,complete=false,pages=0,receivedBytes=0;
  while(nextUrl&&pages<maxPages){
   let failure=null;
   const {bytes}=await readBoundedCatalogResponse({url:nextUrl,fetchImpl,signal:controller.signal,maxBytes:262144,init:{method:'GET',headers},inspect:r=>{
    if(r.status!==200){failure=classifyProviderStatus(r.status);return false;}
    if(!isFullJson(r)){failure='CATALOG_RESPONSE';return false;}
    return true;
   }});
   if(failure)fail(failure);pages++;receivedBytes+=bytes.byteLength;
   let payload;try{payload=parseUniqueJson(new TextDecoder('utf-8',{fatal:true}).decode(bytes),{maxChars:262144,maxDepth:24});}catch{fail('CATALOG_JSON');}
   const page=provider==='gemini'?payload?.models:payload?.data;
   if(!Array.isArray(page)||page.length>5000||rows.length+page.length>5000)fail('CATALOG_SHAPE');
   rows.push(...page);nextUrl=null;let cursor=null,param=null;
   if(provider==='gemini'&&payload.nextPageToken!==undefined&&payload.nextPageToken!==''){cursor=payload.nextPageToken;param='pageToken';}
   if(provider==='anthropic'&&payload.has_more===true){cursor=payload.last_id;param='after_id';}
   if(provider==='anthropic'&&payload.has_more!==undefined&&typeof payload.has_more!=='boolean')fail('CATALOG_PAGINATION');
   if(accountRouter){if(page.length>50)fail('CATALOG_PAGINATION');if(page.length===50){cursor=String(pages*50);param='offset';}}
   if(param){
    if(typeof cursor!=='string'||!cursor||cursor.length>2048||/[\x00-\x1f\x7f]/.test(cursor)||cursor.includes(apiKey)||seenCursors.has(cursor))fail('CATALOG_PAGINATION');
    seenCursors.add(cursor);const u=new URL(base.href);u.searchParams.set(param,cursor);nextUrl=u.href;
   }else complete=true;
   if(rows.length>=500&&nextUrl)break;
  }
  const result=mapRows(provider,provider==='gemini'?{models:rows}:{data:rows}),observedAt=clock();
  result.complete=result.complete&&complete;
  if(result.rows.some(row=>row.id.includes(apiKey)))fail('CATALOG_RESPONSE');
  if(!Number.isSafeInteger(observedAt)||observedAt<0||observedAt>Number.MAX_SAFE_INTEGER-900000)fail('DISCOVERY_CLOCK');
  return Object.freeze({profile:'sutra-provider-catalog/v1',provider,observedAt,expiresAt:observedAt+900000,complete:result.complete,totalEntries:result.totalEntries,pages,receivedBytes,scope:accountRouter?'account-filtered':'provider-listing',models:Object.freeze(result.rows.map(Object.freeze)),qualification:'discovered-metadata-only'});
 }catch(e){if(controller.signal.aborted)fail(signal?.aborted?'CANCELLED':'DISCOVERY_TIMEOUT');if(typeof e?.code==='string'&&/^[A-Z_]{1,60}$/.test(e.code))fail(e.code);fail('DISCOVERY_FAILED');}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);controller.abort();}
}
