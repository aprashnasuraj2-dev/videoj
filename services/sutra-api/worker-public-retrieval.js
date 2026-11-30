// Bounded static exact-URL retrieval for the Cloudflare Worker.
// Network authority is the Workers outbound HTTP proxy; this module never acts as an unrestricted relay.
import {scanHtmlCore} from '../../packages/sutra-research/html-parser-core.js';
import {secretLikeDiscoveryInput} from '../../packages/sutra-research/provider-contract.js';
import {admitPublicResearchUrl} from './public-url-policy.js';
import {ROBOTS_BYTES,robotsAllows} from '../../packages/sutra-research/robots-policy.js';

export const WORKER_FETCH_LIMITS=Object.freeze({
 timeoutMs:8000,
 maxRedirects:2,
 maxBodyBytes:768*1024,
 maxPolicyBytes:ROBOTS_BYTES,
 maxNetworkBytes:768*1024+ROBOTS_BYTES,
 maxExtractedChars:120000,
 maxLinks:40
});
const FAIL=/^[A-Z_]{1,60}$/;
const fail=code=>{throw Object.assign(Error('Worker public retrieval refused: '+code),{code});};
const utf8=new TextEncoder();
const decoder=new TextDecoder('utf-8',{fatal:true});
const sha256Bytes=async bytes=>'sha256:'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const sha256=async value=>sha256Bytes(utf8.encode(value));

export function workerStaticConfigured(env={}){
 return env.SUTRA_ENABLE_STATIC_RETRIEVAL==='true';
}

function mimeOf(response){
 const raw=(response.headers.get('content-type')??'').trim().toLowerCase();
 const [type,...params]=raw.split(';').map(x=>x.trim()).filter(Boolean);
 if(!['text/html','application/xhtml+xml','text/plain','application/json'].includes(type))fail('STATIC_MEDIA');
 const charset=params.find(x=>x.startsWith('charset='));
 if(charset&&!['charset=utf-8','charset=utf8','charset=us-ascii'].includes(charset))fail('STATIC_CHARSET');
 return type;
}

async function boundedBody(response,signal,maxBytes=WORKER_FETCH_LIMITS.maxBodyBytes){
 const declared=response.headers.get('content-length');
 if(declared!==null){
  const n=Number(declared);if(!Number.isSafeInteger(n)||n<0||n>maxBytes)fail('STATIC_BODY_LIMIT');
 }
 if(!response.body)fail('STATIC_BODY');
 const reader=response.body.getReader(),parts=[];let total=0;
 try{
  for(;;){
   if(signal?.aborted){await reader.cancel();fail('CANCELLED');}
   const {done,value}=await reader.read();if(done)break;
   if(!(value instanceof Uint8Array))fail('STATIC_BODY');
   total+=value.byteLength;
   if(total>maxBytes){await reader.cancel();fail('STATIC_BODY_LIMIT');}
   parts.push(value);
  }
 }finally{reader.releaseLock?.();}
 const bytes=new Uint8Array(total);let at=0;for(const part of parts){bytes.set(part,at);at+=part.byteLength;}
 return bytes;
}

function normalizePlain(value){
 const text=value.replace(/\r\n?/g,'\n').replace(/[\u0000\ud800-\udfff]/gu,'').trim();
 return {text,links:[],metadata:Object.freeze({})};
}

