import {analyzeObjective,confirmRequirements} from './objective-intake.js';
import {capabilityCatalog,workflowRegistry,composeAlternatives} from './capabilities.js';
import {admitDesign,delegationAnalysis} from './network-designer.js';

// Event Horizon composition contracts are advisory until an exact sealed plan is
// explicitly approved by the existing execution boundary. No function in this
// module dispatches a model, peer, search, document request or write action.
export const CAPABILITY_SCHEMA='sutra-capability-descriptor/v1';
export const COMPOSITION_PLAN_SCHEMA='sutra-composition-plan/v1';
const ID=/^[A-Za-z][A-Za-z0-9_.:-]{0,79}$/;
const PIN=/^sha256:[a-f0-9]{64}$/;
const kinds=new Set(['agent','task','tool','human','publisher','evidence','operation']);
const origins=new Set(['manifest','browser-runtime','host-research','local-deterministic','publisher','peer']);
const executionKinds=new Set(['deterministic','model','host','peer','hybrid']);
const portTypes=new Set(['text','number','evidence','source','plan','proof','any']);
const blocked=new Set(['constructor','prototype','__proto__']);
const encoder=new TextEncoder();
const fail=code=>{throw Object.assign(Error('Composition contract refused ('+code+').'),{code});};
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const dense=x=>Array.isArray(x)&&Object.getPrototypeOf(x)===Array.prototype&&Reflect.ownKeys(x).length===x.length+1&&Array.from({length:x.length},(_,i)=>Object.getOwnPropertyDescriptor(x,String(i))?.enumerable).every(Boolean);
const closed=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value')&&typeof d.get!=='function'&&typeof d.set!=='function';});
const safeId=x=>typeof x==='string'&&ID.test(x)&&!blocked.has(x);
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const copy=x=>JSON.parse(JSON.stringify(x));
const unique=(xs,max=64)=>dense(xs)&&xs.length<=max&&new Set(xs).size===xs.length;
const sha=async value=>'sha256:'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(JSON.stringify(value)))),b=>b.toString(16).padStart(2,'0')).join('');

