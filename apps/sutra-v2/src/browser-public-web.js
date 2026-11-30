import {admitPublicWebUrl} from '../../../packages/sutra-runtime/web-access.js';

const MAX_BYTES=524288,MAX_TEXT=120000;
const encoder=new TextEncoder();
const hash=async bytes=>'sha256:'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
const fail=code=>{const e=new Error(code);e.code=code;throw e;};
const safeText=(value,max=MAX_TEXT)=>{
 if(typeof value!=='string')fail('BROWSER_WEB_TEXT');
 const clean=value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim();
 if(!clean)fail('BROWSER_WEB_EMPTY');
 return clean.length>max?clean.slice(0,max):clean;
};
async function boundedBytes(response,maxBytes=MAX_BYTES){
 if(!response.ok)fail(response.status===429?'BROWSER_WEB_QUOTA':'BROWSER_WEB_RESPONSE');
 const declared=Number(response.headers.get('content-length'));
 if(Number.isFinite(declared)&&declared>maxBytes)fail('BROWSER_WEB_SIZE');
 if(!response.body){const bytes=new Uint8Array(await response.arrayBuffer());if(bytes.length>maxBytes)fail('BROWSER_WEB_SIZE');return bytes;}
 const reader=response.body.getReader(),chunks=[];let total=0;
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>maxBytes){await reader.cancel();fail('BROWSER_WEB_SIZE');}chunks.push(value);}
 }finally{reader.releaseLock();}
 const out=new Uint8Array(total);let offset=0;for(const chunk of chunks){out.set(chunk,offset);offset+=chunk.length;}return out;
}
function decode(bytes){try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{fail('BROWSER_WEB_ENCODING');}}
function extractHtml(text){
 if(typeof DOMParser==='undefined')return safeText(text.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' '));
 const doc=new DOMParser().parseFromString(text,'text/html');
 for(const node of doc.querySelectorAll('script,style,noscript,template,iframe,object,embed,form'))node.remove();
 return safeText(doc.body?.textContent??'');
}
function typeOf(response){
 const raw=(response.headers.get('content-type')??'').split(';',1)[0].trim().toLowerCase();
 if(['text/plain','text/csv','text/tab-separated-values','text/markdown'].includes(raw))return 'text';
 if(raw==='text/html'||raw==='application/xhtml+xml')return 'html';
 if(raw==='application/json'||raw.endsWith('+json'))return 'json';
 fail('BROWSER_WEB_CONTENT_TYPE');
}
async function get(url,{fetchImpl=fetch,signal,maxBytes=MAX_BYTES}={}){
 let response;try{response=await fetchImpl(url,{method:'GET',credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',headers:{Accept:'application/json,text/plain,text/csv,text/html;q=0.8,*/*;q=0.1'},signal});}
 catch(error){if(signal?.aborted)fail('BROWSER_WEB_CANCELLED');fail('BROWSER_WEB_CORS_OR_NETWORK');}
 if(response.redirected||response.url&&response.url!==url)fail('BROWSER_WEB_REDIRECT');
 const bytes=await boundedBytes(response,maxBytes);return {response,bytes};
}
export async function acquireBrowserPublicUrl(raw,{fetchImpl=fetch,signal}={}){
 const url=admitPublicWebUrl(raw);if(!url||url!==raw)fail('BROWSER_WEB_URL');
 const {response,bytes}=await get(url,{fetchImpl,signal});
 const kind=typeOf(response),rawText=decode(bytes);
 let text;
 if(kind==='html')text=extractHtml(rawText);
 else if(kind==='json'){let value;try{value=JSON.parse(rawText);}catch{fail('BROWSER_WEB_JSON');}text=safeText(JSON.stringify(value));}
 else text=safeText(rawText);
 const admittedType=kind==='html'?'text/html':kind==='json'?'application/json':(response.headers.get('content-type')??'').toLowerCase().startsWith('text/csv')?'text/csv':'text/plain';
 return Object.freeze({schema:'sutra-browser-source/v1',operation:'fetch',provider:'direct_cors',requestedUrl:url,finalUrl:response.url||url,mediaType:admittedType,parser:kind==='html'?'browser_inert_html_text':kind==='json'?'browser_json_canonical_text':'browser_utf8_text',extractionTruncated:rawText.length>MAX_TEXT,bytes:bytes.length,rawDigest:await hash(bytes),textDigest:await hash(encoder.encode(text)),text,retrievedAt:new Date().toISOString(),truthStatus:'unverified',verification:'retrieved_source_claim',qualification:'Credentialless browser CORS retrieval with bounded bytes and inert extraction. Digest integrity does not establish source identity, freshness, semantic support or factual truth.'});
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
export async function searchBrowserWikipedia(query,{fetchImpl=fetch,signal}={}){
 const u=wikiSearchUrl(query);
 const {response,bytes}=await get(u.href,{fetchImpl,signal,maxBytes:131072});if(typeOf(response)!=='json')fail('BROWSER_WEB_CONTENT_TYPE');
 let data;try{data=JSON.parse(decode(bytes));}catch{fail('BROWSER_WEB_JSON');}
 if(!Array.isArray(data?.query?.search))fail('BROWSER_WEB_RESPONSE');
 const results=data.query.search.slice(0,5).map(row=>{
  if(!row||typeof row.title!=='string'||!Number.isSafeInteger(row.pageid))fail('BROWSER_WEB_RESPONSE');
  return Object.freeze({provider:'wikipedia',sourceFamily:'encyclopedia',sourceId:'wikipedia:'+row.pageid,title:safeText(row.title,180),url:wikiArticle(row.title),snippet:safeText(String(row.snippet??'').replace(/<[^>]+>/g,' '),350),pageId:row.pageid});
 });
 return Object.freeze({schema:'sutra-browser-discovery/v1',operation:'search',coverage:'Wikipedia English encyclopedia only; not general web search.',provider:'wikipedia',query:query.trim(),apiDigest:await hash(bytes),results,truthStatus:'unverified',qualification:'Search results are discovery leads only and are not admitted evidence.'});
}
export async function readBrowserWikipedia(source,{fetchImpl=fetch,signal}={}){
 const u=wikiReadUrl(source);
 const {response,bytes}=await get(u.href,{fetchImpl,signal,maxBytes:MAX_BYTES});if(typeOf(response)!=='json')fail('BROWSER_WEB_CONTENT_TYPE');
 let data;try{data=JSON.parse(decode(bytes));}catch{fail('BROWSER_WEB_JSON');}
 const page=data?.query?.pages?.[0];if(!page||page.missing||page.pageid!==source.pageId||typeof page.extract!=='string')fail('BROWSER_WEB_RESPONSE');
 const text=safeText(page.extract),canonical=typeof page.fullurl==='string'&&admitPublicWebUrl(page.fullurl)?page.fullurl:source.url;
 return Object.freeze({schema:'sutra-browser-source/v1',operation:'read',provider:'wikipedia',requestedUrl:source.url,finalUrl:canonical,mediaType:'application/json',parser:'mediawiki_plaintext_extract',extractionTruncated:page.extract.length>MAX_TEXT,bytes:bytes.length,rawDigest:await hash(bytes),textDigest:await hash(encoder.encode(text)),text,retrievedAt:new Date().toISOString(),truthStatus:'unverified',verification:'retrieved_source_claim',qualification:'Anonymous MediaWiki Action API retrieval from a previously discovered page. This is a source claim, not independent factual verification.'});
}
export const BROWSER_PUBLIC_WEB_CAPABILITIES=Object.freeze({profile:'sutra-browser-web/v1',exactUrl:{available:true,scope:'CORS-enabled public HTTPS text/HTML/JSON/CSV'},discovery:[{id:'wikipedia',scope:'English encyclopedia',generalWeb:false,modelRequired:false}],credentials:'none',redirects:'refused',maxResponseBytes:MAX_BYTES,authority:'NONE'});
