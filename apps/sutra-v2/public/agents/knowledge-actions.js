import {reviewSourceDetails} from './verification-kit.mjs';
import {admitKnowledgeLinkText,challengePortableKnowledge,previewPortableRevision,parseUniqueJson,coreContract,executeCore,readBoundedKnowledgeResponse,isFullJson} from '../knowledge-runtime.js';

const MAX_LINK=32768,MAX_RESOURCE=262144,HASH=/^sha256:[a-f0-9]{64}$/;
const encoder=new TextEncoder();
const fail=code=>{throw new Error('PUBLIC_KNOWLEDGE_'+code);};
const digest=async text=>'sha256:'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
// Fixed publisher-owned public paths only. No caller-selected retrieval proxy.
const publicUrl=url=>{
 const u=new URL(url,import.meta.url),self=new URL(import.meta.url);
 if(u.origin!==self.origin||u.username||u.password||u.search||u.hash||!(['/agents/agent-manifest.json','/agents/bridge/agent-manifest.json','/.well-known/sutra-knowledge.json'].includes(u.pathname)||u.pathname.startsWith('/knowledge/')))fail('PUBLIC_URL');
 return u;
};
async function boundedText(url,max,signal){
 const target=publicUrl(url);
 const controller=new AbortController(),abort=()=>controller.abort();
 if(signal?.aborted)controller.abort();else signal?.addEventListener('abort',abort,{once:true});
 const timer=setTimeout(abort,8000);
 try{
  const {bytes}=await readBoundedKnowledgeResponse({url:target.href,signal:controller.signal,maxBytes:max,init:{method:'GET',headers:{Accept:'application/json'}},inspect:response=>{if(!isFullJson(response))fail('FETCH');return true;}});
  return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
 }catch(error){
  if(['SIZE','ABORTED','REDIRECT','TRANSPORT','BODY','RESPONSE'].includes(error?.code))fail(error.code);
  fail('FETCH');
 }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
export async function readPublicJson(url,{signal}={}){
 return parseUniqueJson(await boundedText(url,MAX_LINK,signal),{maxChars:MAX_LINK,maxDepth:16});
}
async function index(signal){
 const url=new URL('../.well-known/sutra-knowledge.json',import.meta.url),text=await boundedText(url,MAX_LINK,signal),value=parseUniqueJson(text,{maxChars:MAX_LINK,maxDepth:6});
 if(value?.profile!=='sutra-knowledge-index/v1'||!Array.isArray(value.links)||value.links.length>16)fail('INDEX');
 return {url,value};
}
async function descriptor(id,signal){
 if(typeof id!=='string'||!/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(id))fail('ID');
 const {value}=await index(signal),entry=value.links.find(x=>x?.id===id);if(!entry||typeof entry.href!=='string')fail('UNKNOWN');
 const url=new URL(entry.href,import.meta.url),self=new URL(import.meta.url);
 if(url.origin!==self.origin||!url.pathname.startsWith('/knowledge/')||!url.pathname.endsWith('.knowledge.json'))fail('LINK_URL');
 const text=await boundedText(url,MAX_LINK,signal),link=admitKnowledgeLinkText(text);if(link.id!==id)fail('LINK_ID');
 return {url,link};
}
async function pinned(base,spec,signal){
 if(!spec||typeof spec.url!=='string'||!HASH.test(spec.digest))fail('PIN_SPEC');
 const url=new URL(spec.url,base),origin=new URL(base).origin;
 if(url.origin!==origin||!url.pathname.startsWith('/knowledge/')||url.search||url.hash)fail('PIN_URL');
 const text=await boundedText(url,MAX_RESOURCE,signal);if(await digest(text)!==spec.digest)fail('PIN_MISMATCH');
 return parseUniqueJson(text,{maxChars:MAX_RESOURCE,maxDepth:12});
}
export async function challengePublicKnowledge({id}={}, {signal}={}){
 const {url,link}=await descriptor(id,signal),parent=await pinned(url,link.investigation,signal),result=await challengePortableKnowledge(parent,{maxScenarios:8});
 return {profile:'sutra-public-knowledge-challenge/v1',descriptorId:id,descriptorUrl:url.href,result,authority:'NONE',qualification:'Deterministic bounded challenge over exact pinned public SUTRA investigation bytes. No visitor workspace state, model inference, source truth or decision authority.'};
}
export async function previewPublicKnowledgeRevision({id}={}, {signal}={}){
 const {url,link}=await descriptor(id,signal);if(!link.revision)fail('NO_REVISION');
 const [parent,child]=await Promise.all([pinned(url,link.investigation,signal),pinned(url,link.revision,signal)]),result=await previewPortableRevision(parent,child);
 return {profile:'sutra-public-knowledge-revision-preview/v1',descriptorId:id,descriptorUrl:url.href,result,authority:'NONE',qualification:'Exact-parent deterministic revision preview over pinned public artifacts. No revision is adopted or published and no source truth is established.'};
}

// Same canonical public metadata handlers for the page and cross-origin bridge.
export async function readPublicCapabilities(_args={}, {signal}={}){
 const manifest=await readPublicJson(new URL('./agent-manifest.json',import.meta.url),{signal});
 return {brand:String(manifest.brand||'SUTRA'),networks:(manifest.networks||[]).map(x=>String(x.name)).slice(0,16),runtime:String(manifest.deployment?.runtime||'/runtime.js'),directByok:manifest.deployment?.direct_byok===true,publicActions:(manifest.actions?.agentTools||[]).slice(0,32),publicMcpFacade:manifest.deployment?.public_mcp_facade===true,knowledgeProfile:'sutra-knowledge-link/v1',knowledgeIndex:'/.well-known/sutra-knowledge.json',authority:'NONE'};
}
export async function readKnowledgeIndex(_args={}, {signal}={}){
 const {value}=await index(signal);
 return {profile:value.profile,links:value.links.map(x=>({id:String(x.id),title:String(x.title),href:String(x.href),domain:String(x.domain)})),authority:'NONE'};
}
export async function inspectKnowledge({id}={}, {signal}={}){
 const {url,link}=await descriptor(id,signal);
 return {profile:link.profile,id:link.id,title:link.title,claim:link.claim,dependsOn:link.dependsOn,unresolved:link.unresolved,operations:link.operations,resource:url.href,authority:'NONE',qualification:'Public descriptor only. Digests and replay do not establish source truth, freshness or publisher identity.'};
}

// Bridge transport remains bounded more tightly than the local Core SDK.
export const coreRequestSchema={type:'object',properties:{requestText:{type:'string',minLength:2,maxLength:12000}},required:['requestText'],additionalProperties:false};
export async function readCoreContract(){return coreContract;}
export async function executePublicCore(args){
 if(!args||Object.keys(args).length!==1||typeof args.requestText!=='string'||encoder.encode(args.requestText).byteLength>12000)fail('CORE_REQUEST_LIMIT');
 const result=await executeCore(args.requestText);
 if(encoder.encode(JSON.stringify(result)).byteLength>48000)fail('CORE_RESPONSE_LIMIT');
 return result;
}


// Pure text comparison, independent of provider admission and public artifact retrieval.
export const sourceReviewSchema={type:'object',properties:{sourceText:{type:'string',minLength:1,maxLength:990},candidateText:{type:'string',minLength:1,maxLength:12000}},required:['sourceText','candidateText'],additionalProperties:false};
export function reviewPublicSource(args){
 const source=args&&Object.getOwnPropertyDescriptor(args,'sourceText'),candidate=args&&Object.getOwnPropertyDescriptor(args,'candidateText');
 if(!args||Object.getPrototypeOf(args)!==Object.prototype||Reflect.ownKeys(args).length!==2||typeof source?.value!=='string'||typeof candidate?.value!=='string'||!source.value.trim()||!candidate.value.trim()||source.value.length>990||candidate.value.length>12000||encoder.encode(source.value).byteLength>3000||encoder.encode(candidate.value).byteLength>24000)fail('REVIEW_INPUT_LIMIT');
 const review=reviewSourceDetails('Rewrite: '+source.value,candidate.value);
 const result={profile:'sutra-public-source-review/v1',status:review?'reviewed':'not_applicable',authority:'NONE',qualification:'Literal normalized detail comparison only; no factual or semantic verification. No finding does not establish correctness.',review};
 if(encoder.encode(JSON.stringify(result)).byteLength>48000)fail('REVIEW_RESPONSE_LIMIT');
 return result;
}
