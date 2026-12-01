import {admitPublicWebUrl} from '../../../packages/sutra-runtime/web-access.js';
import {parseUniqueJson} from '../../../packages/sutra-runtime/strict-json.js';

const MAX_BYTES=524288,MAX_JSON_CHARS=262144,MAX_TEXT=120000,MAX_TIMEOUT_MS=12000;
const encoder=new TextEncoder();
const hash=async bytes=>'sha256:'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
const fail=code=>{const e=new Error(code);e.code=code;throw e;};
const safeText=(value,max=MAX_TEXT)=>{
 if(typeof value!=='string')fail('BROWSER_WEB_TEXT');
 const clean=value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim();
 if(!clean)fail('BROWSER_WEB_EMPTY');
 if(clean.length<=max)return clean;
 const sliced=clean.slice(0,max);return /[\ud800-\udbff]$/.test(sliced)?sliced.slice(0,-1):sliced;
};
const check=signal=>{if(signal?.aborted)fail('BROWSER_WEB_CANCELLED');};
const cancelBody=body=>{try{void Promise.resolve(body?.cancel()).catch(()=>{});}catch{}};
async function raceAbort(work,signal){
 check(signal);let stop;
 const abort=new Promise((_,reject)=>{stop=()=>reject(Object.assign(Error('BROWSER_WEB_CANCELLED'),{code:'BROWSER_WEB_CANCELLED'}));signal.addEventListener('abort',stop,{once:true});});
 const pending=Promise.resolve().then(()=>{check(signal);return work();});
 try{return await Promise.race([pending,abort]);}finally{signal.removeEventListener('abort',stop);}
}
async function boundedBytes(response,maxBytes,signal){
 const declared=Number(response.headers.get('content-length'));
 if(Number.isFinite(declared)&&declared>maxBytes)fail('BROWSER_WEB_SIZE');
 // Refuse rather than falling back to an unbounded arrayBuffer allocation.
 const reader=response.body?.getReader();if(!reader)fail('BROWSER_WEB_RESPONSE');
 const out=new Uint8Array(maxBytes);let total=0,empty=0,chunks=0;
 try{
  for(;;){
   const {done,value}=await raceAbort(()=>reader.read(),signal);check(signal);
   if(done)break;
   if(!(value instanceof Uint8Array))fail('BROWSER_WEB_RESPONSE');
   if(value.byteLength>maxBytes-total||!value.byteLength&&++empty>256)fail('BROWSER_WEB_SIZE');
   if(++chunks>65536)fail('BROWSER_WEB_SIZE');
   out.set(value,total);total+=value.byteLength;
   // Yield to cancellation and the deadline even for tiny ready chunks.
   if(chunks%1024===0){await new Promise(resolve=>setTimeout(resolve,0));check(signal);}
  }
  return out.subarray(0,total);
 }finally{cancelBody(reader);try{reader.releaseLock();}catch{}}
}
function decode(bytes){try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{fail('BROWSER_WEB_ENCODING');}}
function extractHtml(text){
 if(typeof document==='undefined')return safeText(text.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' '));
 // A disconnected template has inert contents, unlike a parsed detached
 // document which may initiate subresource requests. Never attach this tree.
 const template=document.createElement('template');template.innerHTML=text;
 for(const node of template.content.querySelectorAll('script,style,noscript,template,iframe,object,embed,form,link,meta,title,base'))node.remove();
 return safeText(template.content.textContent??'');
}
function typeOf(response){
 const raw=(response.headers.get('content-type')??'').split(';',1)[0].trim().toLowerCase();
 if(['text/plain','text/csv','text/tab-separated-values','text/markdown'].includes(raw))return 'text';
 if(raw==='text/html'||raw==='application/xhtml+xml')return 'html';
 if(raw==='application/json'||raw.endsWith('+json'))return 'json';
 fail('BROWSER_WEB_CONTENT_TYPE');
}
async function get(url,{fetchImpl=fetch,signal,maxBytes=MAX_BYTES,timeoutMs=MAX_TIMEOUT_MS,expectedKind}={}){
 if(!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>MAX_TIMEOUT_MS)fail('BROWSER_WEB_TIMEOUT_LIMIT');
 check(signal);
 const controller=new AbortController(),active=signal?AbortSignal.any([signal,controller.signal]):controller.signal;
 const timer=setTimeout(()=>controller.abort(),timeoutMs);let response;
 try{
  try{
   const pending=Promise.resolve().then(()=>{check(active);return fetchImpl(url,{method:'GET',credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',headers:{Accept:'application/json,text/plain,text/csv,text/html;q=0.8,*/*;q=0.1'},signal:active});});
   // A trusted custom transport may ignore abort; never admit a late result.
   pending.then(r=>{if(active.aborted)cancelBody(r?.body);},()=>{});
   response=await raceAbort(()=>pending,active);
  }catch(error){if(active.aborted)throw error;fail('BROWSER_WEB_CORS_OR_NETWORK');}
  check(active);
  if(!response?.ok||response.status!==200||response.headers?.has('content-range'))fail(response?.status===429?'BROWSER_WEB_QUOTA':'BROWSER_WEB_RESPONSE');
  if(response.redirected||response.url&&response.url!==url)fail('BROWSER_WEB_REDIRECT');
  const kind=typeOf(response);if(expectedKind&&kind!==expectedKind)fail('BROWSER_WEB_CONTENT_TYPE');
  const bytes=await boundedBytes(response,maxBytes,active);check(active);return {response,bytes};
 }catch(error){
  if(signal?.aborted)fail('BROWSER_WEB_CANCELLED');
  if(controller.signal.aborted)fail('BROWSER_WEB_TIMEOUT');
  throw error;
 }finally{clearTimeout(timer);if(response)cancelBody(response.body);}
}
export async function acquireBrowserPublicUrl(raw,{fetchImpl=fetch,signal,timeoutMs}={}){
 const url=admitPublicWebUrl(raw);if(!url||url!==raw)fail('BROWSER_WEB_URL');
 const {response,bytes}=await get(url,{fetchImpl,signal,timeoutMs});
 const kind=typeOf(response),rawText=decode(bytes);
 let text;
 if(kind==='html')text=extractHtml(rawText);
 else if(kind==='json'){let value;try{value=parseUniqueJson(rawText,{maxChars:MAX_JSON_CHARS,maxDepth:32});}catch{fail('BROWSER_WEB_JSON');}text=safeText(JSON.stringify(value));}
 else text=safeText(rawText);
 const rawDigest=await hash(bytes),textDigest=await hash(encoder.encode(text));check(signal);
 const admittedType=kind==='html'?'text/html':kind==='json'?'application/json':(response.headers.get('content-type')??'').toLowerCase().startsWith('text/csv')?'text/csv':'text/plain';
 return Object.freeze({schema:'sutra-browser-source/v1',operation:'fetch',provider:'direct_cors',requestedUrl:url,finalUrl:response.url||url,mediaType:admittedType,parser:kind==='html'?'browser_inert_html_text':kind==='json'?'browser_json_canonical_text':'browser_utf8_text',extractionTruncated:rawText.length>MAX_TEXT,bytes:bytes.length,rawDigest,textDigest,text,retrievedAt:new Date().toISOString(),truthStatus:'unverified',verification:'retrieved_source_claim',qualification:'Credentialless browser CORS retrieval with bounded bytes and inert extraction. Digest integrity does not establish source identity, freshness, semantic support or factual truth.'});
}
const wikiApi='https://en.wikipedia.org/w/api.php';
function wikiArticle(title){return 'https://en.wikipedia.org/wiki/'+encodeURIComponent(title.replaceAll(' ','_'));}
function wikiSearchUrl(query){if(typeof query!=='string'||!query.trim()||query.length>300)fail('BROWSER_WEB_QUERY');const u=new URL(wikiApi);for(const [k,v] of Object.entries({origin:'*',action:'query',list:'search',srsearch:query.trim(),srlimit:'5',format:'json',formatversion:'2'}))u.searchParams.set(k,v);return u;}
function wikiReadUrl(source){if(!source||source.provider!=='wikipedia'||!Number.isSafeInteger(source.pageId)||typeof source.url!=='string'||admitPublicWebUrl(source.url)!==source.url)fail('BROWSER_WEB_SOURCE');const u=new URL(wikiApi);for(const [k,v] of Object.entries({origin:'*',action:'query',prop:'extracts|info',pageids:String(source.pageId),explaintext:'1',inprop:'url',format:'json',formatversion:'2'}))u.searchParams.set(k,v);return u;}
export function previewBrowserWebContact({operation,resource,source}={}){
 if(operation==='fetch'){const url=admitPublicWebUrl(resource);if(!url||url!==resource)fail('BROWSER_WEB_URL');return Object.freeze({operation,destination:new URL(url).origin,resource:url,disclosure:'One credentialless GET for the exact URL; browser CORS must allow it.'});}
 if(operation==='search'){const u=wikiSearchUrl(resource);return Object.freeze({operation,destination:u.origin,resource:u.href,disclosure:'Search query is sent to the English Wikipedia Action API. Coverage is encyclopedia-only, not general web.'});}
 if(operation==='read'){const u=wikiReadUrl(source);return Object.freeze({operation,destination:u.origin,resource:u.href,disclosure:'Previously discovered Wikipedia page ID is sent to the Action API for a plaintext extract.'});}
 fail('BROWSER_WEB_OPERATION');
}
export async function searchBrowserWikipedia(query,{fetchImpl=fetch,signal,timeoutMs}={}){
 const u=wikiSearchUrl(query);
 const {response,bytes}=await get(u.href,{fetchImpl,signal,timeoutMs,maxBytes:131072,expectedKind:'json'});if(typeOf(response)!=='json')fail('BROWSER_WEB_CONTENT_TYPE');
 let data;try{data=parseUniqueJson(decode(bytes),{maxChars:MAX_JSON_CHARS,maxDepth:32});}catch{fail('BROWSER_WEB_JSON');}
 if(!Array.isArray(data?.query?.search))fail('BROWSER_WEB_RESPONSE');
 const results=data.query.search.slice(0,5).map(row=>{
  if(!row||typeof row.title!=='string'||!Number.isSafeInteger(row.pageid))fail('BROWSER_WEB_RESPONSE');
  return Object.freeze({provider:'wikipedia',sourceFamily:'encyclopedia',sourceId:'wikipedia:'+row.pageid,title:safeText(row.title,180),url:wikiArticle(row.title),snippet:safeText(String(row.snippet??'').replace(/<[^>]+>/g,' '),350),pageId:row.pageid});
 });
 const apiDigest=await hash(bytes);check(signal);
 return Object.freeze({schema:'sutra-browser-discovery/v1',operation:'search',coverage:'Wikipedia English encyclopedia only; not general web search.',provider:'wikipedia',query:query.trim(),apiDigest,results,truthStatus:'unverified',qualification:'Search results are discovery leads only and are not admitted evidence.'});
}
export async function readBrowserWikipedia(source,{fetchImpl=fetch,signal,timeoutMs}={}){
 const u=wikiReadUrl(source);
 const {response,bytes}=await get(u.href,{fetchImpl,signal,timeoutMs,maxBytes:MAX_BYTES,expectedKind:'json'});if(typeOf(response)!=='json')fail('BROWSER_WEB_CONTENT_TYPE');
 let data;try{data=parseUniqueJson(decode(bytes),{maxChars:MAX_JSON_CHARS,maxDepth:32});}catch{fail('BROWSER_WEB_JSON');}
 const page=data?.query?.pages?.[0];if(!page||page.missing||page.pageid!==source.pageId||typeof page.extract!=='string')fail('BROWSER_WEB_RESPONSE');
 const text=safeText(page.extract),rawDigest=await hash(bytes),textDigest=await hash(encoder.encode(text));check(signal);const canonical=typeof page.fullurl==='string'&&admitPublicWebUrl(page.fullurl)?page.fullurl:source.url;
 return Object.freeze({schema:'sutra-browser-source/v1',operation:'read',provider:'wikipedia',requestedUrl:source.url,finalUrl:canonical,mediaType:'application/json',parser:'mediawiki_plaintext_extract',extractionTruncated:page.extract.length>MAX_TEXT,bytes:bytes.length,rawDigest,textDigest,text,retrievedAt:new Date().toISOString(),truthStatus:'unverified',verification:'retrieved_source_claim',qualification:'Anonymous MediaWiki Action API retrieval from a previously discovered page. This is a source claim, not independent factual verification.'});
}
export const BROWSER_PUBLIC_WEB_CAPABILITIES=Object.freeze({profile:'sutra-browser-web/v1',exactUrl:{available:true,scope:'CORS-enabled public HTTPS text/HTML/JSON/CSV'},discovery:[{id:'wikipedia',scope:'English encyclopedia',generalWeb:false,modelRequired:false}],credentials:'none',redirects:'refused',maxResponseBytes:MAX_BYTES,maxJsonChars:MAX_JSON_CHARS,maxRequestMs:MAX_TIMEOUT_MS,authority:'NONE'});
