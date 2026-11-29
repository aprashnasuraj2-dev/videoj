// Portable, bounded SUTRA knowledge dependency descriptor.
// Data-only profile: no executable code, authority, source-truth or freshness claim.
import {parseUniqueJson} from '../sutra-consent/strict-json.js';
import {fetchJsonWithConsent} from '../sutra-consent/index.js';

export const KNOWLEDGE_LINK_PROFILE='sutra-knowledge-link/v1';
export const KNOWLEDGE_LINK_MAX_BYTES=32768;
export const KNOWLEDGE_LINK_OPERATIONS=Object.freeze(['replay','challenge','fork','propose_revision']);
const HASH=/^sha256:[a-f0-9]{64}$/;
const ID=/^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
const STATUS=new Set(['conditional','supported','refuted','conflicted','unresolved']);
const UNKNOWN_KIND=new Set(['semantic','evidence','scope','method','freshness','ancestry']);
const OP=new Set(KNOWLEDGE_LINK_OPERATIONS);
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const fail=code=>{throw new TypeError('KNOWLEDGE_LINK_'+code);};
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const exact=(x,keys,code)=>{if(!plain(x)||Object.keys(x).length!==keys.length||!keys.every(k=>Object.hasOwn(x,k)))fail(code);};
const boundedKeys=(x,required,optional,code)=>{
 if(!plain(x))fail(code);
 const keys=Object.keys(x),allowed=new Set([...required,...optional]);
 if(required.some(k=>!Object.hasOwn(x,k))||keys.some(k=>!allowed.has(k)))fail(code);
};
const text=(v,max=240)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\u0000-\u001f\u007f]/.test(v)&&!/[\ud800-\udfff]/u.test(v);
const ident=v=>typeof v==='string'&&ID.test(v);
const hash=v=>typeof v==='string'&&HASH.test(v);
function resource(v,{relative=false}={}){
 if(typeof v!=='string'||v.length<1||v.length>2048||/[\u0000-\u0020\u007f\\]/.test(v))fail('URL');
 if(relative&&(v.startsWith('./')||v.startsWith('/'))){
  if(v.includes('..')||v.includes('//')||v.includes('?')||v.includes('#'))fail('URL');
  return v;
 }
 let u;try{u=new URL(v);}catch{fail('URL');}
 const loop=['localhost','127.0.0.1','[::1]'].includes(u.hostname);
 if(u.username||u.password||u.hash||u.search||u.protocol!=='https:'&&!(u.protocol==='http:'&&loop))fail('URL');
 return u.href;
}
function resolvedResource(v,base){
 if(!v.startsWith('./')&&!v.startsWith('/'))return v;
 const u=new URL(v,base),b=new URL(base);
 if(u.origin!==b.origin||u.username||u.password||u.search||u.hash)fail('URL');
 return u.href;
}
function snapshot(value){
 if(!plain(value))fail('ROOT');
 const keys=Reflect.ownKeys(value),out={};
 for(const key of keys){
  if(typeof key!=='string')fail('ROOT');
  const d=Object.getOwnPropertyDescriptor(value,key);
  if(!d||!Object.hasOwn(d,'value')||!d.enumerable)fail('ROOT');
  out[key]=d.value;
 }
 return out;
}
function linkedResource(value,code,label=false){
 exact(value,label?['url','digest','label']:['url','digest'],code);
 const out={url:resource(value.url,{relative:true}),digest:value.digest};
 if(!hash(out.digest))fail(code);
 if(label){if(!text(value.label,200))fail(code);out.label=value.label.trim();}
 return out;
}
export function admitKnowledgeLinkValue(input){
 const x=snapshot(input);
 boundedKeys(x,['profile','id','title','investigation','claim','dependsOn','unresolved','operations'],['revision'],'ROOT');
 if(x.profile!==KNOWLEDGE_LINK_PROFILE||!ident(x.id)||!text(x.title,160))fail('IDENTITY');
 const investigation=linkedResource(x.investigation,'INVESTIGATION');
 const revision=x.revision===undefined?null:linkedResource(x.revision,'REVISION',true);
 exact(x.claim,['id','label','status'],'CLAIM');
 if(!ident(x.claim.id)||!text(x.claim.label,320)||!STATUS.has(x.claim.status))fail('CLAIM');
 if(!Array.isArray(x.dependsOn)||x.dependsOn.length<1||x.dependsOn.length>32)fail('DEPENDENCIES');
 const depIds=new Set();
 const dependsOn=x.dependsOn.map(d=>{
  exact(d,['id','url','digest','scope','meaning','lineage'],'DEPENDENCY');
  if(!ident(d.id)||depIds.has(d.id)||!hash(d.digest)||!text(d.scope,160)||!text(d.meaning,160)||!text(d.lineage,160))fail('DEPENDENCY');
  depIds.add(d.id);
  return {id:d.id,url:resource(d.url,{relative:true}),digest:d.digest,scope:d.scope.trim(),meaning:d.meaning.trim(),lineage:d.lineage.trim()};
 });
 if(!Array.isArray(x.unresolved)||x.unresolved.length>32)fail('UNRESOLVED');
 const unresolvedIds=new Set();
 const unresolved=x.unresolved.map(u=>{
  exact(u,['id','label','kind'],'UNRESOLVED');
  if(!ident(u.id)||unresolvedIds.has(u.id)||!text(u.label,320)||!UNKNOWN_KIND.has(u.kind))fail('UNRESOLVED');
  unresolvedIds.add(u.id);return {id:u.id,label:u.label.trim(),kind:u.kind};
 });
 if(!Array.isArray(x.operations)||x.operations.length<1||x.operations.length>KNOWLEDGE_LINK_OPERATIONS.length||new Set(x.operations).size!==x.operations.length||x.operations.some(o=>!OP.has(o)))fail('OPERATIONS');
 if(x.operations.includes('propose_revision')&&!revision)fail('REVISION_REQUIRED');
 return freeze({profile:KNOWLEDGE_LINK_PROFILE,id:x.id,title:x.title.trim(),investigation,
  ...(revision?{revision}:{}),claim:{id:x.claim.id,label:x.claim.label.trim(),status:x.claim.status},dependsOn,unresolved,operations:[...x.operations]});
}
export function admitKnowledgeLinkText(input){
 if(typeof input!=='string'||input.length<2||new TextEncoder().encode(input).byteLength>KNOWLEDGE_LINK_MAX_BYTES)fail('SIZE');
 const value=parseUniqueJson(input,{maxChars:KNOWLEDGE_LINK_MAX_BYTES,maxDepth:8});
 return admitKnowledgeLinkValue(value);
}
export async function knowledgeLinkDigest(input){
 if(typeof input!=='string'||input.length<2||new TextEncoder().encode(input).byteLength>KNOWLEDGE_LINK_MAX_BYTES)fail('SIZE');
 const bytes=new TextEncoder().encode(input),raw=await crypto.subtle.digest('SHA-256',bytes);
 return 'sha256:'+Array.from(new Uint8Array(raw),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function loadPinnedKnowledgeResource({url,expectedDigest,inspector,fetchImpl=fetch,signal,timeoutMs=5000,maxBytes=262144}={}){
 if(!hash(expectedDigest))fail('PIN');
 const target=resource(url),u=new URL(target);
 if(!Number.isInteger(maxBytes)||maxBytes<1||maxBytes>262144)fail('SIZE');
 const response=await fetchJsonWithConsent({
  inspector,
  contact:{origin:u.origin+'/',kind:'knowledge_link',purpose:'Load one exact linked SUTRA knowledge resource.',disclosure:['resource','expected_digest'],resource:target,preview:{resource:target,expected_digest:expectedDigest}},
  url:target,fetchImpl,maxBytes,signal,timeoutMs,withDigest:true
 });
 const actual='sha256:'+response.sha256;
 if(actual!==expectedDigest)fail('PIN_MISMATCH');
 return freeze({value:response.value,resource:target,resourceDigest:actual,bytes:response.bytes,
  qualification:'Exact linked JSON bytes matched the separately supplied digest. This establishes byte integrity only, not publisher identity, source truth, freshness or empirical independence.'});
}
export async function loadKnowledgeLink({url,inspector,fetchImpl=fetch,signal,timeoutMs=5000}={}){
 const target=resource(url),u=new URL(target);
 const response=await fetchJsonWithConsent({
  inspector,
  contact:{origin:u.origin+'/',kind:'knowledge_link',purpose:'Load one exact public SUTRA knowledge dependency descriptor.',disclosure:['resource'],resource:target,preview:{resource:target}},
  url:target,fetchImpl,maxBytes:KNOWLEDGE_LINK_MAX_BYTES,signal,timeoutMs,withDigest:true
 });
 const admitted=admitKnowledgeLinkValue(response.value);
 const resolved=freeze({...admitted,
  investigation:{...admitted.investigation,url:resolvedResource(admitted.investigation.url,target)},
  ...(admitted.revision?{revision:{...admitted.revision,url:resolvedResource(admitted.revision.url,target)}}:{}),
  dependsOn:admitted.dependsOn.map(d=>({...d,url:resolvedResource(d.url,target)}))
 });
 return freeze({link:resolved,resource:target,resourceDigest:'sha256:'+response.sha256,bytes:response.bytes,
  qualification:'Exact public descriptor bytes were fetched after consent and validated. This does not establish publisher identity, source truth, freshness or empirical independence.'});
}