async function readRobotsFor(target,fetchImpl,signal){
 const origin=new URL(target).origin;let current=new URL('/robots.txt',origin).href,redirects=0,policyBytes=0;
 for(;;){
  const response=await fetchImpl(current,{method:'GET',redirect:'manual',cache:'no-store',headers:{Accept:'text/plain'},signal});
  if(!(response instanceof Response))fail('STATIC_ROBOTS_RESPONSE');
  if(response.status>=300&&response.status<400){
   if(redirects++>=WORKER_FETCH_LIMITS.maxRedirects)fail('STATIC_ROBOTS_REDIRECT_LIMIT');
   const location=response.headers.get('location');if(!location)fail('STATIC_ROBOTS_REDIRECT');
   const next=admitPublicResearchUrl(new URL(location,current).href);
   if(new URL(next).origin!==origin)fail('STATIC_ROBOTS_REDIRECT_SCOPE');
   try{await response.body?.cancel();}catch{}
   current=next;continue;
  }
  if(response.status===404||response.status===410){try{await response.body?.cancel();}catch{}return {status:response.status,text:'',bytes:0};}
  if(response.status!==200)fail('STATIC_ROBOTS_RESPONSE');
  const raw=(response.headers.get('content-type')??'').toLowerCase();
  if(raw&&!raw.startsWith('text/plain'))fail('STATIC_ROBOTS_MEDIA');
  const bytes=await boundedBody(response,signal,WORKER_FETCH_LIMITS.maxPolicyBytes);policyBytes=bytes.byteLength;
  let text;try{text=decoder.decode(bytes);}catch{fail('STATIC_ROBOTS_CHARSET');}
  return {status:200,text,bytes:policyBytes};
 }
}
export async function retrieveWithWorkerFetch(raw,{fetchImpl=fetch,signal}={}){
 const requestedUrl=admitPublicResearchUrl(raw);let current=requestedUrl,response=null,redirects=0;
 const timeout=AbortSignal.timeout(WORKER_FETCH_LIMITS.timeoutMs);
 const combined=signal?AbortSignal.any([signal,timeout]):timeout;
 try{
  const robots=await readRobotsFor(requestedUrl,fetchImpl,combined);
  const targetPath=new URL(requestedUrl).pathname+new URL(requestedUrl).search;
  if(!robotsAllows(robots.text,targetPath))fail('STATIC_ROBOTS');
  for(;;){
   if(combined.aborted)fail(signal?.aborted?'CANCELLED':'STATIC_TIMEOUT');
   response=await fetchImpl(current,{method:'GET',redirect:'manual',cache:'no-store',headers:{Accept:'text/html,application/xhtml+xml,text/plain,application/json;q=0.8'},signal:combined});
   if(!(response instanceof Response))fail('STATIC_RESPONSE');
   if(response.status>=300&&response.status<400){
    if(redirects++>=WORKER_FETCH_LIMITS.maxRedirects)fail('STATIC_REDIRECT_LIMIT');
    const location=response.headers.get('location');if(!location)fail('STATIC_REDIRECT');
    const next=admitPublicResearchUrl(new URL(location,current).href);
    // Cross-host navigation requires a new exact-source approval; do not silently broaden authority.
    if(new URL(next).hostname.toLowerCase()!==new URL(current).hostname.toLowerCase())fail('STATIC_REDIRECT_SCOPE');
    try{await response.body?.cancel();}catch{}
    current=next;continue;
   }
   break;
  }
  if(response.status<200||response.status>=300)fail('STATIC_HTTP');
  const mediaType=mimeOf(response),bytes=await boundedBody(response,combined);
  let rawText;try{rawText=decoder.decode(bytes);}catch{fail('STATIC_CHARSET');}
  let parsed;
  if(mediaType==='text/html'||mediaType==='application/xhtml+xml'){
   try{
    parsed=scanHtmlCore(rawText,current,{
     allowCrossOriginLinks:false,allowQuery:false,
     admitDocumentURL:value=>admitPublicResearchUrl(value),
     secretLike:secretLikeDiscoveryInput
    });
   }catch{fail('STATIC_EXTRACTION');}
  }else parsed=normalizePlain(rawText);
  const fullText=String(parsed.text??'').trim();if(!fullText)fail('STATIC_EMPTY');
  const text=fullText.slice(0,WORKER_FETCH_LIMITS.maxExtractedChars),textTruncated=fullText.length>text.length;
  const [rawDigest,fullTextDigest,textDigest]=await Promise.all([sha256Bytes(bytes),sha256(fullText),sha256(text)]);
  return Object.freeze({
   requestedUrl,finalUrl:current,retrievalMode:'worker_public_fetch',rendered:false,retrievalTimestamp:new Date().toISOString(),
   mediaType,sourceBytes:bytes.byteLength,rawDigest,rawDigestKind:'retrieved_response_body',fullTextDigest,textDigest,extractedTextDigest:textDigest,
   text,textTruncated,links:Object.freeze((parsed.links??[]).slice(0,WORKER_FETCH_LIMITS.maxLinks)),metadata:Object.freeze(parsed.metadata??{}),
   status:response.status,redirects,robotsStatus:robots.status,policyBytes:robots.bytes,evidenceStatus:'RETRIEVED_UNVERIFIED',authority:'NONE',
   egressPolicy:Object.freeze({mode:'cloudflare_worker_public_http_proxy',publicInternetOnly:true,dnsIpPinning:false})
  });
 }catch(e){
  if(signal?.aborted)fail('CANCELLED');
  if(timeout.aborted&&e?.code!=='CANCELLED')fail('STATIC_TIMEOUT');
  if(e?.code&&FAIL.test(e.code))throw e;
  fail('STATIC_UNAVAILABLE');
 }
}
