import {readBoundedResponse,isFullJson} from '../../../../packages/sutra-runtime/bounded-response.js';
import {parseUniqueJson} from '../../../../packages/sutra-runtime/strict-json.js';
// A status declaration is an operator attestation, not independent provider proof.
const HOUR_MS=60*60*1000;
const HOSTED_ATTESTATION_MS=60*24*HOUR_MS;
// Match availability checks and actual run admission. Edge health may require a
// cold quota-state read; a 5s run-only cap can reject an otherwise admitted route.
export const PUBLIC_STATUS_TIMEOUT_MS=15000;
export function admitPublicStatus(r,now){return admitStatus(r,now,false);}
function admitStatus(r,now,poolMember){
 const p=r?.publicFree;
 // The existing server-authorized NVIDIA-first pool issues durable free attestations
 // for its two providers. A standalone Groq or another provider stays hourly/UTC-bound.
 const durable=r?.provider==='nvidia'||(poolMember&&r?.provider==='groq');
 const maxAge=durable?HOSTED_ATTESTATION_MS:HOUR_MS;
 const free=Number.isSafeInteger(now)&&now>=0&&r?.inference==='configured'&&r.routerBase==='/api/v1'&&r.publisherFunded===true&&r.byok===false&&((r.provider==='cloudflare_workers_ai'&&r.backend==='workers_ai')||(r.provider!=='cloudflare_workers_ai'&&r.backend==='hosted'))&&['gemini','groq','openrouter','cloudflare_workers_ai','nvidia'].includes(r.provider)&&typeof r.model==='string'&&/^(?:[A-Za-z0-9][A-Za-z0-9._:/-]{0,99}|@cf\/[A-Za-z0-9][A-Za-z0-9._/-]{0,94})$/.test(r.model)&&!['mock-1','openrouter/auto','openrouter/free'].includes(r.model)&&(r.provider!=='openrouter'||r.model.endsWith(':free'))&&typeof r.inferenceContractId==='string'&&/^[a-f0-9]{64}$/.test(r.inferenceContractId)&&p?.profile==='sutra-public-free/v1'&&p.provider===r.provider&&p.model===r.model&&p.qualification==='operator-attested'&&typeof p.evidenceDigest==='string'&&/^[a-f0-9]{64}$/.test(p.evidenceDigest)&&Number.isSafeInteger(p.checkedAt)&&p.checkedAt<=now&&now-p.checkedAt<=maxAge&&Number.isSafeInteger(p.expiresAt)&&p.expiresAt>now&&p.expiresAt<=p.checkedAt+maxAge&&(durable||Math.floor(p.checkedAt/86400000)===Math.floor((p.expiresAt-1)/86400000))&&Array.isArray(p.capabilities)&&p.capabilities.length===4&&['chat','tools','sse','usage'].every((v,i)=>p.capabilities[i]===v);
 if(free)return true;
 const integrated=r?.publicIntegrated,providers=r?.providers;
 if(integrated?.routingPolicy==='nvidia-first-bounded-free/v3'){
  const health=integrated.operationalHealth;
  if(!Array.isArray(providers)||!providers.length||providers.length>2||providers.some(x=>!x||!['nvidia','groq'].includes(x.provider))||new Set(providers.map(x=>x.provider)).size!==providers.length||providers[0].provider!=='nvidia'||JSON.stringify(providers)!==JSON.stringify(integrated.providers)||!Array.isArray(integrated.admissions)||integrated.admissions.length!==providers.length||!Array.isArray(health)||health.length!==providers.length)return false;
  const seenHealth=new Set();for(let i=0;i<health.length;i++){const row=health[i],provider=providers[i].provider;if(!row||row.provider!==provider||seenHealth.has(row.provider)||!['open','closed'].includes(row.circuit)||!Number.isSafeInteger(row.cooldownUntil)||row.cooldownUntil<0||!Number.isSafeInteger(row.score)||row.score<0||row.score>100)return false;seenHealth.add(row.provider);}
  const nvidia=providers.find(x=>x.provider==='nvidia'),c=integrated.comparisonRoute;
  const fixed=nvidia?c?.provider==='nvidia'&&c.model===nvidia.model&&c.requestHeader==='X-Sutra-Publisher-Route'&&c.requestValue==='nvidia'&&c.fallback===false:c===undefined;
  return r?.inference==='configured'&&r.routerBase==='/api/v1'&&r.publisherFunded===true&&r.byok===false&&r.provider==='publisher_pool'&&r.backend==='hosted_pool'&&r.model==='sutra/public-pool'&&integrated.profile==='sutra-public-integrated/v1'&&integrated.qualification==='operator-attested-free-pool'&&fixed&&providers.every((route,i)=>admitStatus({inference:r.inference,routerBase:r.routerBase,publisherFunded:r.publisherFunded,byok:r.byok,provider:route.provider,model:route.model,backend:'hosted',inferenceContractId:r.inferenceContractId,publicFree:integrated.admissions[i]},now,true));
 }
 return false; // hosted pools without exact per-route free admission are never Developer-provided AI

}

export function publicAvailabilityFromStatus(r,now=Date.now()){
 if(r?.inference==='disabled'&&['approval-expired','approval-mismatch','approval-required'].includes(r.inferenceReason))return 'setup-required';
 if(!admitPublicStatus(r,now))return r?.inference==='disabled'&&r?.inferenceReason==='provider-health-unavailable'?'health-unavailable':r?.inference==='disabled'?'disabled':'unqualified';
 const h=r?.publicIntegrated?.operationalHealth,providers=r?.providers;
 if(!Array.isArray(providers)||!Array.isArray(h)||h.length!==providers.length||h.length<1||h.length>4)return 'unqualified';
 const seen=new Set();let open=0;
 for(let i=0;i<h.length;i++){
  const row=h[i],provider=providers[i]?.provider;
  if(!row||row.provider!==provider||seen.has(row.provider)||!['open','closed'].includes(row.circuit)||!Number.isSafeInteger(row.cooldownUntil)||row.cooldownUntil<0||!Number.isSafeInteger(row.score)||row.score<0||row.score>100)return 'unqualified';
  seen.add(row.provider);if(row.circuit==='open'&&row.cooldownUntil>now)open++;
 }
 return open===h.length?'cooldown':open>0?'degraded':'admitted';
}

export async function readPublicStatus({origin,signal,fetchImpl=fetch,timeoutMs=PUBLIC_STATUS_TIMEOUT_MS}={}){
 const controller=new AbortController(),abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();const timer=setTimeout(abort,timeoutMs);
 try{
  const {bytes}=await readBoundedResponse({url:origin+'/api/status',signal:controller.signal,fetchImpl,maxBytes:8192,init:{method:'GET',headers:{Accept:'application/json'}},inspect:r=>{if(!isFullJson(r))throw Error('PUBLIC_ROUTE_UNAVAILABLE');return true;}});
  return parseUniqueJson(new TextDecoder('utf-8',{fatal:true}).decode(bytes),{maxChars:8192,maxDepth:16});
 }catch{throw Error(signal?.aborted?'CANCELLED':'PUBLIC_ROUTE_UNAVAILABLE');}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);controller.abort();}
}
export async function checkPublicAvailability(options={}){
 try{const r=await readPublicStatus(options),now=typeof options.now==='function'?options.now():Date.now();return publicAvailabilityFromStatus(r,now);}catch{return 'unreachable';}
}
