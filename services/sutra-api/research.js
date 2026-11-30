// Cloudflare-safe public discovery adapter.
// This module intentionally does NOT import the Node research host, DNS pinning, arbitrary URL reader,
// PDF/OCR stack, or browser renderer. It can only contact fixed provider endpoints declared below.
import {
 DISCOVERY_BACKENDS,PUBLIC_DISCOVERY_BACKENDS,SEARCH_BYTES,discoveryBackendCategory,
 estimatedSearchCostMicros,validateDiscoveryQuery,validDiscoveryCredential,secretLikeDiscoveryInput
} from '../../packages/sutra-research/provider-contract.js';
import {selectResearchBackends} from '../../packages/sutra-research/research-source-router.js';
import {researchQuotaLimits,browserQuotaLimits,admissionWindow,ADMISSION_MS} from './quota.js';
import {readQuotaReply} from './quota-transport.js';
import {clientKeyForRequest} from './inference.js';
import {browserRunConfigured,retrieveWithBrowserRun,BROWSER_RUN_LIMITS} from './browser-run-retrieval.js';
import {admitPublicResearchUrl} from './public-url-policy.js';
import {workerStaticConfigured,retrieveWithWorkerFetch,WORKER_FETCH_LIMITS} from './worker-public-retrieval.js';

const fail=code=>{throw Object.assign(Error('Worker research refused: '+code),{code});};
const EXACT=(value,keys)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
const utf8=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const PUBLIC=new Set(PUBLIC_DISCOVERY_BACKENDS);
const SAFE_FAILURE=/^[A-Z_]{1,60}$/;
const WORKER_SEARCH_FANOUT=3;
const FIXED=Object.freeze({
 brave:{origin:'https://api.search.brave.com',path:'/res/v1/web/search',method:'GET',types:['application/json']},
 tavily:{origin:'https://api.tavily.com',path:'/search',method:'POST',types:['application/json']},
 openalex:{origin:'https://api.openalex.org',path:'/works',method:'GET',types:['application/json']},
 crossref:{origin:'https://api.crossref.org',path:'/works',method:'GET',types:['application/json']},
 europepmc:{origin:'https://www.ebi.ac.uk',path:'/europepmc/webservices/rest/search',method:'GET',types:['application/json']},
 semanticscholar:{origin:'https://api.semanticscholar.org',path:'/graph/v1/paper/search',method:'GET',types:['application/json']},
 arxiv:{origin:'https://export.arxiv.org',path:'/api/query',method:'GET',types:['application/atom+xml','application/xml','text/xml']},
 wikipedia:{origin:'https://en.wikipedia.org',path:'/w/api.php',method:'GET',types:['application/json']}
});
const CREDENTIAL_ENV=Object.freeze({brave:'SUTRA_SEARCH_BRAVE',tavily:'SUTRA_SEARCH_TAVILY',openalex:'SUTRA_SEARCH_OPENALEX',semanticscholar:'SUTRA_SEARCH_SEMANTICSCHOLAR'});
const trim=(x,n=300)=>typeof x==='string'?x.trim().slice(0,n):'';
const year=x=>Number.isSafeInteger(x)&&x>=1500&&x<=2200?x:null;
const DOI=x=>typeof x==='string'&&/^10\.\d{4,9}\/[A-Za-z0-9._;()/:+-]{1,190}$/i.test(x)?x:null;
const safeCode=e=>typeof e?.code==='string'&&SAFE_FAILURE.test(e.code)?e.code:'PROVIDER_UNAVAILABLE';
const urlFor=(origin,path,params)=>{const u=new URL(path,origin);for(const [k,v] of Object.entries(params))if(v!==undefined)u.searchParams.set(k,String(v));return u;};

