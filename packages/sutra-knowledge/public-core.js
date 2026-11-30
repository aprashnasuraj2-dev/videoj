// Versioned, data-only entry to existing SUTRA deterministic kernels.
// No network, model, credentials, workspace mutation, or external action authority.
import {parseUniqueJson} from '../sutra-consent/strict-json.js';
import {createVerifier,replayReport} from './index.js';
import {evaluateFrontier} from './frontier.js';
import {triageReviewedInterpretations} from './semantic-triage.js';
import {replayPortableKnowledge,challengePortableKnowledge,previewPortableRevision,forkPortableKnowledge} from './portable-knowledge-operation.js';

const MAX_BYTES=262144,MAX_DEPTH=16;
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;};
const str={type:'string',minLength:1};
const pin={type:'string',pattern:'^sha256:[a-f0-9]{64}$'};
const artifact={type:'object',required:['profile','domain','title','versionText','versionDigest','qualification'],properties:{profile:{const:'sutra-portable-investigation/v2'},domain:str,title:str,versionText:str,versionDigest:pin,qualification:str,sourceManifest:{type:'array',maxItems:32},change:str},additionalProperties:false};
const shape=(properties,required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false});
// Output schemas describe canonical returned data, not empirical validity.
const constant=constValue=>({const:constValue});
const strings={type:'array',items:{type:'string'}};
const records={type:'array',items:{type:'object'}};
const record={type:'object'};
const nullableString={type:['string','null']};
const boolean={type:'boolean'};
const count={type:'integer',minimum:0};
const none=constant('NONE');
const qualification=str;
const dimension={type:'array',items:{type:'integer',minimum:-16,maximum:16},minItems:3,maxItems:3};
const outcome={oneOf:[
 shape({status:{enum:['assumption_declared','computed']},value:{type:'string',pattern:'^-?(0|[1-9][0-9]*)/[1-9][0-9]*$'},dimension}),
 shape({status:{enum:['constraint_satisfied','constraint_refuted']},comparison:{enum:['eq','le','lt','ge','gt']}}),
 shape({status:{enum:['blocked','incompatible','indeterminate']},reason:str})
]};
const receipt=shape({id:str,nodeDigest:pin,dependencies:{type:'array',maxItems:2,items:shape({id:str,receiptDigest:pin})},outcome,receiptDigest:pin});
const resultSchemas={
 triage_reviewed:shape({version:constant('sutra-reviewed-semantic-triage/v1'),contractDigest:pin,batchDigest:pin,state:{enum:['DIVERGENT_CONDITIONAL_OUTCOMES','INCOMPLETE_CANDIDATE_EVALUATION','AGREEMENT_ON_SUPPLIED_CONDITIONAL_OUTCOMES']},groups:shape({satisfied:strings,refuted:strings,unresolved:strings,refused:strings}),reviewPairs:records,questionRelevance:constant('UNVERIFIED'),semanticInterpretation:constant('UNVERIFIED'),methodValidity:constant('UNVERIFIED'),empiricalSupport:constant('UNVERIFIED'),candidateCoverage:constant('SUPPLIED_CANDIDATES_ONLY'),decisionAuthority:none,clarificationPriority:str,qualification,contrast:record}),
 challenge_claim:shape({profile:constant('sutra-portable-challenge/v1'),domain:str,versionDigest:pin,status:{enum:['NO_ELIGIBLE_BINDING','DISTINGUISHING_SCENARIO_FOUND','NO_WITNESS_IN_SEARCHED_SCENARIOS']},eligiblePairs:records,rankedBindings:strings,witnesses:records,evaluatedScenarioCount:count,possibleScenarioCount:count,truncated:boolean,ancestry:record,decisionAuthority:none,qualification}),
 plan_observations:shape({version:constant(1),decisionId:str,costUnit:str,worlds:{type:'array',minItems:1,maxItems:12,items:shape({id:str,decision:str,graphDigest:pin,receiptDigest:pin})},qualification,status:{enum:['unresolved_worlds','invariant_decision','conditional_observation_plan','insufficient_observations']},plan:{type:['object','null']},statesEvaluated:count,unresolved:strings,witness:{type:['array','null'],items:str}},['version','decisionId','costUnit','worlds','qualification','status','plan','statesEvaluated']),
 evaluate_graph:shape({report:shape({schemaVersion:constant(1),kernel:constant('sutra-exact-quantity/0.1.0'),graphDigest:pin,receipts:{type:'array',minItems:1,maxItems:256,items:receipt}}),reportText:str,stats:shape({executed:strings,reused:strings,removed:strings})}),
 preview_revision:shape({profile:constant('sutra-portable-revision-preview/v1'),domain:str,parentDigest:pin,childDigest:pin,change:nullableString,sourceChanges:records,bindingChanges:records,candidates:records,triage:record,affectedDependencyNodes:strings,nextReview:strings,missing:records,decisionAuthority:none,qualification}),
 fork_investigation:shape({profile:constant('sutra-portable-fork/v1'),parentDigest:pin,childDigest:pin,artifact,decisionAuthority:none}),
 replay_investigation:shape({profile:constant('sutra-portable-replay/v1'),domain:str,title:str,versionDigest:pin,previousDigest:{oneOf:[pin,{type:'null'}]},triage:record,candidates:records,decisionAuthority:none,qualification}),
 replay_graph:boolean
};
const op=(family,input,scope,output)=>({family,input,scope,output,execution:'deterministic-local',authority:'NONE'});
const operations={
 triage_reviewed:op('Understand',shape({contractText:str,contractPin:pin,batchText:str}),'Compare caller-reviewed candidate interpretations. Not natural-language compilation or semantic validation.','sutra-reviewed-semantic-triage/v1'),
 challenge_claim:op('Challenge',shape({artifact,maxScenarios:{type:'integer',minimum:1,maximum:8}},['artifact']),'Bounded synthetic witness search; a missing witness is not proof of truth.','sutra-portable-challenge/v1'),
 plan_observations:op('Acquire',shape({frontierText:str}),'Finite declared worlds and observation partitions; plans do not acquire evidence.','frontier/v1'),
 evaluate_graph:op('Compute',shape({graphText:str}),'Exact rational dimensional graph, no arbitrary code. Inner kernel bounds and refusals apply.','exact-quantity report and stats'),
 preview_revision:op('Revise',shape({parent:artifact,child:artifact}),'Preview exact-parent revision impact without adopting it.','sutra-portable-revision-preview/v1'),
 fork_investigation:op('Revise',shape({artifact}),'Return a replayable child; parent remains unchanged; no adoption or publication.','sutra-portable-fork/v1'),
 replay_investigation:op('Replay',shape({artifact}),'Reproduce supported reviewed investigation from supplied pinned bytes; no source-truth assertion.','sutra-portable-replay/v1'),
 replay_graph:op('Replay',shape({graphText:str,reportText:str}),'Recompute exact quantity receipt and compare with caller-supplied report; matching is not independent empirical verification.','boolean')
};
for(const [name,definition] of Object.entries(operations))definition.outputSchema=resultSchemas[name];
const refusalCodes=['REQUEST_LIMIT','REQUEST_SCHEMA','REQUEST_JSON','INPUT_SCHEMA','KERNEL_REFUSED'];
const responseSchema={
 $schema:'https://json-schema.org/draft/2020-12/schema',
 oneOf:[
  ...Object.entries(operations).map(([name,definition])=>shape({profile:constant('sutra-core-result/v1'),status:constant('completed'),operation:constant(name),result:definition.outputSchema,authority:none})),
  shape({profile:constant('sutra-core-result/v1'),status:constant('refused'),operation:{enum:[null,...Object.keys(operations)]},code:{enum:refusalCodes},authority:none})
 ]
};
export const coreContract=freeze({
 profile:'sutra-core/v1',
 version:1,
 entry:'./knowledge-runtime.js',
 function:'executeCore',
 request:{encoding:'JSON text',maxBytes:MAX_BYTES,maxDepth:MAX_DEPTH,schema:shape({profile:{const:'sutra-core/v1'},operation:{enum:Object.keys(operations)},input:{type:'object'}})},
 operations,
 response:{profile:'sutra-core-result/v1',success:'completed',failure:'refused',authority:'NONE',schema:responseSchema},
 qualification:'Local deterministic operations over supplied data. No source authenticity, semantic truth, model coverage, external action or publication authority. Candidate contract; public HTTPS qualification is separate.'
});
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
// Closed, intentionally small schema vocabulary. Deeper domain admission is
// delegated to the existing canonical kernels, never reimplemented here.
function conforms(v,s){
 if(Object.hasOwn(s,'const'))return v===s.const;
 if(s.enum)return s.enum.includes(v);
 if(s.type==='string')return typeof v==='string'&&v.length>=(s.minLength??0)&&(!s.pattern||new RegExp(s.pattern).test(v));
 if(s.type==='integer')return Number.isSafeInteger(v)&&v>=s.minimum&&v<=s.maximum;
 if(s.type==='array')return Array.isArray(v)&&v.length<=s.maxItems;
 if(s.type==='object'){
  if(!plain(v))return false;
  if(!s.properties)return true;
  return s.required.every(k=>Object.hasOwn(v,k))&&Object.keys(v).every(k=>Object.hasOwn(s.properties,k)&&conforms(v[k],s.properties[k]));
 }
 return false;
}
const refusal=(operation,code)=>freeze({profile:'sutra-core-result/v1',status:'refused',operation,code,authority:'NONE'});
export async function executeCore(requestText){
 let request;
 try{
  if(typeof requestText!=='string'||requestText.length>MAX_BYTES||new TextEncoder().encode(requestText).byteLength>MAX_BYTES)return refusal(null,'REQUEST_LIMIT');
  request=parseUniqueJson(requestText,{maxChars:MAX_BYTES,maxDepth:MAX_DEPTH});
  if(!conforms(request,coreContract.request.schema))return refusal(null,'REQUEST_SCHEMA');
 }catch{return refusal(null,'REQUEST_JSON');}
 const {operation,input}=request;
 if(!conforms(input,operations[operation].input))return refusal(operation,'INPUT_SCHEMA');
 try{
  let result;
  switch(operation){
   case 'triage_reviewed':result=await triageReviewedInterpretations(input.contractText,input.contractPin,input.batchText);break;
   case 'challenge_claim':result=await challengePortableKnowledge(input.artifact,{maxScenarios:input.maxScenarios??8});break;
   case 'plan_observations':result=await evaluateFrontier(input.frontierText);break;
   case 'evaluate_graph':result=await createVerifier().evaluate(input.graphText);break;
   case 'preview_revision':result=await previewPortableRevision(input.parent,input.child);break;
   case 'fork_investigation':result=await forkPortableKnowledge(input.artifact);break;
   case 'replay_investigation':result=await replayPortableKnowledge(input.artifact);break;
   case 'replay_graph':result=await replayReport(input.graphText,input.reportText);break;
   default:return refusal(null,'REQUEST_SCHEMA');
  }
  return freeze({profile:'sutra-core-result/v1',status:'completed',operation,result,authority:'NONE'});
 }catch{return refusal(operation,'KERNEL_REFUSED');}
}
