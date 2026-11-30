// Guarded Cloudflare Browser Run retrieval candidate.
// This is a separate Tier-A boundary. It does not replace SUTRA's stronger Node pinned-DNS/TLS reader.
// Browser Run sessions are exact-host guardrailed; caller supplied JS, auth, cookies, writes and unrestricted proxying are not exposed.
import {admitPublicResearchUrl} from './public-url-policy.js';

export const BROWSER_RUN_LIMITS=Object.freeze({
 keepAliveMs:10000,
 scriptTimeoutMs:12000,
 navigationTimeoutMs:8000,
 maxRequests:64,
 maxExtractedChars:120000,
 maxLinks:50,
 maxObservedNetworkBytes:4*1024*1024
});
const FAIL=/^[A-Z_]{1,60}$/;
const fail=code=>{throw Object.assign(Error('Browser Run retrieval refused: '+code),{code});};
const utf8=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
export function admitBrowserRunUrl(raw){
 try{return admitPublicResearchUrl(raw);}catch(e){fail('BROWSER_URL');}
}

export function browserRunConfigured(env={}){
 const b=env.SUTRA_BROWSER;
 return env.SUTRA_ENABLE_BROWSER_RETRIEVAL==='true'&&!!b&&typeof b.acquire==='function'&&typeof b.script==='function'&&typeof b.closeSession==='function';
}

async function sha256(value){
 const bytes=await crypto.subtle.digest('SHA-256',utf8.encode(value));
 return 'sha256:'+Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
}

async function boundedJson(response,max=300000){
 const declared=Number(response.headers.get('content-length'));
 if(Number.isFinite(declared)&&declared>max)fail('BROWSER_OUTPUT_LIMIT');
 if(!response.body)fail('BROWSER_OUTPUT');
 const reader=response.body.getReader(),chunks=[];let total=0;
 try{
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   total+=value.byteLength;if(total>max){await reader.cancel();fail('BROWSER_OUTPUT_LIMIT');}
   chunks.push(value);
  }
 }finally{reader.releaseLock?.();}
 const bytes=new Uint8Array(total);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.byteLength;}
 let parsed;try{parsed=JSON.parse(decoder.decode(bytes));}catch{fail('BROWSER_OUTPUT');}
 return parsed;
}

function extractionScript(url){
 const target=JSON.stringify(url),host=JSON.stringify(new URL(url).hostname.toLowerCase()),limits=JSON.stringify(BROWSER_RUN_LIMITS);
 return `async ({browser})=>{
  const target=${target},allowedHost=${host},limits=${limits},allowedOrigin=new URL(target).origin;
  let requests=0,blocked=0,redirectScopeViolation=false;
  // A dedicated context prevents inherited cookies and disables service workers;
  // context-wide interception covers popup requests that page.route alone misses.
  const context=await browser.newContext({serviceWorkers:'block',acceptDownloads:false});
  try{
  const inScope=req=>{
   let u;try{u=new URL(req.url());}catch{return false;}
   return u.protocol==='https:'&&u.origin===allowedOrigin&&u.hostname.toLowerCase()===allowedHost&&!u.username&&!u.password&&!u.port&&['GET','HEAD'].includes(req.method());
  };
  // The guardrail is still the provider network boundary. Playwright redirect
  // interception is not equivalent to a pinned, pre-transfer egress proxy.
  context.on('request',req=>{if(req.redirectedFrom()&&!inScope(req))redirectScopeViolation=true;});
  if(typeof context.routeWebSocket!=='function')throw Error('WebSocket interception unavailable');
  await context.routeWebSocket('**/*',ws=>ws.close({code:1008,reason:'Read-only retrieval'}));
  await context.route('**/*',async route=>{
   const req=route.request(),type=req.resourceType();
   requests++;
   if(requests>limits.maxRequests||!inScope(req)||!['document','script','stylesheet','xhr','fetch','other'].includes(type)){blocked++;await route.abort();return;}
   let headers;try{headers=await req.allHeaders();}catch{blocked++;await route.abort();return;}
   if(headers.authorization||headers['proxy-authorization']||headers.cookie){blocked++;await route.abort();return;}
   await route.continue();
  });
  const page=await context.newPage();
  page.setDefaultNavigationTimeout(limits.navigationTimeoutMs);
  page.setDefaultTimeout(Math.min(limits.navigationTimeoutMs,6000));
  page.on('download',download=>{void download.cancel().catch(()=>{});});
  page.on('popup',popup=>{void popup.close().catch(()=>{});});
  const response=await page.goto(target,{waitUntil:'domcontentloaded',timeout:limits.navigationTimeoutMs});
  const result=await page.evaluate(({maxExtractedChars,maxLinks})=>{
   const clean=s=>String(s??'').replace(/\\s+/g,' ').trim();
   const text=clean(document.body?.innerText||document.documentElement?.innerText||'');
   const links=[];for(const node of document.querySelectorAll('a[href]')){if(links.length>=maxLinks)break;try{links.push(new URL(node.getAttribute('href'),location.href).href);}catch{}}
   const metadata={title:clean(document.title).slice(0,500),description:clean(document.querySelector('meta[name="description"]')?.content).slice(0,1000),canonical:document.querySelector('link[rel="canonical"]')?.href||null};
   const entries=[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')];
   let observed=0,measured=0;for(const e of entries){const n=Number(e.transferSize);if(Number.isFinite(n)&&n>0){observed+=n;measured++;}}
   return {finalUrl:location.href,mediaType:document.contentType||'text/html',text:text.slice(0,maxExtractedChars),textTruncated:text.length>maxExtractedChars,links,metadata,observedNetworkBytes:observed,measuredEntries:measured};
  },{maxExtractedChars:limits.maxExtractedChars,maxLinks:limits.maxLinks});
  return {...result,status:response?.status()??0,requests,blockedRequests:blocked,redirectScopeViolation};
  }finally{await context.close();}
 }`;
}

