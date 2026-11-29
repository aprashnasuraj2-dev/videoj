// Canonical versioned semantic intent IR. Records obligations without resolving them by assertion.
import {parseUniqueJson} from '../sutra-consent/strict-json.js';
import {casePin} from './pinned-investigation.js';
import {semanticOperationExpression} from './semantic-operation-schema.js';
import {previewSemanticQuestion} from './semantic-question-engine.js';

export const VERSION='sutra-semantic-intent-ir/v2';
export const LEGACY_VERSION='sutra-semantic-intent-ir/v1';
export const OBLIGATIONS=Object.freeze(['source','extraction','entityResolution','scope','relationship','method','computation','empiricalValidity','applicability']);
const HASH=/^sha256:[a-f0-9]{64}$/;
const fail=x=>{throw TypeError('INTENT_IR_'+x);};
const keys=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const parse=(s,d=14)=>parseUniqueJson(s,{maxChars:262144,maxDepth:d});
const sort=(a,b)=>a<b?-1:a>b?1:0;
function operator(expression){return typeof expression==='string'?(expression.match(/(>=|<=|==|>|<)(?=\[)/)?.[1]??null):null;}
function relationship(candidate,question,types){
 const roles=Object.fromEntries(Object.entries(candidate.mapping??{}).sort(([a],[b])=>sort(a,b)));
 const mode=candidate.mode;
 const denominatorBinding=mode==='RATIO'?roles.denominator??null:['SIGNED_RELATIVE_CHANGE','TEMPORAL_RELATIVE_CHANGE'].includes(mode)?roles.prior??null:null;
 const baselineBinding=['SIGNED_DIFFERENCE','SIGNED_RELATIVE_CHANGE','TEMPORAL_RELATIVE_CHANGE','PERCENTAGE_POINT_CHANGE'].includes(mode)?roles.prior??null:null;
 const declaredTypes=Object.fromEntries([...new Set(Object.values(roles))].sort(sort).map(id=>[id,types.get(id)??null]));
 return {mode,operator:operator(candidate.expression),negated:/\b(?:not|no)\s+(?:greater|less|more|higher|lower)\b/i.test(question),denominatorBinding,baselineBinding,roles,declaredTypes};
}
function obligations(candidate){
 const executable=candidate.status==='KERNEL_READY';
 return {
  source:{state:'PINNED_BYTES_ONLY',note:'Byte identity and declared lineage only; authenticity and truth remain unverified.'},
  extraction:{state:'EXACT_REVIEWED_SPANS',note:'Only already reviewed binding spans are referenced.'},
  entityResolution:{state:'CALLER_DECLARED_UNVERIFIED',note:'Alias-to-binding mappings are declarations, not established identity.'},
  scope:{state:'DECLARED_NOT_ESTABLISHED',note:'Declared type scopes are retained without external applicability inference.'},
  relationship:{state:executable?'PROPOSED_UNREVIEWED':'UNSUPPORTED_OR_PORTABLE_ONLY',note:'Candidate relationship is generated but not approved as intended meaning.'},
  method:{state:'UNVERIFIED',note:'Method validity is not established by parsing or arithmetic.'},
  computation:{state:executable?'KERNEL_READY':'NOT_KERNEL_READY',note:'Kernel readiness is distinct from semantic correctness.'},
  empiricalValidity:{state:'UNVERIFIED',note:'No empirical truth or study validity is inferred.'},
  applicability:{state:'UNVERIFIED',note:'No external or professional applicability is inferred.'}
 };
}
const canonical=x=>x===null||typeof x!=='object'?JSON.stringify(x):Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
const same=(a,b)=>canonical(a)===canonical(b);
function validateObligations(o){
 if(!keys(o,OBLIGATIONS))fail('OBLIGATIONS');
 for(const k of OBLIGATIONS)if(!keys(o[k],['state','note'])||typeof o[k].state!=='string'||!o[k].state||typeof o[k].note!=='string'||!o[k].note)fail('OBLIGATION_'+k);
}
export async function buildSemanticIntentIR(input){
 const preview=await previewSemanticQuestion(input),c=parse(input.contractText,10),types=new Map(c.bindings.map(b=>[b.id,b.type]));
 const sources=c.sources.map(s=>({id:s.id,digest:s.digest,lineage:s.lineage})).sort((a,b)=>sort(a.id,b.id));
 const bindings=c.bindings.map(b=>({id:b.id,sourceId:b.span.sourceId,span:b.span,type:b.type})).sort((a,b)=>sort(a.id,b.id));
 const candidates=preview.candidates.map(x=>({id:x.id,meaning:x.mode.replaceAll('_',' ').toLowerCase(),mode:x.mode,status:x.status,expression:x.expression,
  relationship:relationship(x,c.question.text,types),obligations:obligations(x),decisionAuthority:'NONE'}));
 const declaredContext={
  bindingTypes:bindings.map(b=>({id:b.id,kind:b.type.kind,unit:b.type.unit,scope:b.type.scope,dimension:b.type.dimension})),
  definitions:[...new Set(bindings.map(b=>b.type.kind))].sort(sort),
  units:[...new Set(bindings.map(b=>b.type.unit))].sort(sort),
  scopes:[...new Set(bindings.map(b=>b.type.scope))].sort(sort)
 };
 const temporalContext={state:'UNRESOLVED_UNLESS_REVIEWED',anchors:[],note:'No temporal anchor is inferred from free text by the IR layer.'};
 const methodologicalAssumptions=[{id:'method_validity',state:'UNVERIFIED'},{id:'measurement_validity',state:'UNVERIFIED'}];
 const computationalRequirements=candidates.map(x=>({candidateId:x.id,kernelReady:x.status==='KERNEL_READY',expression:x.expression??null}));
 const empiricalUnknowns=['SOURCE_AUTHENTICITY','MEASUREMENT_VALIDITY','EXTERNAL_TRUTH'];
 const applicabilityLimitations=['DECLARED_SCOPE_ONLY','NO_PROFESSIONAL_APPLICABILITY_INFERENCE'];
 const intent={version:VERSION,contractDigest:input.contractPin,semanticPreviewDigest:preview.previewPin,originalQuestion:{text:c.question.text,digest:c.question.digest},
  sources,bindings,declaredContext,temporalContext,methodologicalAssumptions,computationalRequirements,empiricalUnknowns,applicabilityLimitations,candidates,unresolved:preview.unresolved,ambiguities:preview.ambiguities,reviewState:'REQUIRED',decisionAuthority:'NONE',
  qualification:'Versioned semantic intent record only. Source, extraction, entity, scope, relationship, method, computation, empirical-validity and applicability obligations remain separate; no unresolved obligation becomes approval.'};
 const intentText=JSON.stringify(intent),intentPin=await casePin(intentText);return freeze({...intent,intentText,intentPin});
}
export async function verifySemanticIntentIR(intentText,intentPin){
 if(typeof intentPin!=='string'||!HASH.test(intentPin)||await casePin(intentText)!==intentPin)fail('PIN');
 const x=parse(intentText,16);
 const legacy=x.version===LEGACY_VERSION,root=legacy?
  ['version','contractDigest','semanticPreviewDigest','originalQuestion','sources','bindings','candidates','unresolved','ambiguities','reviewState','decisionAuthority','qualification']:
  ['version','contractDigest','semanticPreviewDigest','originalQuestion','sources','bindings','declaredContext','temporalContext','methodologicalAssumptions','computationalRequirements','empiricalUnknowns','applicabilityLimitations','candidates','unresolved','ambiguities','reviewState','decisionAuthority','qualification'];
 if(!keys(x,root)||!legacy&&x.version!==VERSION||x.decisionAuthority!=='NONE'||x.reviewState!=='REQUIRED'||!HASH.test(x.contractDigest)||!HASH.test(x.semanticPreviewDigest))fail('ROOT');
 if(!keys(x.originalQuestion,['text','digest'])||typeof x.originalQuestion.text!=='string'||!HASH.test(x.originalQuestion.digest)||await casePin(x.originalQuestion.text)!==x.originalQuestion.digest)fail('QUESTION');
 if(!Array.isArray(x.sources)||!Array.isArray(x.bindings)||!Array.isArray(x.candidates)||!Array.isArray(x.unresolved)||!Array.isArray(x.ambiguities))fail('ARRAYS');
 const sourceIds=new Set();for(const s of x.sources){if(!keys(s,['id','digest','lineage'])||sourceIds.has(s.id)||!HASH.test(s.digest))fail('SOURCE');sourceIds.add(s.id);}
 const bindingIds=new Set(),types=new Map();for(const b of x.bindings){if(!keys(b,['id','sourceId','span','type'])||bindingIds.has(b.id)||!(sourceIds.has(b.sourceId)||b.sourceId==='question')||!keys(b.span,['sourceId','start','end','quote'])||b.span.sourceId!==b.sourceId||!Number.isSafeInteger(b.span.start)||!Number.isSafeInteger(b.span.end)||b.span.start<0||b.span.end<=b.span.start||typeof b.span.quote!=='string'||new TextEncoder().encode(b.span.quote).length!==b.span.end-b.span.start||!keys(b.type,['kind','unit','scope','dimension'])||!Array.isArray(b.type.dimension)||b.type.dimension.length!==3||!b.type.dimension.every(n=>Number.isInteger(n)&&n>=-16&&n<=16))fail('BINDING');bindingIds.add(b.id);types.set(b.id,b.type);}
 if(!legacy){
  if(!keys(x.declaredContext,['bindingTypes','definitions','units','scopes'])||!Array.isArray(x.declaredContext.bindingTypes)||!Array.isArray(x.declaredContext.definitions)||!Array.isArray(x.declaredContext.units)||!Array.isArray(x.declaredContext.scopes))fail('DECLARED_CONTEXT');
  if(!keys(x.temporalContext,['state','anchors','note'])||x.temporalContext.state!=='UNRESOLVED_UNLESS_REVIEWED'||!Array.isArray(x.temporalContext.anchors)||x.temporalContext.anchors.length!==0||typeof x.temporalContext.note!=='string')fail('TEMPORAL_CONTEXT');
  if(!Array.isArray(x.methodologicalAssumptions)||!Array.isArray(x.computationalRequirements)||!Array.isArray(x.empiricalUnknowns)||!Array.isArray(x.applicabilityLimitations)||!x.empiricalUnknowns.includes('EXTERNAL_TRUTH')||!x.applicabilityLimitations.includes('DECLARED_SCOPE_ONLY'))fail('CONTEXT');
  const typeIds=new Set();for(const row of x.declaredContext.bindingTypes){if(!keys(row,['id','kind','unit','scope','dimension'])||typeIds.has(row.id)||!bindingIds.has(row.id)||!Array.isArray(row.dimension))fail('DECLARED_CONTEXT');typeIds.add(row.id);}
  if(typeIds.size!==bindingIds.size)fail('DECLARED_CONTEXT');
  const bindingTypes=x.bindings.map(b=>({id:b.id,...b.type}));const declared={bindingTypes,definitions:[...new Set(bindingTypes.map(t=>t.kind))].sort(sort),units:[...new Set(bindingTypes.map(t=>t.unit))].sort(sort),scopes:[...new Set(bindingTypes.map(t=>t.scope))].sort(sort)};if(!same(x.declaredContext,declared))fail('DECLARED_CONTEXT_MISMATCH');
  if(!same(x.methodologicalAssumptions,[{id:'method_validity',state:'UNVERIFIED'},{id:'measurement_validity',state:'UNVERIFIED'}])||!same(x.empiricalUnknowns,['SOURCE_AUTHENTICITY','MEASUREMENT_VALIDITY','EXTERNAL_TRUTH'])||!same(x.applicabilityLimitations,['DECLARED_SCOPE_ONLY','NO_PROFESSIONAL_APPLICABILITY_INFERENCE']))fail('CONTEXT_OBLIGATION_MISMATCH');
 }
 const candidateIds=new Set();for(const c of x.candidates){
  if(!keys(c,['id','meaning','mode','status','expression','relationship','obligations','decisionAuthority'])||candidateIds.has(c.id)||c.decisionAuthority!=='NONE')fail('CANDIDATE');candidateIds.add(c.id);validateObligations(c.obligations);
  if(!keys(c.relationship,['mode','operator','negated','denominatorBinding','baselineBinding','roles','declaredTypes'])||c.relationship.mode!==c.mode||typeof c.relationship.negated!=='boolean')fail('RELATIONSHIP');
  for(const id of Object.values(c.relationship.roles))if(!bindingIds.has(id))fail('ROLE_BINDING');
  for(const id of Object.keys(c.relationship.declaredTypes))if(!bindingIds.has(id))fail('TYPE_BINDING');
  if(!legacy){
   if(!['KERNEL_READY','PORTABLE_ONLY'].includes(c.status)||c.meaning!==c.mode.replaceAll('_',' ').toLowerCase()||!same(c.obligations,obligations(c)))fail('CANDIDATE_OBLIGATION_MISMATCH');
   if(c.status==='KERNEL_READY'){let expected;try{expected=semanticOperationExpression(c.mode,c.relationship.roles,c.relationship.operator);}catch{fail('EXPRESSION_ROLE_MISMATCH');}if(c.expression!==expected)fail('EXPRESSION_ROLE_MISMATCH');}
   else if(c.expression!==null||Object.keys(c.relationship.roles).length||c.mode!=='AGGREGATE_MEAN')fail('PORTABLE_ONLY_MISMATCH');
   if(!same(c.relationship,relationship({mapping:c.relationship.roles,mode:c.mode,expression:c.expression},x.originalQuestion.text,types)))fail('RELATIONSHIP_MISMATCH');
  }
 }
 if(!legacy){
  if(x.computationalRequirements.length!==candidateIds.size)fail('COMPUTATION');
  const reqIds=new Set();for(const r of x.computationalRequirements){if(!keys(r,['candidateId','kernelReady','expression'])||reqIds.has(r.candidateId)||!candidateIds.has(r.candidateId)||typeof r.kernelReady!=='boolean')fail('COMPUTATION');reqIds.add(r.candidateId);const c=x.candidates.find(c=>c.id===r.candidateId);if(r.kernelReady!==(c.status==='KERNEL_READY')||r.expression!==c.expression)fail('COMPUTATION_MISMATCH');}
 }
 return freeze(x);
}

// A self-repinned record proves consistency, not provenance. At an authority boundary,
// independently retained inputs must reproduce the entire canonical record.
export async function verifySemanticIntentAgainstInputs(intentText,intentPin,input){
 await verifySemanticIntentIR(intentText,intentPin);const expected=await buildSemanticIntentIR(input);
 if(expected.intentPin!==intentPin||expected.intentText!==intentText)fail('EXACT_INPUT_REPLAY');
 return expected;
}
