import {admitKnowledgeLinkText,challengePortableKnowledge,previewPortableRevision,parseUniqueJson,coreContract,executeCore} from '../knowledge-runtime.js';

const MAX_LINK=32768,MAX_RESOURCE=262144,HASH=/^sha256:[a-f0-9]{64}$/;
const encoder=new TextEncoder();
const fail=code=>{throw new Error('PUBLIC_KNOWLEDGE_'+code);};
const digest=async text=>'sha256:'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
async function boundedText(url,max){
 const response=await fetch(url,{method:'GET',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',headers:{Accept:'application/json'}});
 if(!response.ok)fail('FETCH');
 const declared=Number(response.headers.get('content-length'));if(Number.isFinite(declared)&&declared>max)fail('SIZE');
 const text=await response.text();if(encoder.encode(text).length>max)fail('SIZE');return text;
}
async function index(){
 const url=new URL('../.well-known/sutra-knowledge.json',import.meta.url),text=await boundedText(url,MAX_LINK),value=parseUniqueJson(text,{maxChars:MAX_LINK,maxDepth:6});
 if(value?.profile!=='sutra-knowledge-index/v1'||!Array.isArray(value.links)||value.links.length>16)fail('INDEX');
 return {url,value};
}
async function descriptor(id){
 if(typeof id!=='string'||!/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(id))fail('ID');
 const {value}=await index(),entry=value.links.find(x=>x?.id===id);if(!entry||typeof entry.href!=='string')fail('UNKNOWN');
 const url=new URL(entry.href,import.meta.url),self=new URL(import.meta.url);
 if(url.origin!==self.origin||!url.pathname.startsWith('/knowledge/')||!url.pathname.endsWith('.knowledge.json'))fail('LINK_URL');
 const text=await boundedText(url,MAX_LINK),link=admitKnowledgeLinkText(text);if(link.id!==id)fail('LINK_ID');
 return {url,link};
}
async function pinned(base,spec){
 if(!spec||typeof spec.url!=='string'||!HASH.test(spec.digest))fail('PIN_SPEC');
 const url=new URL(spec.url,base),origin=new URL(base).origin;
 if(url.origin!==origin||!url.pathname.startsWith('/knowledge/')||url.search||url.hash)fail('PIN_URL');
 const text=await boundedText(url,MAX_RESOURCE);if(await digest(text)!==spec.digest)fail('PIN_MISMATCH');
 return parseUniqueJson(text,{maxChars:MAX_RESOURCE,maxDepth:12});
}
export async function challengePublicKnowledge({id}={}){
 const {url,link}=await descriptor(id),parent=await pinned(url,link.investigation),result=await challengePortableKnowledge(parent,{maxScenarios:8});
 return {profile:'sutra-public-knowledge-challenge/v1',descriptorId:id,descriptorUrl:url.href,result,authority:'NONE',qualification:'Deterministic bounded challenge over exact pinned public SUTRA investigation bytes. No visitor workspace state, model inference, source truth or decision authority.'};
}
export async function previewPublicKnowledgeRevision({id}={}){
 const {url,link}=await descriptor(id);if(!link.revision)fail('NO_REVISION');
 const [parent,child]=await Promise.all([pinned(url,link.investigation),pinned(url,link.revision)]),result=await previewPortableRevision(parent,child);
 return {profile:'sutra-public-knowledge-revision-preview/v1',descriptorId:id,descriptorUrl:url.href,result,authority:'NONE',qualification:'Exact-parent deterministic revision preview over pinned public artifacts. No revision is adopted or published and no source truth is established.'};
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
