import {challengePublicKnowledge,previewPublicKnowledgeRevision,readCoreContract,executePublicCore,coreRequestSchema} from './knowledge-actions.js';
// Sponsor-compatible SUTRA page actions. The page installs the trusted hook;
// this module contains no credentials and does not persist visitor data.
const empty={type:'object',properties:{},additionalProperties:false};
const question={type:'object',properties:{question:{type:'string',minLength:1,maxLength:2000}},required:['question'],additionalProperties:false};
const knowledgeId={type:'object',properties:{id:{type:'string',pattern:'^[A-Za-z][A-Za-z0-9_-]{0,63}$'}},required:['id'],additionalProperties:false};
const hook=()=>{const value=globalThis.__SUTRA_AGENT_ACTIONS__;if(!value)throw new Error('SUTRA page actions are not ready.');return value;};
const readJson=async(url,label)=>{
 const response=await fetch(url,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
 if(!response.ok)throw new Error(label+' is unavailable.');
 return response.json();
};
const publicKnowledgeIndex=async()=>{
 const url=new URL('../.well-known/sutra-knowledge.json',import.meta.url),value=await readJson(url,'Public SUTRA knowledge index');
 if(value?.profile!=='sutra-knowledge-index/v1'||!Array.isArray(value.links))throw new Error('Public SUTRA knowledge index is invalid.');
 return {profile:value.profile,links:value.links.slice(0,16).map(x=>({id:String(x.id),title:String(x.title),href:String(x.href),domain:String(x.domain)})),authority:'NONE'};
};
const inspectKnowledge=async({id})=>{
 const index=await publicKnowledgeIndex(),entry=index.links.find(x=>x.id===id);
 if(!entry)throw new Error('Unknown public SUTRA knowledge link.');
 const url=new URL(entry.href,import.meta.url),self=new URL(import.meta.url);
 if(url.origin!==self.origin||!url.pathname.startsWith('/knowledge/')||!url.pathname.endsWith('.knowledge.json'))throw new Error('Unsafe public SUTRA knowledge-link location.');
 const link=await readJson(url,'Public SUTRA knowledge link');
 if(link?.profile!=='sutra-knowledge-link/v1'||link.id!==id)throw new Error('Public SUTRA knowledge link is invalid.');
 return {profile:link.profile,id:link.id,title:link.title,claim:link.claim,dependsOn:(link.dependsOn||[]).slice(0,32),unresolved:(link.unresolved||[]).slice(0,32),operations:(link.operations||[]).slice(0,8),resource:url.href,authority:'NONE',qualification:'Public descriptor only. Digests and replay do not establish source truth, freshness or publisher identity.'};
};
const publicCapabilities=async()=>{
 const manifest=await readJson(new URL('./agent-manifest.json',import.meta.url),'Public SUTRA manifest');
 return {brand:String(manifest.brand||'SUTRA'),networks:(manifest.networks||[]).map(x=>String(x.name)).slice(0,16),runtime:String(manifest.deployment?.runtime||'/runtime.js'),directByok:manifest.deployment?.direct_byok===true,publicMcpFacade:manifest.deployment?.public_mcp_facade===true,knowledgeProfile:'sutra-knowledge-link/v1',knowledgeIndex:'/.well-known/sutra-knowledge.json',authority:'NONE'};
};
export function registerActions(actions){
 actions.register({name:'get_core_contract',description:'Read the bounded deterministic SUTRA Core contract. No private state.',effect:'read',inputSchema:empty,execute:readCoreContract});
 actions.register({name:'execute_core',description:'Execute a bounded local Core request from supplied JSON text only. No inference, retrieval, writes or source truth authority.',effect:'read',inputSchema:coreRequestSchema,execute:executePublicCore});
 actions.register({name:'read_workspace',description:'Read bounded non-secret state from the current SUTRA page. No API key, raw private source text, session secret or hidden model message is returned.',effect:'read',inputSchema:empty,execute:()=>hook().readWorkspace()});
 actions.register({name:'review_living_version',description:'Run SUTRA deterministic six-role living-knowledge review on the exact current evaluated version. This performs no model request and changes nothing.',effect:'read',inputSchema:empty,execute:()=>hook().reviewLivingVersion()});
 actions.register({name:'propose_question_revision',description:'Prepare a visible question-revision proposal only. This action never changes the investigation question itself; the visitor must confirm the exact proposal in SUTRA before the editable draft changes.',effect:'read',inputSchema:question,execute:args=>hook().proposeQuestion(args.question)});
 actions.register({name:'get_sutra_capabilities',description:'Read SUTRA public browser-agent publication metadata and runtime capabilities. This contains only public site information.',effect:'read',inputSchema:empty,execute:publicCapabilities});
 actions.register({name:'list_knowledge_links',description:'List bounded public SUTRA challengeable-knowledge descriptors. Public metadata only; no private workspace state.',effect:'read',inputSchema:empty,execute:publicKnowledgeIndex});
 actions.register({name:'inspect_knowledge_link',description:'Inspect one exact public SUTRA knowledge-link descriptor by ID. Returns declared claim, dependencies, unresolved obligations and allowed operations; no source truth authority.',effect:'read',inputSchema:knowledgeId,execute:inspectKnowledge});
 actions.register({name:'challenge_knowledge_link',description:'Run a bounded deterministic semantic challenge over one exact pinned public SUTRA knowledge link. Public artifacts only; no model, workspace state or source-truth authority.',effect:'read',inputSchema:knowledgeId,execute:challengePublicKnowledge});
 actions.register({name:'preview_knowledge_revision',description:'Replay the exact pinned parent and published candidate revision for one public SUTRA knowledge link and return dependency impact without adopting the revision.',effect:'read',inputSchema:knowledgeId,execute:previewPublicKnowledgeRevision});
}
