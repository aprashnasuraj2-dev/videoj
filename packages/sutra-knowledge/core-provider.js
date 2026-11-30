// Data-only Core observation provider: reuse existing exact-contact consent,
// pinned knowledge resources and v2 capsule verification. No remote code import,
// backend relay, remote tool invocation, private draft disclosure or authority.
import {createConsentInspector,fetchJsonWithConsent} from '../sutra-consent/index.js';
import {loadPinnedKnowledgeResource} from './knowledge-link.js';
import {coreContract} from './public-core.js';
import {verifyComputationalCapsule} from './proof-capsule.js';
import {parseUniqueJson} from '../sutra-consent/strict-json.js';
const fail=c=>{throw Error('CORE_PROVIDER_'+c);};
const pin=x=>typeof x==='string'&&/^sha256:[a-f0-9]{64}$/.test(x);
const ident=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(x);
const scope=x=>typeof x==='string'&&/^[a-z][a-z0-9/_-]{0,95}$/.test(x);
const keys=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const canonical=x=>x===null||typeof x!=='object'?JSON.stringify(x):Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
function target(raw){
 if(typeof raw!=='string'||raw.length>240||/[\u0000-\u0020\u007f\\]/.test(raw))fail('URL');
 let u;try{u=new URL(raw);}catch{fail('URL');}
 if(u.href!==raw||u.username||u.password||u.search||u.hash||u.pathname!=='/agents/agent-manifest.json'||u.protocol!=='https:'&&!(u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)))fail('URL');
 return u;
}
function observationDescriptor(x,origin){
 if(!keys(x,['id','url','digest','scope'])||!ident(x.id)||!pin(x.digest)||!scope(x.scope)||typeof x.url!=='string'||!/^\/knowledge\/[A-Za-z0-9_-]{1,64}\.capsule\.json$/.test(x.url))fail('OBSERVATION');
 const u=new URL(x.url,origin);if(u.href.length>240||u.origin!==origin)fail('URL');
 return freeze({...x,url:u.href});
}
export async function inspectCoreProvider({manifestUrl,decide,fetchImpl=fetch,signal,timeoutMs=5000}={}){
 const u=target(manifestUrl),origin=u.origin;
 if(typeof decide!=='function')fail('CONSENT');
 const inspector=createConsentInspector({decide:async c=>{const answer=await decide(c);return {decision:answer==='allow'?'allow':'deny',scope:'once'};}});
 const get=async(url,limit,purpose)=>fetchJsonWithConsent({inspector,contact:{origin:origin+'/',kind:'knowledge_link',purpose,disclosure:['resource'],resource:url,preview:{resource:url}},url,fetchImpl,signal,maxBytes:limit,timeoutMs,withDigest:true});
 const manifest=await get(u.href,32768,'Inspect public Core provider manifest; no private data or model request.');
 const c=manifest.value?.core;
 if(!c||c.profile!==coreContract.profile||c.authority!=='NONE'||c.contract!=='/sutra-core-contract.json'||c.execution!=='caller-local'||!Array.isArray(c.observations)||!c.observations.length||c.observations.length>8||Object.keys(c).some(k=>!['profile','contract','authority','execution','observations','entry','action'].includes(k)))fail('MANIFEST');
 const observations=c.observations.map(o=>observationDescriptor(o,origin));if(new Set(observations.map(o=>o.id)).size!==observations.length)fail('DUPLICATE');
 const contract=await get(origin+c.contract,262144,'Inspect exact public Core capability contract; never load executable code.');
 if(canonical(contract.value)!==canonical(coreContract))fail('CONTRACT');
 const description=freeze({origin,manifestUrl:u.href,manifestDigest:'sha256:'+manifest.sha256,contractDigest:'sha256:'+contract.sha256,profile:coreContract.profile,permission:'NONE',execution:'caller-local',observations,qualification:'Provider supplied data only; no authentication, source truth, independence or freshness established.'});
 let revoked=false,inFlight=false;
 return Object.freeze({description,
  revoke(){revoked=true;inspector.clearSession();},
  async readObservation(id,expectedScope,{signal:readSignal}={}){
   const activeSignal=signal&&readSignal?AbortSignal.any([signal,readSignal]):readSignal??signal;
   if(revoked||inFlight||activeSignal?.aborted)fail('STATE');
   const d=observations.find(o=>o.id===id);if(!d||d.scope!==expectedScope)fail('SCOPE');
   inFlight=true;
   try{
    const response=await loadPinnedKnowledgeResource({url:d.url,expectedDigest:d.digest,inspector,fetchImpl,signal:activeSignal,timeoutMs});
    if(revoked||activeSignal?.aborted)fail('STATE');
    // Existing capsule producer emits exact canonical wire JSON. Re-encoding
    // must still match the observed digest: noncanonical/tampered bytes refuse.
    const capsuleText=JSON.stringify(response.value),verified=await verifyComputationalCapsule(capsuleText,d.digest);
    if(revoked||activeSignal?.aborted||verified.status!=='VERIFIED'||verified.state.kind!=='exact_graph'||verified.parentDigest!==null||verified.changes.length)fail('CAPSULE');
    const graph=parseUniqueJson(verified.state.graphText,{maxChars:65536,maxDepth:12});
    if(graph.nodes.some(n=>n.kind!=='input'))fail('INPUT_ONLY');
    return freeze({profile:'sutra-core-observation-receipt/v1',origin,manifestDigest:description.manifestDigest,contractDigest:description.contractDigest,observationId:id,scope:d.scope,resource:d.url,resourceDigest:d.digest,bytes:response.bytes,capsuleText,inputs:graph.nodes,authority:'NONE',qualification:'Pinned input-only capsule replayed locally. Admission into an investigation requires separate exact review.'});
   }finally{inFlight=false;}
  }
 });
}
