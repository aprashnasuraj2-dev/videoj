// Browser-local SUTRA website grounding. The model can read bounded public workspace
// state and prepare a local draft change, but it cannot execute that change.
// A human must confirm the exact proposal through the owning UI.
import {createLocalActionRegistry} from '../sutra-actions/index.js';
import {validateData} from './vendor/nsdeploy/actions.js';
import {parseUniqueJson} from './strict-json.js';

export const SITE_TOOLS_REF='/local/sutra-site';
export const SITE_TOOL_NAMES=Object.freeze(['website_read_workspace','website_review_living_version','website_propose_question_revision']);

const readSchema=Object.freeze({type:'object',properties:{},required:[],additionalProperties:false});
const questionSchema=Object.freeze({type:'object',properties:{question:{type:'string',minLength:1,maxLength:2000}},required:['question'],additionalProperties:false});
const reviewSchema=readSchema;
const definitions=Object.freeze([
 Object.freeze({name:'website_read_workspace',description:'Read bounded non-secret state from the current SUTRA page: question, visible status, current investigation digest and source count. Raw source text and credentials are never returned.',inputSchema:readSchema}),
 Object.freeze({name:'website_review_living_version',description:'Run SUTRA\'s deterministic six-role living-knowledge review over the exact current investigation version in this browser. Returns bounded coordination metadata only; it does not contact a model, adopt evidence, or mutate the workspace.',inputSchema:reviewSchema}),
 Object.freeze({name:'website_propose_question_revision',description:'Prepare a proposed change to the current SUTRA investigation question. This does not modify the page. A human must inspect and confirm the exact proposal in the browser UI.',inputSchema:questionSchema})
]);
const fail=code=>{const e=Error(code);e.code=code;throw e;};
function snapshot(value){
 let text;try{text=JSON.stringify(value);}catch{fail('SITE_STATE');}
 if(typeof text!=='string'||text.length>16384)fail('SITE_STATE');
 try{return parseUniqueJson(text,{maxChars:16384,maxDepth:10});}catch{fail('SITE_STATE');}
}
export function createSiteMcp({readState,reviewLivingVersion,applyQuestion,onProposal,signal}={}){
 if(typeof readState!=='function'||typeof reviewLivingVersion!=='function'||typeof applyQuestion!=='function'||onProposal!==undefined&&typeof onProposal!=='function')fail('SITE_CONFIG');
 const registry=createLocalActionRegistry([{
  name:'set_question_draft',effect:'write_local',destination:'SUTRA reviewed workspace question draft',
  description:'Replace the editable investigation question in this browser tab only.',
  validate:args=>typeof args?.question==='string'&&args.question.trim().length>0&&args.question.length<=2000,
  execute:async args=>snapshot(await applyQuestion(args.question))
 }]);
 const pending=new Map();
 const current=()=>{if(signal?.aborted)fail('CANCELLED');};
 function validate(schema,args){try{validateData(schema,args);}catch{fail('SITE_ARGUMENTS');}}
 return Object.freeze({
  async listTools(){current();return definitions.map(x=>structuredClone(x));},
  async callTool(name,args){
   current();
   if(name==='website_read_workspace'){validate(readSchema,args);return JSON.stringify(snapshot(await readState()));}
   if(name==='website_review_living_version'){validate(reviewSchema,args);return JSON.stringify(snapshot(await reviewLivingVersion()));}
   if(name==='website_propose_question_revision'){
    validate(questionSchema,args);
    const proposal=registry.prepare('set_question_draft',{question:args.question});
    pending.set(proposal.id,proposal);try{onProposal?.(structuredClone(proposal));}catch{}
    return JSON.stringify({status:'REQUIRES_HUMAN_CONFIRMATION',proposal:{id:proposal.id,name:proposal.name,effect:proposal.effect,destination:proposal.destination,description:proposal.description,args:proposal.args},authority:'NONE'});
   }
   fail('SITE_TOOL');
  },
  listPending(){current();return [...pending.values()].map(x=>structuredClone(x));},
  cancel(id){current();const ok=registry.cancel(id);pending.delete(id);return ok;},
  async confirm(id){current();if(!pending.has(id))fail('SITE_PROPOSAL');const result=await registry.execute(id);pending.delete(id);current();return snapshot(result);}
 });
}