function port(name,type,unitFamily=null,required=true){return {name,type,unitFamily,required};}
const descriptorProfiles=Object.freeze({
 exact_quantity:{executionKind:'deterministic',inputs:[port('quantity','number','declared_quantity')],outputs:[port('result','number','declared_quantity')],allowedTools:['exact_quantity'],requiresModel:false,requiresHost:false,requiresPeer:false},
 semantic_intake:{executionKind:'deterministic',inputs:[port('objective','text')],outputs:[port('reviewed_meaning','plan')],allowedTools:['semantic_intake'],requiresModel:false,requiresHost:false,requiresPeer:false},
 candidate_plan:{executionKind:'model',inputs:[port('objective','text')],outputs:[port('candidate_plan','plan')],allowedTools:[],requiresModel:true,requiresHost:false,requiresPeer:false},
 challenge:{executionKind:'model',inputs:[port('candidate','plan')],outputs:[port('challenge','plan')],allowedTools:[],requiresModel:true,requiresHost:false,requiresPeer:false},
 public_sources:{executionKind:'host',inputs:[port('query','text')],outputs:[port('source','source')],allowedTools:['public_search','public_document'],requiresModel:false,requiresHost:true,requiresPeer:false},
 source_interpretation:{executionKind:'deterministic',inputs:[port('evidence','evidence')],outputs:[port('interpretation','plan')],allowedTools:['evidence_read'],requiresModel:false,requiresHost:false,requiresPeer:false},
 revision:{executionKind:'deterministic',inputs:[port('evidence','evidence')],outputs:[port('revision','plan')],allowedTools:['revision_preview'],requiresModel:false,requiresHost:false,requiresPeer:false},
 proof_replay:{executionKind:'deterministic',inputs:[port('proof','proof')],outputs:[port('replay','proof')],allowedTools:['proof_replay'],requiresModel:false,requiresHost:false,requiresPeer:false},
 peer_critique:{executionKind:'peer',inputs:[port('candidate','plan')],outputs:[port('critique','plan')],allowedTools:['peer_manifest','peer_graph'],requiresModel:true,requiresHost:false,requiresPeer:true}
});
function admitPort(x){
 if(!closed(x,['name','type','unitFamily','required'])||!safeId(x.name)||!portTypes.has(x.type)||(x.unitFamily!==null&&!safeId(x.unitFamily))||typeof x.required!=='boolean')fail('CAPABILITY_PORT');
 return freeze({...x});
}
export function admitCapabilityDescriptor(x){
 if(!closed(x,['schema','id','label','executionKind','inputs','outputs','constraints','publisherClaims','allowedTools'])||x.schema!==CAPABILITY_SCHEMA||!safeId(x.id)||typeof x.label!=='string'||!x.label.trim()||x.label.length>160||!executionKinds.has(x.executionKind)||!unique(x.inputs,16)||!unique(x.outputs,16)||!unique(x.publisherClaims,16)||!unique(x.allowedTools,16))fail('CAPABILITY_DESCRIPTOR');
 if(x.inputs.some((p,i)=>x.inputs.findIndex(q=>q?.name===p?.name)!==i)||x.outputs.some((p,i)=>x.outputs.findIndex(q=>q?.name===p?.name)!==i)||x.publisherClaims.some(c=>typeof c!=='string'||!c.trim()||c.length>240)||x.allowedTools.some(t=>!safeId(t)))fail('CAPABILITY_DESCRIPTOR');
 if(!closed(x.constraints,['requiresModel','requiresHost','requiresPeer','externalWrites','available'])||Object.values(x.constraints).some(v=>typeof v!=='boolean'))fail('CAPABILITY_CONSTRAINTS');
 return freeze({...x,inputs:x.inputs.map(admitPort),outputs:x.outputs.map(admitPort),constraints:{...x.constraints},publisherClaims:[...x.publisherClaims],allowedTools:[...x.allowedTools]});
}
export const capabilityDescriptors=freeze(capabilityCatalog.map(c=>{
 const p=descriptorProfiles[c.id];if(!p)fail('CAPABILITY_PROFILE');
 return admitCapabilityDescriptor({schema:CAPABILITY_SCHEMA,id:c.id,label:c.label,executionKind:p.executionKind,inputs:p.inputs,outputs:p.outputs,
  constraints:{requiresModel:p.requiresModel,requiresHost:p.requiresHost,requiresPeer:p.requiresPeer,externalWrites:false,available:true},
  publisherClaims:['Host-declared capability; execution availability must be checked at plan time.'],allowedTools:p.allowedTools});
}));
const descriptorById=new Map(capabilityDescriptors.map(x=>[x.id,x]));

export function admitParticipantIdentity(x){
 if(!closed(x,['runId','definitionId','instanceId','invocationId','origin','entityKind'])||![x.runId,x.definitionId,x.instanceId,x.invocationId].every(safeId)||!origins.has(x.origin)||!kinds.has(x.entityKind))fail('IDENTITY');
 return freeze({...x,key:[x.runId,x.entityKind,x.instanceId,x.invocationId].map(encodeURIComponent).join('/')});
}
export function createIdentityRegistry(){
 const keys=new Set(),instances=new Map();
 return Object.freeze({admit(raw){
  const x=admitParticipantIdentity(raw);
  if(keys.has(x.key))fail('IDENTITY_COLLISION');
  const instanceKey=x.runId+'\0'+x.entityKind+'\0'+x.instanceId;
  const prior=instances.get(instanceKey);
  if(prior&&prior.definitionId!==x.definitionId)fail('INSTANCE_REBOUND');
  instances.set(instanceKey,x);keys.add(x.key);return x;
 },snapshot(){return freeze({count:keys.size,instances:[...instances.values()]});}});
}

