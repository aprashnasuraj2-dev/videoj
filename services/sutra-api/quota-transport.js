// Only the fixed internal quota binding, never a caller-selected URL.
// Own bounded replies even when an injected transport ignores cancellation.
// Ambiguous admissions retain their conservative resource charge and lease TTL.
import {readBoundedResponse,isFullJson} from '../../packages/sutra-runtime/bounded-response.js';
export async function readQuotaReply(quota,path,payload,signal,{includeDenial=false}={}){
 if(!['/reserve','/release','/source-read','/research-reserve','/research-release','/browser-reserve','/browser-release','/provider-attempt','/provider-attempt-release','/provider-health-read','/provider-health-report'].includes(path))throw Error('Quota path');
 const {response,bytes}=await readBoundedResponse({
  // Workerd does not implement Fetch's redirect:'error'. Manual is the
  // runtime-supported non-following mode; the exact status/URL checks below
  // still reject every redirect without contacting its Location.
  url:'https://quota.internal'+path,fetchImpl:(url,{referrer,referrerPolicy,...init})=>quota.fetch(url,{...init,redirect:'manual'}),signal,maxBytes:path.startsWith('/provider-health')?4096:512,
  init:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)},
  inspect:response=>{
   if(response.status===429&&includeDenial&&['/reserve','/provider-attempt'].includes(path)){
    // isFullJson intentionally requires HTTP 200. A complete trusted
    // denial also carries bounded JSON, but never receives a lease.
    return !response.headers.has('content-range')&&/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')??'');
   }
   if(response.status!==200)return false;
   if(!isFullJson(response))throw Error('Quota response');
   return true;
  }
 });
 signal?.throwIfAborted();
 if(response.status===429&&includeDenial&&bytes?.length){
  let denial;try{denial=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{return {status:429};}
  return {status:429,...(denial?.allowed===false&&['daily','resource','concurrency'].includes(denial.reason)?{reason:denial.reason}:{})};
 }
 if(response.status!==200)return {status:response.status};
 const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Quota response');
 if(path==='/reserve'||path==='/research-reserve'||path==='/browser-reserve'||path==='/provider-attempt'){
  if(Object.keys(data).length!==2||data.allowed!==true||typeof data.lease!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.lease))throw Error('Quota reservation');
 }else if(path==='/provider-health-read'){
  if(Object.keys(data).length!==1||!Array.isArray(data.providers)||data.providers.length>4)throw Error('Quota response');
 }else if(path==='/provider-health-report'){
  if(Object.keys(data).length!==1||!data.record||typeof data.record!=='object'||Array.isArray(data.record))throw Error('Quota response');
 }else if(Object.keys(data).length!==1||data[path==='/release'||path==='/research-release'||path==='/browser-release'||path==='/provider-attempt-release'?'released':'allowed']!==true)throw Error('Quota response');
 return {status:200,data};
}