export async function retrieveWithBrowserRun(raw,{binding,signal}={}){
 if(!binding||typeof binding.acquire!=='function'||typeof binding.script!=='function'||typeof binding.closeSession!=='function')fail('BROWSER_NOT_CONFIGURED');
 const requestedUrl=admitBrowserRunUrl(raw),host=new URL(requestedUrl).hostname.toLowerCase();
 if(signal?.aborted)fail('CANCELLED');
 let sessionId=null;
 try{
  const session=await binding.acquire({keepAlive:BROWSER_RUN_LIMITS.keepAliveMs,guardrails:{allowedDomains:[host]},targets:true});
  sessionId=session?.sessionId;
  if(typeof sessionId!=='string'||!sessionId)fail('BROWSER_ACQUIRE');
  if(signal?.aborted)fail('CANCELLED');
  const response=await binding.script(extractionScript(requestedUrl),{sessionId,library:'playwright',timeout:BROWSER_RUN_LIMITS.scriptTimeoutMs});
  if(signal?.aborted)fail('CANCELLED');
  if(!(response instanceof Response))fail('BROWSER_OUTPUT');
  if(!response.ok)fail(response.status===408?'BROWSER_TIMEOUT':response.status===429?'BROWSER_RATE_LIMIT':'BROWSER_EXECUTION');
  const payload=await boundedJson(response),result=payload?.success===true?payload.result:null;
  if(!result||typeof result!=='object'||Array.isArray(result))fail('BROWSER_OUTPUT');
  const finalUrl=admitBrowserRunUrl(result.finalUrl);
  if(new URL(finalUrl).hostname.toLowerCase()!==host)fail('BROWSER_REDIRECT_SCOPE');
  if(result.redirectScopeViolation===true)fail('BROWSER_REDIRECT_SCOPE');
  if(!Number.isInteger(result.status)||result.status<200||result.status>=300)fail('BROWSER_HTTP');
  if(!['text/html','application/xhtml+xml'].includes(String(result.mediaType).toLowerCase()))fail('BROWSER_MEDIA');
  if(typeof result.text!=='string'||!result.text.trim()||result.text.length>BROWSER_RUN_LIMITS.maxExtractedChars)fail('BROWSER_OUTPUT');
  if(!Array.isArray(result.links)||result.links.length>BROWSER_RUN_LIMITS.maxLinks||result.links.some(x=>typeof x!=='string'||x.length>2048))fail('BROWSER_OUTPUT');
  if(!Number.isSafeInteger(result.requests)||result.requests<1||result.requests>BROWSER_RUN_LIMITS.maxRequests)fail('BROWSER_OUTPUT');
  const observed=Number.isSafeInteger(result.observedNetworkBytes)&&result.observedNetworkBytes>=0?result.observedNetworkBytes:null;
  if(observed!==null&&observed>BROWSER_RUN_LIMITS.maxObservedNetworkBytes)fail('BROWSER_NETWORK_LIMIT');
  const textDigest=await sha256(result.text);
  // Browser Run does not expose the original response bytes through this bounded extraction path.
  // Preserve a digest of the exact rendered extraction record instead of mislabelling it as wire bytes.
  const rawDigest=await sha256(JSON.stringify({schema:'sutra-rendered-extraction-record/v1',requestedUrl,finalUrl,status:result.status,
   mediaType:String(result.mediaType).toLowerCase(),metadata:result.metadata??{},text:result.text,textTruncated:result.textTruncated===true,links:result.links}));
  return Object.freeze({
   requestedUrl,finalUrl,retrievalMode:'cloudflare_browser_run',rendered:true,retrievalTimestamp:new Date().toISOString(),
   mediaType:String(result.mediaType).toLowerCase(),sourceBytes:observed,extractedTextDigest:textDigest,textDigest,rawDigest,rawDigestKind:'rendered_extraction_record',
   text:result.text,links:Object.freeze(result.links),metadata:Object.freeze(result.metadata&&typeof result.metadata==='object'?result.metadata:{}),
   textTruncated:result.textTruncated===true,requests:result.requests,blockedRequests:Number.isSafeInteger(result.blockedRequests)?result.blockedRequests:null,
   browserSubresourceBytesMeasured:observed!==null&&result.measuredEntries>0,
   egressPolicy:Object.freeze({mode:'browser_run_guardrails_exact_host',allowedDomains:Object.freeze([host]),dnsIpPinning:false}),
   evidenceStatus:'RETRIEVED_UNVERIFIED',authority:'NONE'
  });
 }catch(e){
  if(signal?.aborted)fail('CANCELLED');
  if(e?.code&&FAIL.test(e.code))throw e;
  fail('BROWSER_UNAVAILABLE');
 }finally{
  if(sessionId){try{await binding.closeSession(sessionId);}catch{}}
 }
}