export function projectObjectiveRequirements(raw,{proposalSource='local'}={}){
 if(!['local','model'].includes(proposalSource))fail('OBJECTIVE_SOURCE');
 const analysis=analyzeObjective(raw);
 const proposed=analysis.hints.map(h=>freeze({capabilityId:h.id,reason:h.reason,evidence:h.matches.map(m=>({...m}))}));
 const unresolved=analysis.status==='unclassified'||analysis.status==='clarify_quantity'||analysis.status==='unsupported_conversion'?
  [analysis.status]:[];
 return freeze({objective:analysis.text,status:analysis.status,proposed,unresolved,admittedRequirements:[],
  authority:'NONE',proposalSource,qualification:proposalSource==='model'?'Untrusted model proposal only; no capability is admitted until explicit manual confirmation.':analysis.qualification});
}
export function confirmObjectiveRequirements(projection,chosen){
 if(!projection||!Array.isArray(projection.proposed)||typeof projection.objective!=='string')fail('OBJECTIVE_PROJECTION');
 const analysis=analyzeObjective(projection.objective);
 const record=confirmRequirements(analysis,chosen);
 return freeze({...record,evidence:projection.proposed.filter(p=>record.requirements.includes(p.capabilityId))});
}
export function deterministicFirstRoute(raw){
 const analysis=analyzeObjective(raw);
 if(analysis.status==='closed_conversion')return freeze({status:'eligible',workflow:'direct_compute',conversion:analysis.conversion.candidates[0],modelCalls:0,peerCalls:0,searchCalls:0,authority:'NONE'});
 if(['clarify_quantity','unsupported_conversion'].includes(analysis.status))return freeze({status:'refused',workflow:null,reason:analysis.status,modelCalls:0,peerCalls:0,searchCalls:0,authority:'NONE'});
 return freeze({status:'composition_required',workflow:null,reason:analysis.status,modelCalls:0,peerCalls:0,searchCalls:0,authority:'NONE'});
}

export function admitCapabilityRequirement(x){
 if(!closed(x,['capabilityId','inputType','outputType','unitFamily','requiredTools'])||!descriptorById.has(x.capabilityId)||!portTypes.has(x.inputType)||!portTypes.has(x.outputType)||(x.unitFamily!==null&&!safeId(x.unitFamily))||!unique(x.requiredTools,16)||x.requiredTools.some(t=>!safeId(t)))fail('CAPABILITY_REQUIREMENT');
 return freeze({...x,requiredTools:[...x.requiredTools]});
}
export function matchCapabilityRequirement(raw,{availableCapabilities=capabilityDescriptors.map(x=>x.id),availableTools=null,allowedExecutionKinds=[...executionKinds]}={}){
 const r=admitCapabilityRequirement(raw),d=descriptorById.get(r.capabilityId);
 if(!unique(availableCapabilities,64)||availableCapabilities.some(x=>!descriptorById.has(x))||!unique(allowedExecutionKinds,8)||allowedExecutionKinds.some(x=>!executionKinds.has(x)))fail('CAPABILITY_ENVIRONMENT');
 const tools=availableTools===null?new Set(d.allowedTools):unique(availableTools,64)&&availableTools.every(safeId)?new Set(availableTools):fail('CAPABILITY_ENVIRONMENT');
 const input=d.inputs.some(p=>(p.type===r.inputType||p.type==='any'||r.inputType==='any')&&(r.unitFamily===null||p.unitFamily===null||p.unitFamily===r.unitFamily));
 const output=d.outputs.some(p=>(p.type===r.outputType||p.type==='any'||r.outputType==='any')&&(r.unitFamily===null||p.unitFamily===null||p.unitFamily===r.unitFamily));
 const reasons=[];
 if(!availableCapabilities.includes(r.capabilityId)||!d.constraints.available)reasons.push('capability_unavailable');
 if(!allowedExecutionKinds.includes(d.executionKind))reasons.push('execution_kind_unavailable');
 if(!input)reasons.push('input_incompatible');
 if(!output)reasons.push('output_incompatible');
 if(r.requiredTools.some(t=>!d.allowedTools.includes(t)||!tools.has(t)))reasons.push('tool_unavailable');
 return freeze({matched:reasons.length===0,reasons,requirement:r,descriptor:d});
}

