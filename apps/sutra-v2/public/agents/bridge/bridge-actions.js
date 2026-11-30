import {challengePublicKnowledge,previewPublicKnowledgeRevision,readCoreContract,executePublicCore,coreRequestSchema} from '../knowledge-actions.js';
// Cross-site bridge deliberately exposes public read-only capability and knowledge metadata only.
// Visitor workspace state, evidence, question drafts and writes never cross this bridge.
const empty={type:'object',properties:{},additionalProperties:false};
const knowledgeId={type:'object',properties:{id:{type:'string',pattern:'^[A-Za-z][A-Za-z0-9_-]{0,63}$'}},required:['id'],additionalProperties:false};
const readJson=async(url,label)=>{const response=await fetch(url,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});if(!response.ok)throw new Error(label+' is unavailable.');return response.json();};
async function readPublicCapabilities(){
 const manifest=await readJson(new URL('../agent-manifest.json',import.meta.url),'Public SUTRA manifest');
 return {brand:String(manifest.brand||'SUTRA'),networks:(manifest.networks||[]).map(x=>String(x.name)).slice(0,16),runtime:String(manifest.deployment?.runtime||'/runtime.js'),directByok:manifest.deployment?.direct_byok===true,publicMcpFacade:manifest.deployment?.public_mcp_facade===true,knowledgeProfile:'sutra-knowledge-link/v1',knowledgeIndex:'/.well-known/sutra-knowledge.json',authority:'NONE'};
}
async function readKnowledgeIndex(){
 const value=await readJson(new URL('../../.well-known/sutra-knowledge.json',import.meta.url),'Public SUTRA knowledge index');
 if(value?.profile!=='sutra-knowledge-index/v1'||!Array.isArray(value.links))throw new Error('Public SUTRA knowledge index is invalid.');
 return {profile:value.profile,links:value.links.slice(0,16).map(x=>({id:String(x.id),title:String(x.title),href:String(x.href),domain:String(x.domain)})),authority:'NONE'};
}
async function inspectKnowledge({id}){
 const index=await readKnowledgeIndex(),entry=index.links.find(x=>x.id===id);if(!entry)throw new Error('Unknown public SUTRA knowledge link.');
 const url=new URL(entry.href,import.meta.url),self=new URL(import.meta.url);
 if(url.origin!==self.origin||!url.pathname.startsWith('/knowledge/')||!url.pathname.endsWith('.knowledge.json'))throw new Error('Unsafe public SUTRA knowledge-link location.');
 const link=await readJson(url,'Public SUTRA knowledge link');if(link?.profile!=='sutra-knowledge-link/v1'||link.id!==id)throw new Error('Public SUTRA knowledge link is invalid.');
 return {profile:link.profile,id:link.id,title:link.title,claim:link.claim,dependsOn:(link.dependsOn||[]).slice(0,32),unresolved:(link.unresolved||[]).slice(0,32),operations:(link.operations||[]).slice(0,8),resource:url.href,authority:'NONE',qualification:'Public descriptor only. Digests and replay do not establish source truth, freshness or publisher identity.'};
}
export function registerActions(actions){
 actions.register({name:'get_core_contract',description:'Read the bounded deterministic SUTRA Core contract. No private state.',effect:'read',availability:'bridge',callerOrigins:['*'],inputSchema:empty,execute:readCoreContract});
 actions.register({name:'execute_core',description:'Execute a bounded local Core request from supplied JSON text only. No inference, retrieval, writes or source truth authority.',effect:'read',availability:'bridge',callerOrigins:['*'],inputSchema:coreRequestSchema,execute:executePublicCore});
 const bridge={effect:'read',availability:'bridge',callerOrigins:['*']};
 actions.register({name:'get_sutra_capabilities',description:'Read SUTRA public agent-network and browser-runtime capabilities. Public metadata only; no visitor or workspace state.',...bridge,inputSchema:empty,execute:readPublicCapabilities});
 actions.register({name:'list_knowledge_links',description:'List public SUTRA challengeable-knowledge descriptors. Public metadata only; no visitor or workspace state.',...bridge,inputSchema:empty,execute:readKnowledgeIndex});
 actions.register({name:'inspect_knowledge_link',description:'Inspect one public SUTRA knowledge-link descriptor by ID. Read only; no visitor or workspace state.',...bridge,inputSchema:knowledgeId,execute:inspectKnowledge});
 actions.register({name:'challenge_knowledge_link',description:'Run a bounded deterministic challenge over one exact pinned public SUTRA knowledge link. Public artifacts only; no visitor workspace state or model.',...bridge,inputSchema:knowledgeId,execute:challengePublicKnowledge});
 actions.register({name:'preview_knowledge_revision',description:'Replay one public SUTRA exact-parent revision candidate and return dependency impact without adopting or publishing it.',...bridge,inputSchema:knowledgeId,execute:previewPublicKnowledgeRevision});
}