function credentials(env={}){
 const out={};
 for(const [id,key] of Object.entries(CREDENTIAL_ENV)){
  const value=env[key];
  if(value===undefined||value==='')continue;
  if(!validDiscoveryCredential(value))fail('RESEARCH_CONFIG');
  out[id]=value;
 }
 return Object.freeze(out);
}
function admittedBackendIds(env={}){
 const raw=env.SUTRA_RESEARCH_BACKENDS;
 if(raw===undefined)return DISCOVERY_BACKENDS;
 if(typeof raw!=='string'||!raw||raw.length>256||raw.trim()!==raw)fail('RESEARCH_CONFIG');
 const ids=raw.split(',');
 if(ids.some(id=>!id||id.trim()!==id||!DISCOVERY_BACKENDS.includes(id))||new Set(ids).size!==ids.length)fail('RESEARCH_CONFIG');
 return ids;
}
export function configuredResearchBackends(env={}){
 const c=credentials(env),requested=admittedBackendIds(env),available=requested.filter(id=>PUBLIC.has(id)||typeof c[id]==='string');
 if(env.SUTRA_RESEARCH_BACKENDS!==undefined&&!available.length)fail('RESEARCH_CONFIG');
 return Object.freeze(available);
}
function researchSecret(env={}){
 const value=env.SUTRA_RESEARCH_APPROVAL_SECRET;
 if(typeof value!=='string'||value.length<32||value.length>512)return null;
 return value;
}
function safeDiscoveryUrl(raw){
 if(typeof raw!=='string'||raw.length>2048||/[\u0000-\u0020\u007f\\]/.test(raw)||secretLikeDiscoveryInput(raw))return null;
 let u;try{u=new URL(raw);}catch{return null;}
 const host=u.hostname.toLowerCase();
 if(u.protocol!=='https:'||u.username||u.password||u.port||host.length>253||host.startsWith('[')||/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)||!host.includes('.')||host.endsWith('.')||/(?:^|\.)(?:localhost|local|internal|lan|home|onion|test|invalid|example|arpa)$/.test(host))return null;
 if(!host.split('.').every(x=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x)))return null;
 u.hash='';return u.href;
}
const doiLink=raw=>{const doi=DOI(raw);return doi?'https://doi.org/'+doi:null;};
function record(url,title,provider,rank,extra={}){
 const admitted=safeDiscoveryUrl(url);if(!admitted)return null;
 return {url:admitted,title:trim(title),provider,rank,...extra};
}
function xmlValue(raw,tag){
 const match=new RegExp('<'+tag+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/'+tag+'>','i').exec(raw);
 if(!match)return '';
 return match[1].replace(/<[^>]*>/g,' ').replace(/&(?:amp|lt|gt|quot|apos|#\d{1,7}|#x[0-9a-f]{1,6});/gi,x=>{
  const named={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"},v=x.slice(1,-1).toLowerCase();
  if(named[v])return named[v];
  if(v[0]==='#'){const num=v[1]==='x'?parseInt(v.slice(2),16):Number(v.slice(1));return Number.isInteger(num)&&num>0&&num<=0x10ffff&&!(num>=0xd800&&num<=0xdfff)?String.fromCodePoint(num):'';}
  return x;
 }).replace(/\s+/g,' ').trim().slice(0,300);
}
function fromArxivXml(text,id){
 if(/<!DOCTYPE|<!ENTITY/i.test(text))fail('PROVIDER_RESPONSE');
 const out=[];let index=0;
 while(out.length<10){
  const a=text.indexOf('<entry>',index);if(a<0)break;
  const b=text.indexOf('</entry>',a+7);if(b<0||b-a>24000)fail('PROVIDER_RESPONSE');
  const entry=text.slice(a+7,b);index=b+8;
  const r=record(xmlValue(entry,'id'),xmlValue(entry,'title'),id,out.length+1,{publisher:'arXiv',sourceFamily:'preprint',publicationYear:year(Number(xmlValue(entry,'published').slice(0,4)))});
  if(r)out.push(r);
 }
 return out;
}
function normalizeJson(id,data){
 let rows;
 if(id==='brave')rows=data?.web?.results;
 else if(id==='tavily')rows=data?.results;
 else if(id==='wikipedia')rows=data?.query?.pages??data?.query?.search;
 else if(id==='crossref')rows=data?.message?.items;
 else if(id==='openalex')rows=data?.results;
 else if(id==='europepmc')rows=data?.resultList?.result;
 else if(id==='semanticscholar')rows=data?.data;
 if(!Array.isArray(rows))fail('PROVIDER_RESPONSE');
 if(id==='brave'||id==='tavily')return rows.slice(0,10).map((x,i)=>record(x?.url,x?.title,id,i+1,{sourceFamily:'general_web'})).filter(Boolean);
 if(id==='wikipedia')return rows.slice(0,10).map((x,i)=>record(typeof x?.title==='string'&&x.title.length<=250?'https://en.wikipedia.org/wiki/'+encodeURIComponent(x.title.replaceAll(' ','_')):null,x?.title,id,i+1,{sourceFamily:'encyclopedia'})).filter(Boolean);
 if(id==='crossref')return rows.slice(0,10).map((x,i)=>record(safeDiscoveryUrl(x?.URL)||doiLink(x?.DOI),Array.isArray(x?.title)?x.title[0]:x?.title,id,i+1,{doi:DOI(x?.DOI),publisher:trim(x?.publisher,120),publicationYear:year(x?.published?.['date-parts']?.[0]?.[0]),sourceFamily:'scholarly_metadata'})).filter(Boolean);
 if(id==='openalex')return rows.slice(0,10).map((x,i)=>record(safeDiscoveryUrl(x?.best_oa_location?.landing_page_url)||safeDiscoveryUrl(x?.primary_location?.landing_page_url)||safeDiscoveryUrl(x?.doi)||safeDiscoveryUrl(x?.id),x?.title||x?.display_name,id,i+1,{doi:DOI(typeof x?.doi==='string'?x.doi.replace(/^https?:\/\/doi\.org\//i,''):null),publisher:trim(x?.primary_location?.source?.display_name,120),publicationYear:year(x?.publication_year),sourceFamily:'scholarly_index',openAccessReported:x?.open_access?.is_oa===true})).filter(Boolean);
 if(id==='europepmc')return rows.slice(0,10).map((x,i)=>{const page=x?.id?'https://europepmc.org/article/'+encodeURIComponent(x.source??'MED')+'/'+encodeURIComponent(x.id):null;return record(x?.id&&x?.isOpenAccess==='Y'?page:doiLink(x?.doi)||page,x?.title,id,i+1,{doi:DOI(x?.doi),publisher:trim(x?.journalTitle,120),publicationYear:year(Number(x?.pubYear)),sourceFamily:'biomedical_index',openAccessReported:x?.isOpenAccess==='Y'});}).filter(Boolean);
 if(id==='semanticscholar')return rows.slice(0,10).map((x,i)=>record(x?.url||doiLink(x?.externalIds?.DOI),x?.title,id,i+1,{doi:DOI(x?.externalIds?.DOI),publisher:trim(x?.venue,120),publicationYear:year(x?.year),sourceFamily:'citation_index',openAccessReported:x?.isOpenAccess===true})).filter(Boolean);
 fail('PROVIDER_RESPONSE');
}
function providerRequest(id,query,c){
 const key=c[id];let url,method='GET',headers={Accept:FIXED[id].types[0]},body;
 if(id==='brave'){url=urlFor(FIXED[id].origin,FIXED[id].path,{q:query,count:10});headers['X-Subscription-Token']=key;}
 else if(id==='tavily'){url=new URL(FIXED[id].path,FIXED[id].origin);method='POST';body=JSON.stringify({query,search_depth:'basic',max_results:10,include_answer:false,include_raw_content:false,auto_parameters:false});headers={Accept:'application/json',Authorization:'Bearer '+key,'Content-Type':'application/json'};}
 else if(id==='wikipedia')url=urlFor(FIXED[id].origin,FIXED[id].path,{action:'query',list:'search',srsearch:query,srlimit:10,format:'json',formatversion:2});
 else if(id==='crossref')url=urlFor(FIXED[id].origin,FIXED[id].path,{'query.bibliographic':query,rows:8,select:'DOI,title,URL,publisher,issued,published'});
 else if(id==='openalex')url=urlFor(FIXED[id].origin,FIXED[id].path,{search:query,per_page:8,select:'id,title,doi,primary_location,best_oa_location,publication_year,open_access',...(key?{api_key:key}:{})});
 else if(id==='europepmc')url=urlFor(FIXED[id].origin,FIXED[id].path,{query,format:'json',pageSize:8,resultType:'lite'});
 else if(id==='semanticscholar'){url=urlFor(FIXED[id].origin,FIXED[id].path,{query,limit:8,fields:'title,url,externalIds,year,venue,isOpenAccess'});if(key)headers['x-api-key']=key;}
 else if(id==='arxiv'){const terms=(query.match(/[\p{L}\p{N}]{3,}/gu)??[]).slice(0,5);if(!terms.length)fail('QUERY');url=urlFor(FIXED[id].origin,FIXED[id].path,{search_query:terms.map(w=>'all:'+w).join(' AND '),start:0,max_results:8});headers={Accept:'application/atom+xml'};}
 else fail('BACKEND');
 const fixed=FIXED[id];
 if(url.origin!==fixed.origin||url.pathname!==fixed.path||method!==fixed.method)fail('FIXED_ENDPOINT');
 return {url,method,headers,body};
}
async function boundedBody(response,maxBytes=SEARCH_BYTES){
 const declared=Number(response.headers.get('content-length'));
 if(Number.isFinite(declared)&&declared>maxBytes)fail('PROVIDER_RESPONSE_SIZE');
 if(!response.body)fail('PROVIDER_RESPONSE');
 const reader=response.body.getReader(),chunks=[];let total=0;
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>maxBytes){await reader.cancel();fail('PROVIDER_RESPONSE_SIZE');}chunks.push(value);}
 }finally{reader.releaseLock?.();}
 const out=new Uint8Array(total);let offset=0;for(const chunk of chunks){out.set(chunk,offset);offset+=chunk.byteLength;}return out;
}
async function fixedFetch(id,query,c,{signal,fetchImpl=fetch}={}){
 const request=providerRequest(id,query,c),controller=new AbortController();
 const abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 const timer=setTimeout(()=>controller.abort(),8000);
 try{
  const response=await fetchImpl(request.url,{method:request.method,headers:request.headers,body:request.body,redirect:'manual',signal:controller.signal});
  if(response.status>=300&&response.status<400)fail('PROVIDER_REDIRECT');
  if(!response.ok)fail(response.status===429?'PROVIDER_RATE_LIMIT':'PROVIDER_HTTP');
  const type=(response.headers.get('content-type')??'').split(';')[0].trim().toLowerCase();
  if(!FIXED[id].types.includes(type))fail('PROVIDER_CONTENT_TYPE');
  const body=await boundedBody(response),text=decoder.decode(body);
  if(id==='arxiv')return {rows:fromArxivXml(text,id),bytes:body.byteLength};
  let data;try{data=JSON.parse(text);}catch{fail('PROVIDER_RESPONSE');}
  return {rows:normalizeJson(id,data),bytes:body.byteLength};
 }catch(e){if(controller.signal.aborted)fail(signal?.aborted?'CANCELLED':'PROVIDER_TIMEOUT');throw e;}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
function requestInput(input,available,{browserEnabled=false,staticEnabled=false}={}){
 if(!input||typeof input!=='object'||Array.isArray(input)||typeof input.resource!=='string'||input.resource.length>2048||
   !['operation','resource','backend','render'].every(k=>Object.hasOwn(input,k))||Object.keys(input).some(k=>!['operation','resource','backend','render','discovery'].includes(k)))fail('WEB_CAPABILITY');
 if(input.operation==='search'){
  if(input.discovery!==undefined||input.render!==false||!['auto',...available].includes(input.backend)||input.resource.length>1000)fail('WEB_CAPABILITY');
  validateDiscoveryQuery(input.resource);return Object.freeze({operation:'search',resource:input.resource,backend:input.backend,render:false});
 }
 if(input.operation==='fetch'){
  if(input.backend!==null||typeof input.render!=='boolean'||(input.render?!browserEnabled:!staticEnabled))fail('WEB_CAPABILITY');
  const resource=admitPublicResearchUrl(input.resource);let discovery;
  if(input.discovery!==undefined){
   const d=input.discovery;
   if(!EXACT(d,['provider','query','candidateUrl'])||!DISCOVERY_BACKENDS.includes(d.provider)||typeof d.query!=='string'||typeof d.candidateUrl!=='string')fail('WEB_CAPABILITY');
   validateDiscoveryQuery(d.query);const candidateUrl=admitPublicResearchUrl(d.candidateUrl);
   if(candidateUrl!==resource)fail('WEB_CAPABILITY');
   discovery=Object.freeze({provider:d.provider,query:d.query,candidateUrl});
  }
  return Object.freeze({operation:'fetch',resource,backend:null,render:input.render,...(discovery?{discovery}:{})});
 }
 fail('WEB_CAPABILITY');
}
async function sha256Hex(value){const bytes=await crypto.subtle.digest('SHA-256',utf8.encode(value));return [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,'0')).join('');}
async function digest(value){return 'sha256:'+await sha256Hex(value);}
const hexBytes=bytes=>[...bytes].map(x=>x.toString(16).padStart(2,'0')).join('');
async function hmacBytes(secret,value){
 const key=await crypto.subtle.importKey('raw',utf8.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return new Uint8Array(await crypto.subtle.sign('HMAC',key,utf8.encode(value)));
}
async function hmacHex(secret,value){return hexBytes(await hmacBytes(secret,value));}
const b64url=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function unb64url(value){if(typeof value!=='string'||!/^[-_A-Za-z0-9]+$/.test(value))fail('APPROVAL');const raw=atob(value.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(value.length/4)*4,'='));return Uint8Array.from(raw,c=>c.charCodeAt(0));}
async function signApproval(secret,payload){
 const encoded=b64url(utf8.encode(JSON.stringify(payload))),sig=b64url(await hmacBytes(secret,encoded));return encoded+'.'+sig;
}
async function verifyApproval(secret,token){
 if(typeof token!=='string'||token.length>6000)fail('APPROVAL');
 const [encoded,sig,...rest]=token.split('.');if(rest.length||!encoded||!sig)fail('APPROVAL');
 const key=await crypto.subtle.importKey('raw',utf8.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 let signature;try{signature=unb64url(sig);}catch{fail('APPROVAL');}
 const ok=await crypto.subtle.verify('HMAC',key,signature,utf8.encode(encoded));if(!ok)fail('APPROVAL');
 let payload;try{payload=JSON.parse(decoder.decode(unb64url(encoded)));}catch{fail('APPROVAL');}
 if(!payload||payload.v!==1||!Number.isSafeInteger(payload.exp)||Date.now()>=payload.exp)fail('APPROVAL');
 return payload;
}
function researchRuntime(env={}){
 const secret=researchSecret(env),limits=researchQuotaLimits(env);
 if(!secret||typeof env.SUTRA_CLIENT_HASH_SECRET!=='string'||env.SUTRA_CLIENT_HASH_SECRET.length<32||!limits||!env.SUTRA_QUOTA||typeof env.SUTRA_QUOTA.idFromName!=='function'||typeof env.SUTRA_QUOTA.get!=='function')fail('RESEARCH_NOT_CONFIGURED');
 return {secret,limits};
}
export async function researchCapabilities(env={},origin='https://invalid.local'){
 const {secret,limits}=researchRuntime(env),available=configuredResearchBackends(env),generalWeb=available.includes('brave')||available.includes('tavily'),browserLimits=browserQuotaLimits(env);
 const staticEnabled=workerStaticConfigured(env),browserEnabled=browserRunConfigured(env)&&!!browserLimits,fetchEnabled=staticEnabled||browserEnabled;
 return Object.freeze({
  schema:'sutra-web-access-capabilities/v1',actors:['user'],operations:fetchEnabled?['search','fetch']:['search'],searchBackends:['auto',...available],
  staticHttp:staticEnabled?'worker_public_fetch_guarded':'unavailable',jsRendering:browserEnabled?'browser_run_guarded':'unavailable',maxConcurrentOperations:limits.maxConcurrent,pdfExtraction:'unavailable',
  executionMode:'synchronous_worker',fullTextFetch:fetchEnabled,generalWeb,authority:'NONE',
  retrievalSecurity:fetchEnabled?Object.freeze({publicHttpsOnly:true,workerPublicInternetBoundary:staticEnabled,exactHostnameGuardrails:browserEnabled,crossOriginSubresources:false,callerJavascript:false,callerAuthentication:false,dnsIpPinning:false}):null,
  researchBudget:Object.freeze({dailySessions:limits.max,perClientDailySessions:limits.perClient,maxConcurrentSessions:limits.maxConcurrent,maxProviderFanout:WORKER_SEARCH_FANOUT}),
  staticRetrievalBudget:staticEnabled?Object.freeze({maxNetworkBytes:WORKER_FETCH_LIMITS.maxNetworkBytes,maxBodyBytes:WORKER_FETCH_LIMITS.maxBodyBytes,maxRobotsBytes:WORKER_FETCH_LIMITS.maxPolicyBytes,maxRedirects:WORKER_FETCH_LIMITS.maxRedirects,maxDurationSeconds:Math.ceil(WORKER_FETCH_LIMITS.timeoutMs/1000)}):null,
  browserBudget:browserEnabled?Object.freeze({dailyRetrievals:browserLimits.max,perClientDailyRetrievals:browserLimits.perClient,maxConcurrentRetrievals:browserLimits.maxConcurrent,minStartIntervalMs:browserLimits.minIntervalMs,maxScriptSeconds:Math.ceil(BROWSER_RUN_LIMITS.scriptTimeoutMs/1000)}):null,
  sessionToken:await hmacHex(secret,'sutra-research-session\0'+origin),
  qualification:(generalWeb?'Broad general-web discovery is configured; results are discovery candidates only.':'Only fixed public/scholarly discovery backends are configured; broad general-web search is not available.')+
   (staticEnabled?' Bounded exact public-URL retrieval is available through the Cloudflare Worker public-Internet fetch boundary; extracted content remains unverified.':'')+
   (browserEnabled?' Guarded Browser Run rendering is available as a separate approved mode under a browser budget; it is not DNS/IP pinned like the Node research host.':'')
 });
}
async function reserveResearchSession(request,env){
 const {limits}=researchRuntime(env),window=admissionWindow(),quotaSignal=AbortSignal.any([request.signal,AbortSignal.timeout(ADMISSION_MS)]);
 try{
  const clientKey=await clientKeyForRequest(request,env.SUTRA_CLIENT_HASH_SECRET,window.day);quotaSignal.throwIfAborted();
  const quota=env.SUTRA_QUOTA.get(env.SUTRA_QUOTA.idFromName('sutra-inference-global-v1'));
  const admission=await readQuotaReply(quota,'/research-reserve',{clientKey,...window},quotaSignal);
  if(admission.status!==200)fail(admission.status===429?'RESEARCH_QUOTA':'RESEARCH_QUOTA_UNAVAILABLE');
  if(Date.now()>=window.admitUntil){
   try{await readQuotaReply(quota,'/research-release',{lease:admission.data.lease},AbortSignal.timeout(ADMISSION_MS));}catch{}
   fail('RESEARCH_QUOTA_UNAVAILABLE');
  }
  return {quota,lease:admission.data.lease,limits};
 }catch(e){if(e?.code)throw e;fail(request.signal.aborted?'CANCELLED':'RESEARCH_QUOTA_UNAVAILABLE');}
}
async function releaseResearchSession(reservation){
 if(!reservation?.quota||!reservation.lease)return;
 try{await readQuotaReply(reservation.quota,'/research-release',{lease:reservation.lease},AbortSignal.timeout(ADMISSION_MS));}catch{}
}
async function reserveBrowserSession(request,env){
 const limits=browserQuotaLimits(env),window=admissionWindow(),quotaSignal=AbortSignal.any([request.signal,AbortSignal.timeout(ADMISSION_MS)]);
 if(!limits)fail('BROWSER_QUOTA_UNAVAILABLE');
 try{
  const clientKey=await clientKeyForRequest(request,env.SUTRA_CLIENT_HASH_SECRET,window.day);quotaSignal.throwIfAborted();
  const quota=env.SUTRA_QUOTA.get(env.SUTRA_QUOTA.idFromName('sutra-inference-global-v1'));
  const admission=await readQuotaReply(quota,'/browser-reserve',{clientKey,...window},quotaSignal);
  if(admission.status!==200)fail(admission.status===429?'BROWSER_QUOTA':'BROWSER_QUOTA_UNAVAILABLE');
  if(typeof admission.data?.lease!=='string'){
   fail('BROWSER_QUOTA_UNAVAILABLE');
  }
  if(Date.now()>=window.admitUntil){
   try{await readQuotaReply(quota,'/browser-release',{lease:admission.data.lease},AbortSignal.timeout(ADMISSION_MS));}catch{}
   fail('BROWSER_QUOTA_UNAVAILABLE');
  }
  return {quota,lease:admission.data.lease,limits};
 }catch(e){if(e?.code)throw e;fail(request.signal.aborted?'CANCELLED':'BROWSER_QUOTA_UNAVAILABLE');}
}
async function releaseBrowserSession(reservation){
 if(!reservation?.quota||!reservation.lease)return;
 try{await readQuotaReply(reservation.quota,'/browser-release',{lease:reservation.lease},AbortSignal.timeout(ADMISSION_MS));}catch{}
}
async function executeSearch(request,env,{signal,fetchImpl=fetch}={}){
 const available=configuredResearchBackends(env),c=credentials(env),selected=request.backend==='auto'?selectResearchBackends(request.resource,available,{max:WORKER_SEARCH_FANOUT}).providers:[request.backend];
 const failures=[],results=[],seen=new Set(),used=[];let actualBytes=0,reservedCostMicros=0;
 for(const id of selected){
  if(signal?.aborted)fail('CANCELLED');
  used.push(id);reservedCostMicros+=estimatedSearchCostMicros(id);
  try{
   const found=await fixedFetch(id,request.resource,c,{signal,fetchImpl});actualBytes+=found.bytes;
   for(const row of found.rows.slice(0,request.backend==='auto'?3:10)){
    const identity=row.doi?'doi:'+row.doi.toLowerCase():'url:'+row.url;
    if(!seen.has(identity)&&results.length<15){seen.add(identity);results.push(row);}
   }
  }catch(e){if(signal?.aborted)throw e;failures.push({provider:id,code:safeCode(e)});}
 }
 if(!results.length&&failures.length===selected.length)fail('WEB_SEARCH_UNAVAILABLE');
 const report={
  schema:'sutra-web-access-result/v1',actor:'user',operation:'search',request,results,documents:[],searchedBackends:used,providerFailures:failures,
  qualification:'Fixed-provider discovery only. Returned URLs were not fetched, authenticated, or verified as evidence.',
  usage:{searches:used.length,documents:0,reservedBytes:used.length*SEARCH_BYTES,reservedCostMicros},
  metrics:{durationMs:null,reservedResponseBytes:used.length*SEARCH_BYTES,actualNetworkBytes:actualBytes,cacheStatus:'not_used',browserSubresourceBytesMeasured:false},
  retrievedAt:new Date().toISOString(),authority:'NONE'
 };
 return Object.freeze(report);
}
async function executeFetch(input,env,{signal,fetchImpl=fetch,staticRetriever=retrieveWithWorkerFetch,browserRetriever=retrieveWithBrowserRun}={}){
 const d=input.render
  ?await browserRetriever(input.resource,{binding:env.SUTRA_BROWSER,signal})
  :await staticRetriever(input.resource,{fetchImpl,signal});
 const discovery=input.discovery??null,rendered=d.rendered===true;
 const document=Object.freeze({
  id:'source_1',url:d.requestedUrl,finalUrl:d.finalUrl,retrievedUrl:d.finalUrl,mediaType:d.mediaType,text:d.text,textDigest:d.textDigest,
  fullTextDigest:d.fullTextDigest??(d.textTruncated?null:d.textDigest),rawDigest:d.rawDigest,rawDigestKind:d.rawDigestKind,extractionTruncated:d.textTruncated,
  verificationStatus:'unverified_public_extraction',links:d.links,metadata:d.metadata,
  parser:rendered?'browser-run-readable/v1':(d.mediaType==='text/html'||d.mediaType==='application/xhtml+xml'?'worker-bounded-html/v1':'worker-bounded-text/v1'),
  retrievedAt:d.retrievalTimestamp,retrievalMode:d.retrievalMode,rendered,sourceBytes:d.sourceBytes,policyBytes:d.policyBytes??0,robotsStatus:d.robotsStatus??null,
  extractedTextDigest:d.extractedTextDigest,evidenceStatus:d.evidenceStatus,egressPolicy:d.egressPolicy,
  discoveryProvider:discovery?.provider??null,discoveryQuery:discovery?.query??null,candidateUrl:discovery?.candidateUrl??d.requestedUrl,
  ...(rendered?{render:Object.freeze({status:'rendered_unverified',engine:'cloudflare_browser_run',secondNavigation:false,subresourceBytesMetered:d.browserSubresourceBytesMeasured,
   requests:d.requests,blockedRequests:d.blockedRequests,egressPolicy:d.egressPolicy,textTruncated:d.textTruncated})}:{})
 });
 const reservedBytes=rendered?BROWSER_RUN_LIMITS.maxObservedNetworkBytes:WORKER_FETCH_LIMITS.maxNetworkBytes;
 return {
  schema:'sutra-web-access-result/v1',actor:'user',operation:'fetch',request:input,results:[],documents:[document],searchedBackends:[],providerFailures:[],
  qualification:rendered
   ?'Actual rendered page text retrieved through an exact-host guarded Browser Run session. Extraction is unverified and is not evidence until explicit review/admission.'
   :'Actual source bytes retrieved through the Cloudflare Worker public-Internet fetch boundary and parsed without page JavaScript. Extraction is unverified and is not evidence until explicit review/admission.',
  usage:{searches:0,documents:1,reservedBytes,reservedCostMicros:0},
  metrics:{durationMs:null,reservedResponseBytes:reservedBytes,actualNetworkBytes:d.sourceBytes+(d.policyBytes??0),cacheStatus:'not_used',browserSubresourceBytesMeasured:rendered&&d.browserSubresourceBytesMeasured===true},
  retrievedAt:d.retrievalTimestamp,authority:'NONE'
 };
}
async function closedResult(input,env,{request,signal=request?.signal,fetchImpl=fetch,staticRetriever=retrieveWithWorkerFetch,browserRetriever=retrieveWithBrowserRun}={}){
 if(!request)fail('WEB_REQUEST');
 const started=performance.now(),requestPin=await digest(JSON.stringify(input)),reservation=await reserveResearchSession(request,env);let browserReservation=null;
 try{
  if(input.operation==='fetch'&&input.render)browserReservation=await reserveBrowserSession(request,env);
  const report=input.operation==='search'?await executeSearch(input,env,{signal,fetchImpl}):await executeFetch(input,env,{signal,fetchImpl,staticRetriever,browserRetriever});
  report.metrics.durationMs=Math.max(0,Math.round(performance.now()-started));
  const reportPin=await digest(JSON.stringify(report));
  return Object.freeze({sessionId:'web_'+crypto.randomUUID(),requestPin,planPin:null,state:'closed',report,reportPin});
 }finally{await releaseBrowserSession(browserReservation);await releaseResearchSession(reservation);}
}
async function readJsonBounded(request,max=8192){
 const declared=Number(request.headers.get('content-length'));if(Number.isFinite(declared)&&declared>max)fail('PAYLOAD');
 if(!request.body)fail('PAYLOAD');const reader=request.body.getReader(),chunks=[];let total=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>max){await reader.cancel();fail('PAYLOAD');}chunks.push(value);}}finally{reader.releaseLock?.();}
 const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 try{return JSON.parse(decoder.decode(bytes));}catch{fail('PAYLOAD');}
}
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function handleResearchWeb(request,env={},path=new URL(request.url).pathname,{fetchImpl=fetch,staticRetriever=retrieveWithWorkerFetch,browserRetriever=retrieveWithBrowserRun}={}){
 try{
  const origin=new URL(request.url).origin,cap=await researchCapabilities(env,origin);
  if(path==='/api/research/web/capabilities'){
   if(request.method!=='GET')return json({error:'METHOD'},405);
   return json(cap);
  }
  if(request.method!=='POST')return json({error:'METHOD'},405);
  if(request.headers.get('Origin')!==origin||request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json'||request.headers.get('X-Sutra-Session')!==cap.sessionToken)return json({error:'ORIGIN_OR_SESSION'},403);
  const body=await readJsonBounded(request),available=cap.searchBackends.slice(1),staticEnabled=cap.staticHttp==='worker_public_fetch_guarded',browserEnabled=cap.jsRendering==='browser_run_guarded';
  if(path==='/api/research/web/auto/start'){
   const input=requestInput(body,available,{browserEnabled,staticEnabled});
   if(input.operation!=='search')return json({error:'APPROVAL_REQUIRED'},400);
   const result=await closedResult(input,env,{request,signal:request.signal,fetchImpl,staticRetriever,browserRetriever});return json(result);
  }
  if(path==='/api/research/web/preview'){
   const input=requestInput(body,available,{browserEnabled,staticEnabled}),requestPin=await digest(JSON.stringify(input));
   const selected=input.operation==='search'?(input.backend==='auto'?selectResearchBackends(input.resource,available,{max:WORKER_SEARCH_FANOUT}).providers:[input.backend]):[];
   const budget=input.operation==='search'
    ?{maxSearches:WORKER_SEARCH_FANOUT,maxDocuments:0,maxLinkDepth:0,maxDurationSeconds:30,maxDownloadBytes:WORKER_SEARCH_FANOUT*SEARCH_BYTES,maxCostMicros:WORKER_SEARCH_FANOUT*5000}
    :input.render
     ?{maxSearches:0,maxDocuments:1,maxLinkDepth:0,maxDurationSeconds:Math.ceil(BROWSER_RUN_LIMITS.scriptTimeoutMs/1000),maxDownloadBytes:BROWSER_RUN_LIMITS.maxObservedNetworkBytes,maxRequests:BROWSER_RUN_LIMITS.maxRequests,maxExtractedChars:BROWSER_RUN_LIMITS.maxExtractedChars,maxCostMicros:0}
     :{maxSearches:0,maxDocuments:1,maxLinkDepth:0,maxDurationSeconds:Math.ceil(WORKER_FETCH_LIMITS.timeoutMs/1000),maxDownloadBytes:WORKER_FETCH_LIMITS.maxNetworkBytes,maxDocumentBytes:WORKER_FETCH_LIMITS.maxBodyBytes,maxRobotsBytes:WORKER_FETCH_LIMITS.maxPolicyBytes,maxRedirects:WORKER_FETCH_LIMITS.maxRedirects,maxExtractedChars:WORKER_FETCH_LIMITS.maxExtractedChars,maxCostMicros:0};
   const plan={schema:'sutra-worker-research-plan/v1',request:input,providers:selected,budget,authority:'NONE'};
   const planPin=await digest(JSON.stringify(plan)),expiresAt=Date.now()+120000,secret=researchSecret(env);
   const approvalId=await signApproval(secret,{v:1,exp:expiresAt,request:input,requestPin,planPin});
   const fetching=input.operation==='fetch';
   return json({schema:'sutra-web-access-preview/v1',actor:'user',request:input,planPin,requestPin,approvalId,expiresAt,scope:{publicWeb:true,queryDisclosureAllowed:!fetching,allowPrivateNetworks:false,allowAuthentication:false,allowExternalWrites:false,privateEvidenceDisclosureAllowed:false},budget:plan.budget,
    disclosure:fetching?(input.render?'Exact public HTTPS hostname and URL disclosed to a fresh Cloudflare Browser Run session with exact-host guardrails.':'Approved public HTTPS hostname is contacted first for /robots.txt and then for the exact source URL through the Cloudflare Worker outbound HTTP path.'):'Public query disclosed only to the selected fixed search providers.',
    caveat:fetching?(input.render?'Browser Run is hostname-guardrailed and blocks caller JS/auth/cross-origin subresources, but it does not provide SUTRA Node host DNS/IP pinning. Retrieved text remains unverified.':'Static retrieval executes no page JavaScript, sends no caller authentication or cookies, refuses cross-host redirects, and remains unverified until review.'):'Search results are discovery metadata only; returned pages are not fetched by this Worker.',authority:'NONE'});
  }
  if(path==='/api/research/web/start'){
   if(!EXACT(body,['planPin','requestPin','approvalId','approvePublicContact','approveEstimatedCost'])||body.approvePublicContact!==true||body.approveEstimatedCost!==true)return json({error:'APPROVAL'},400);
   const payload=await verifyApproval(researchSecret(env),body.approvalId);
   if(payload.planPin!==body.planPin||payload.requestPin!==body.requestPin)return json({error:'APPROVAL'},400);
   const input=requestInput(payload.request,available,{browserEnabled,staticEnabled}),result=await closedResult(input,env,{request,signal:request.signal,fetchImpl,staticRetriever,browserRetriever});
   return json({...result,planPin:body.planPin,requestPin:body.requestPin});
  }
  return json({error:'NOT_FOUND'},404);
 }catch(e){
  const code=safeCode(e),status=code==='RESEARCH_NOT_CONFIGURED'||code==='RESEARCH_CONFIG'||code==='RESEARCH_QUOTA_UNAVAILABLE'||code==='BROWSER_QUOTA_UNAVAILABLE'||code==='BROWSER_NOT_CONFIGURED'||code==='BROWSER_UNAVAILABLE'||code==='STATIC_UNAVAILABLE'?503:code==='RESEARCH_QUOTA'||code==='BROWSER_QUOTA'||code==='BROWSER_RATE_LIMIT'?429:code==='CANCELLED'?499:code==='BROWSER_TIMEOUT'||code==='STATIC_TIMEOUT'?504:code==='WEB_SEARCH_UNAVAILABLE'||code==='BROWSER_EXECUTION'||code==='BROWSER_HTTP'||code==='BROWSER_NETWORK_LIMIT'||code.startsWith('STATIC_')?502:400;
  return json({error:code},status);
 }
}