function workflowFeasible(w,b){
 if(['model','hybrid'].includes(w.kind)&&!b.allowModel)return false;
 if(['host','hybrid'].includes(w.kind)&&!b.allowHost)return false;
 if(w.capabilities.includes('peer_critique')&&!b.allowPeer)return false;
 return true;
}
export function generateCompositionAlternatives(requirements,{allowModel=true,allowHost=true,allowPeer=false}={}){
 if(!unique(requirements,capabilityCatalog.length)||requirements.some(x=>!descriptorById.has(x)))fail('COMPOSITION_REQUIREMENTS');
 const base=composeAlternatives(requirements,{allowModel,allowHost,allowPeer,maxAlternatives:16});
 const boundaries={allowModel,allowHost,allowPeer};
 const alternatives=base.alternatives.filter(a=>a.workflows.every(w=>workflowFeasible(w,boundaries))).map((a,index)=>{
  const deterministic=a.workflows.every(w=>w.kind==='deterministic');
  const topology=deterministic?'tool-only':a.externalPeer?'peer-augmented':a.workflows.length===1?'specialist':'multi-workflow';
  return freeze({...a,rank:index+1,topology,dispatchable:false});
 });
 return freeze({...base,alternatives,qualification:base.qualification+' Alternatives are drafts only and never dispatch.'});
}

export const DEFAULT_EXECUTION_LIMITS=freeze({maxDepth:3,maxAgents:12,maxModelCalls:8,maxToolCalls:8,maxContextBytes:16384,timeoutMs:60000});
function admitLimits(x){
 if(!closed(x,['maxDepth','maxAgents','maxModelCalls','maxToolCalls','maxContextBytes','timeoutMs']))fail('COMPOSITION_LIMITS');
 for(const [k,min,max] of [['maxDepth',1,8],['maxAgents',1,64],['maxModelCalls',0,64],['maxToolCalls',0,128],['maxContextBytes',1024,1048576],['timeoutMs',1000,600000]])if(!Number.isSafeInteger(x[k])||x[k]<min||x[k]>max)fail('COMPOSITION_LIMITS');
 return freeze({...x});
}
export function estimateComposition({definition=null,workflowIds=[],requirements=[],objective='',limits=DEFAULT_EXECUTION_LIMITS,assumptions={}}={}){
 const admittedLimits=admitLimits(limits);
 if(typeof objective!=='string'||objective.length>1000||!unique(workflowIds,16)||workflowIds.some(id=>!workflowRegistry.some(w=>w.id===id))||!unique(requirements,capabilityCatalog.length)||requirements.some(id=>!descriptorById.has(id))||!plain(assumptions))fail('COMPOSITION_ESTIMATE');
 let agentCount=0,maxDepth=0,delegationEdges=0;
 if(definition!==null){const d=admitDesign(definition),a=delegationAnalysis(d.definition);agentCount=a.definitionCount;maxDepth=a.maxDepth;delegationEdges=a.edgeCount;}
 const workflows=workflowIds.map(id=>workflowRegistry.find(w=>w.id===id));
 const covered=new Set(workflows.flatMap(w=>w.capabilities)),missingCapabilities=requirements.filter(id=>!covered.has(id));
 const modelRoutes=workflows.filter(w=>['model','hybrid'].includes(w.kind)).length;
 const toolCallLowerBound=workflows.filter(w=>['deterministic','host','hybrid'].includes(w.kind)).length;
 const modelCallLowerBound=agentCount&&modelRoutes?Math.max(modelRoutes,2*agentCount-1):modelRoutes;
 const contextBytes=encoder.encode(objective).length+(definition?encoder.encode(JSON.stringify(definition)).length:0);
 const perCallLatencyMs=Number.isSafeInteger(assumptions.perModelCallLatencyMs)&&assumptions.perModelCallLatencyMs>=0?assumptions.perModelCallLatencyMs:null;
 const perCallCostMicros=Number.isSafeInteger(assumptions.perModelCallCostMicros)&&assumptions.perModelCallCostMicros>=0?assumptions.perModelCallCostMicros:null;
 const estimatedLatencyMs=perCallLatencyMs===null?null:modelCallLowerBound*perCallLatencyMs;
 const estimatedCostMicros=perCallCostMicros===null?null:modelCallLowerBound*perCallCostMicros;
 const reasons=[];
 if(missingCapabilities.length)reasons.push('capability_gap');
 if(agentCount>admittedLimits.maxAgents)reasons.push('agent_limit');
 if(maxDepth>admittedLimits.maxDepth)reasons.push('depth_limit');
 if(modelCallLowerBound>admittedLimits.maxModelCalls)reasons.push('model_call_limit');
 if(toolCallLowerBound>admittedLimits.maxToolCalls)reasons.push('tool_call_limit');
 if(contextBytes>admittedLimits.maxContextBytes)reasons.push('context_limit');
 if(estimatedLatencyMs!==null&&estimatedLatencyMs>admittedLimits.timeoutMs)reasons.push('deadline_limit');
 return freeze({feasible:reasons.length===0,reasons,missingCapabilities,agentCount,maxDepth,delegationEdges,toolCallLowerBound,modelCallLowerBound,contextBytes,
  estimatedLatencyMs,estimatedCostMicros,units:{estimatedLatencyMs:'ms',estimatedCostMicros:'micros'},limits:admittedLimits,
  qualification:'Structural lower bounds only. Delegation edges are not counted as tool calls. Null cost/latency means unknown; no provider price, billing or completion is inferred.'});
}
export function selectComposition(candidates,{requireIndependentEvidence=false,independenceCheck=null}={}){
 if(!Array.isArray(candidates)||!candidates.length||candidates.length>32||requireIndependentEvidence&&typeof independenceCheck!=='function')fail('SELECTION_INPUT');
 const considered=candidates.map(c=>{
  if(!c||typeof c.id!=='string'||!Number.isFinite(c.structuralCost)||typeof c.feasible!=='boolean')fail('SELECTION_INPUT');
  const independence=requireIndependentEvidence?independenceCheck(c)===true:true;
  return freeze({...c,independenceEligible:independence,eligible:c.feasible&&independence});
 });
 const eligible=considered.filter(c=>c.eligible).sort((a,b)=>a.structuralCost-b.structuralCost||a.id.localeCompare(b.id));
 return freeze({selected:eligible[0]??null,considered,rejected:considered.filter(c=>!c.eligible).map(c=>({id:c.id,reason:!c.feasible?'infeasible':'independent_evidence_required'})),
  policy:requireIndependentEvidence?'smallest feasible composition with caller-verified independent-evidence condition':'smallest feasible composition',
  qualification:'The independence predicate is supplied by the evidence layer; this selector never infers real-world independence from URLs, peers or model count.'});
}

