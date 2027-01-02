import {reviewPublicSource,sourceReviewSchema,challengePublicKnowledge,previewPublicKnowledgeRevision,readCoreContract,executePublicCore,coreRequestSchema,readPublicCapabilities,readKnowledgeIndex,inspectKnowledge} from '../knowledge-actions.js';
// Cross-site bridge deliberately exposes public read-only capability and knowledge metadata only.
// Visitor workspace state, evidence, question drafts and writes never cross this bridge.
const empty={type:'object',properties:{},additionalProperties:false};
const knowledgeId={type:'object',properties:{id:{type:'string',pattern:'^[A-Za-z][A-Za-z0-9_-]{0,63}$'}},required:['id'],additionalProperties:false};
export function registerActions(actions){
 actions.register({name:'get_core_contract',description:'Read the bounded deterministic SUTRA Core contract. No private state.',effect:'read',availability:'bridge',callerOrigins:['*'],inputSchema:empty,execute:readCoreContract});
 actions.register({name:'execute_core',description:'Execute a bounded local Core request from supplied JSON text only. No inference, retrieval, writes or source truth authority.',effect:'read',availability:'bridge',callerOrigins:['*'],inputSchema:coreRequestSchema,execute:executePublicCore});
 const bridge={effect:'read',availability:'bridge',callerOrigins:['*']};
 actions.register({name:'get_sutra_capabilities',description:'Read SUTRA public agent-network and browser-runtime capabilities. Public metadata only; no visitor or workspace state.',...bridge,inputSchema:empty,execute:readPublicCapabilities});
 actions.register({name:'list_knowledge_links',description:'List public SUTRA challengeable-knowledge descriptors. Public metadata only; no visitor or workspace state.',...bridge,inputSchema:empty,execute:readKnowledgeIndex});
 actions.register({name:'inspect_knowledge_link',description:'Inspect one public SUTRA knowledge-link descriptor by ID. Read only; no visitor or workspace state.',...bridge,inputSchema:knowledgeId,execute:inspectKnowledge});
 actions.register({name:'challenge_knowledge_link',description:'Run a bounded deterministic challenge over one exact pinned public SUTRA knowledge link. Public artifacts only; no visitor workspace state or model.',...bridge,inputSchema:knowledgeId,execute:challengePublicKnowledge});
 actions.register({name:'preview_knowledge_revision',description:'Replay one public SUTRA exact-parent revision candidate and return dependency impact without adopting or publishing it.',...bridge,inputSchema:knowledgeId,execute:previewPublicKnowledgeRevision});
 actions.register({name:'review_source_details',description:'Compare supplied public or synthetic source text and its rewrite for changes to explicit facts such as dates, amounts, units and identifiers. Deterministic read only; no inference, retrieval, storage or factual authority.',effect:'read',availability:'bridge',callerOrigins:['*'],inputSchema:sourceReviewSchema,execute:reviewPublicSource});
}
