import {challengePublicKnowledge,previewPublicKnowledgeRevision,readCoreContract,executePublicCore,coreRequestSchema,readPublicCapabilities,readKnowledgeIndex,inspectKnowledge} from './knowledge-actions.js';
// Public read-only actions; no visitor workspace hook, credentials or persistent visitor data.
const empty={type:'object',properties:{},additionalProperties:false};
const knowledgeId={type:'object',properties:{id:{type:'string',pattern:'^[A-Za-z][A-Za-z0-9_-]{0,63}$'}},required:['id'],additionalProperties:false};
export function registerActions(actions){
 actions.register({name:'get_core_contract',description:'Read the bounded deterministic SUTRA Core contract. No private state.',effect:'read',inputSchema:empty,execute:readCoreContract});
 actions.register({name:'execute_core',description:'Execute a bounded local Core request from supplied JSON text only. No inference, retrieval, writes or source truth authority.',effect:'read',inputSchema:coreRequestSchema,execute:executePublicCore});
 actions.register({name:'get_sutra_capabilities',description:'Read SUTRA public browser-agent publication metadata and runtime capabilities. This contains only public site information.',effect:'read',inputSchema:empty,execute:readPublicCapabilities});
 actions.register({name:'list_knowledge_links',description:'List bounded public SUTRA challengeable-knowledge descriptors. Public metadata only; no private workspace state.',effect:'read',inputSchema:empty,execute:readKnowledgeIndex});
 actions.register({name:'inspect_knowledge_link',description:'Inspect one exact public SUTRA knowledge-link descriptor by ID. Returns declared claim, dependencies, unresolved obligations and allowed operations; no source truth authority.',effect:'read',inputSchema:knowledgeId,execute:inspectKnowledge});
 actions.register({name:'challenge_knowledge_link',description:'Run a bounded deterministic semantic challenge over one exact pinned public SUTRA knowledge link. Public artifacts only; no model, workspace state or source-truth authority.',effect:'read',inputSchema:knowledgeId,execute:challengePublicKnowledge});
 actions.register({name:'preview_knowledge_revision',description:'Replay the exact pinned parent and published candidate revision for one public SUTRA knowledge link and return dependency impact without adopting the revision.',effect:'read',inputSchema:knowledgeId,execute:previewPublicKnowledgeRevision});
}