function admitAssignments(assignments,definitions,requirements){
 if(!dense(assignments)||assignments.length>64)return fail('COMPOSITION_ASSIGNMENTS');
 const seen=new Set();
 return assignments.map(a=>{
  if(!closed(a,['capabilityId','definitionId'])||!requirements.includes(a.capabilityId)||!definitions.has(a.definitionId)||seen.has(a.capabilityId))fail('COMPOSITION_ASSIGNMENTS');
  seen.add(a.capabilityId);return freeze({...a});
 });
}
export function createCompositionDraft({definition,requirements,assignments=[]}={}){
 const admitted=admitDesign(definition),req=unique(requirements,capabilityCatalog.length)&&requirements.every(x=>descriptorById.has(x))?[...requirements]:fail('COMPOSITION_REQUIREMENTS');
 const defs=new Set(admitted.definition.tools.map(x=>x.name)),rows=admitAssignments(assignments,defs,req);
 const assigned=new Set(rows.map(x=>x.capabilityId)),missing=req.filter(x=>!assigned.has(x));
 return freeze({schema:'sutra-composition-draft/v1',definition:admitted.definition,requirements:req,assignments:rows,missing,dispatchable:false});
}
export function editCompositionDraft(draft,{capabilityId,definitionId}={}){
 if(!draft||draft.schema!=='sutra-composition-draft/v1'||!descriptorById.has(capabilityId)||!safeId(definitionId))fail('COMPOSITION_EDIT');
 const rows=draft.assignments.filter(a=>a.capabilityId!==capabilityId);rows.push({capabilityId,definitionId});
 return createCompositionDraft({definition:draft.definition,requirements:draft.requirements,assignments:rows});
}
export async function sealCompositionPlan({draft,objective,version,routes,limits=DEFAULT_EXECUTION_LIMITS,disclosure}={}){
 if(!draft||draft.schema!=='sutra-composition-draft/v1'||draft.missing.length||typeof objective!=='string'||!objective.trim()||objective.length>1000||typeof version!=='string'||!PIN.test(version)||!unique(routes,16)||routes.some(r=>!safeId(r))||!unique(disclosure,32)||disclosure.some(x=>typeof x!=='string'||!x.trim()||x.length>240))fail('COMPOSITION_PLAN');
 const l=admitLimits(limits),analysis=delegationAnalysis(draft.definition);
 const preview=freeze({schema:COMPOSITION_PLAN_SCHEMA,objective,version,definition:draft.definition,requirements:draft.requirements,assignments:draft.assignments,routes:[...routes],limits:l,disclosure:[...disclosure],
  graph:{front:analysis.front,definitions:analysis.definitionCount,maxDepth:analysis.maxDepth,edges:analysis.edgeCount},authority:'NONE'});
 return freeze({preview,planPin:await sha(preview)});
}
export async function verifyCompositionPlan(sealed){
 if(!sealed||!closed(sealed,['preview','planPin'])||sealed.preview?.schema!==COMPOSITION_PLAN_SCHEMA||typeof sealed.planPin!=='string'||!PIN.test(sealed.planPin))return false;
 return await sha(sealed.preview)===sealed.planPin;
}
export async function compileCompositionHandoff(sealed){
 if(!await verifyCompositionPlan(sealed))fail('COMPOSITION_PLAN_PIN');
 const p=sealed.preview,admitted=admitDesign(p.definition),eligibility=executionEligibility(sealed);
 if(!eligibility.eligible)fail('COMPOSITION_EXECUTION_BOUNDS');
 if(Object.keys(DEFAULT_EXECUTION_LIMITS).some(k=>k!=='maxModelCalls'&&p.limits[k]!==DEFAULT_EXECUTION_LIMITS[k])||p.limits.maxModelCalls>DEFAULT_EXECUTION_LIMITS.maxModelCalls)fail('COMPOSITION_RUNTIME_PROFILE');
 const name='composition_'+sealed.planPin.slice(7,19);
 return freeze({
  schema:'sutra-composition-handoff/v1',compositionPlanPin:sealed.planPin,version:p.version,
  routes:[...p.routes],disclosure:[...p.disclosure],limits:p.limits,authority:'NONE',dispatchable:false,
  prepare:freeze({definition:admitted.definition,name,objective:p.objective,maxModelCalls:p.limits.maxModelCalls}),
  qualification:'Non-authoritative handoff only. Existing designed execution must independently resolve and validate its configured route, publication fence and explicit approval before any dispatch.'
 });
}
export function executionEligibility(sealed){
 if(!sealed?.preview||sealed.preview.schema!==COMPOSITION_PLAN_SCHEMA)return freeze({eligible:false,reasons:['invalid_plan']});
 const p=sealed.preview,a=delegationAnalysis(p.definition),descriptors=p.requirements.map(id=>descriptorById.get(id));
 const modelWorkflows=descriptors.some(d=>d?.constraints.requiresModel),modelLower=modelWorkflows?2*a.definitionCount-1:0;
 const toolLower=descriptors.filter(d=>d&&!d.constraints.requiresModel&&d.allowedTools.length).length,reasons=[];
 if(a.definitionCount>p.limits.maxAgents)reasons.push('agent_limit');
 if(a.maxDepth>p.limits.maxDepth)reasons.push('depth_limit');
 if(modelLower>p.limits.maxModelCalls)reasons.push('model_call_limit');
 if(toolLower>p.limits.maxToolCalls)reasons.push('tool_call_limit');
 return freeze({eligible:reasons.length===0,reasons,required:{agents:a.definitionCount,depth:a.maxDepth,modelCallLowerBound:modelLower,toolCallLowerBound:toolLower,delegationEdges:a.edgeCount},limits:p.limits});
}

export const compositionEvaluationCorpus=freeze([
 ['direct-01','direct','Convert 1000 mm to m',['exact_quantity'],{model:false,host:false,peer:false},'direct_compute'],
 ['direct-02','direct','Convert 2.5 kN to N',['exact_quantity'],{model:false,host:false,peer:false},'direct_compute'],
 ['direct-03','direct','1000 kPa to MPa',['exact_quantity'],{model:false,host:false,peer:false},'direct_compute'],
 ['direct-04','direct','Convert 0.25 kg to g',['exact_quantity'],{model:false,host:false,peer:false},'direct_compute'],
 ['one-01','one-agent','Propose a bounded plan',['candidate_plan'],{model:true,host:false,peer:false},'browser_plan'],
 ['one-02','one-agent','Challenge a candidate plan',['challenge'],{model:true,host:false,peer:false},'browser_plan'],
 ['one-03','one-agent','Interpret a reviewed source span',['source_interpretation'],{model:false,host:false,peer:false},'semantic_workspace'],
 ['one-04','one-agent','Replay a retained proof',['proof_replay'],{model:false,host:false,peer:false},'proof'],
 ['multi-01','multi-agent','Find sources then challenge a candidate',['public_sources','challenge'],{model:true,host:true,peer:false},null],
 ['multi-02','multi-agent','Plan and challenge',['candidate_plan','challenge'],{model:true,host:false,peer:false},'browser_plan'],
 ['multi-03','multi-agent','Interpret source and revise',['source_interpretation','revision'],{model:false,host:false,peer:false},null],
 ['multi-04','multi-agent','Plan with peer critique',['candidate_plan','peer_critique'],{model:true,host:false,peer:true},'peer_browser'],
 ['multi-05','multi-agent','Research and plan',['public_sources','candidate_plan'],{model:true,host:true,peer:false},'local_model_research'],
 ['multi-06','multi-agent','Research, plan and challenge',['public_sources','candidate_plan','challenge'],{model:true,host:true,peer:false},'local_model_research'],
 ['insufficient-01','insufficient','Need public sources',['public_sources'],{model:false,host:false,peer:false},null],
 ['insufficient-02','insufficient','Need peer critique',['peer_critique'],{model:true,host:true,peer:false},null],
 ['insufficient-03','insufficient','Need candidate plan',['candidate_plan'],{model:false,host:true,peer:false},null],
 ['insufficient-04','insufficient','Need challenge',['challenge'],{model:false,host:false,peer:false},null],
 ['insufficient-05','insufficient','Need sources and peer',['public_sources','peer_critique'],{model:true,host:false,peer:true},null],
 ['denial-01','denial','No model route',['candidate_plan'],{model:false,host:false,peer:false},null],
 ['denial-02','denial','No host route',['public_sources'],{model:true,host:false,peer:false},null],
 ['denial-03','denial','No peer route',['peer_critique'],{model:true,host:true,peer:false},null],
 ['denial-04','denial','Local proof still available',['proof_replay'],{model:false,host:false,peer:false},'proof'],
 ['denial-05','denial','Local revision still available',['revision'],{model:false,host:false,peer:false},'local_revision']
].map(([id,family,objective,requirements,b,expected])=>({id,family,objective,requirements,boundaries:{allowModel:b.model,allowHost:b.host,allowPeer:b.peer},expectedWorkflow:expected,
 reviewerVotes:family==='multi-agent'?[2,2,3]:[1,1,1]})));
export function evaluateCompositionCorpus(cases=compositionEvaluationCorpus){
 if(!dense(cases)||cases.length<24||cases.length>128)fail('EVALUATION_CORPUS');
 const families=new Set(),rows=[];let covered=0,unnecessaryWork=0,reviewerDisagreements=0;
 for(const c of cases){
  if(!plain(c)||!safeId(c.id)||typeof c.family!=='string'||typeof c.objective!=='string'||!Array.isArray(c.requirements)||!plain(c.boundaries)||!Array.isArray(c.reviewerVotes))fail('EVALUATION_CASE');
  families.add(c.family);
  const result=generateCompositionAlternatives(c.requirements,c.boundaries),first=result.alternatives[0]??null;
  const selected=first?.workflows?.[0]?.id??null;
  const expected=c.expectedWorkflow??null,pass=expected===null?!first||result.missing.length>0:first?.workflows?.some(w=>w.id===expected)===true;
  if(pass)covered++;
  if(first&&first.workflows.length>1)unnecessaryWork+=Math.max(0,first.workflows.length-1);
  if(new Set(c.reviewerVotes).size>1)reviewerDisagreements++;
  rows.push(freeze({id:c.id,family:c.family,pass,selected,expected,alternatives:result.alternatives.length,missing:result.missing}));
 }
 return freeze({cases:rows.length,families:[...families].sort(),covered,coverage:covered/rows.length,unnecessaryWork,reviewerDisagreements,rows,
  qualification:'Deterministic held-out fixture corpus. Reviewer-vote fields are fixture annotations, not a human study or empirical quality benchmark.'});
}
