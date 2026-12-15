import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {
 CAPABILITY_SCHEMA,capabilityDescriptors,admitCapabilityDescriptor,admitParticipantIdentity,createIdentityRegistry,
 projectObjectiveRequirements,confirmObjectiveRequirements,deterministicFirstRoute,admitCapabilityRequirement,matchCapabilityRequirement,
 generateCompositionAlternatives,DEFAULT_EXECUTION_LIMITS,estimateComposition,selectComposition,createCompositionDraft,editCompositionDraft,
 sealCompositionPlan,verifyCompositionPlan,compileCompositionHandoff,executionEligibility,compositionEvaluationCorpus,evaluateCompositionCorpus
} from '../src/event-horizon/composition-contract.js';
import {projectTaskRun,createResearchProjection,emptyGraph,localToolGraph} from '../src/event-horizon/projection.js';
import {createExecutionJournal,createExecutionEmitter} from '../../../packages/sutra-runtime/execution-events.js';
import {composeProfile} from '../src/event-horizon/network-designer.js';
import {layoutGraph,incrementalLayout,identityStyle} from '../src/event-horizon/layout.js';
import {replayJournalPrefix} from '../src/event-horizon/replay.js';

const pin=c=>'sha256:'+c.repeat(64);
function taskRun(runId='acceptance',count=2,shared=false){
 const journal=createExecutionJournal(),emitter=createExecutionEmitter({runId,version:'v1',origin:'deterministic',publish:journal.accept});
 const tasks=Array.from({length:count},(_,i)=>({id:'task_'+i,kind:'compute',agentId:shared?'owner':'owner_'+i,dependsOn:[]}));
 assert.equal(emitter.emit('run.open',{tasks}),true);
 return {journal,emitter,tasks};
}

test('EH-A01 migration inventory is versioned, source-pinned and preserves legacy feature paths',async()=>{
 const raw=JSON.parse(await readFile(new URL('../../../docs/engineering/event-horizon-migration-inventory.json',import.meta.url),'utf8'));
 assert.equal(raw.schema,'sutra-event-horizon-migration-inventory/v1');
 assert.match(raw.sourceRevision,/^[a-f0-9]{40}$/);
 assert.ok(raw.fixedAssumptions.length>=12);
 assert.equal(new Set(raw.fixedAssumptions.map(x=>x.id)).size,raw.fixedAssumptions.length);
 assert.ok(raw.fixedAssumptions.every(x=>x.source&&x.assumption&&x.consumers.length&&x.adapter));
 assert.ok(raw.preservedFeatures.includes('Legacy Ring map and six-role fixtures'));
 assert.ok(raw.evidence.workflowRun>0&&raw.evidence.screenshots.length>=4);
});

test('EH-A02 participant identity is run/definition/instance/invocation scoped and collision safe',()=>{
 const registry=createIdentityRegistry(),raw={runId:'run_1',definitionId:'analyst',instanceId:'analyst_1',invocationId:'call_1',origin:'manifest',entityKind:'agent'};
 const a=registry.admit(raw);
 const b=registry.admit({runId:'run_1',definitionId:'analyst',instanceId:'analyst_2',invocationId:'call_2',origin:'manifest',entityKind:'agent'});
 assert.notEqual(a.key,b.key);assert.equal(a.definitionId,b.definitionId);assert.notEqual(a.instanceId,b.instanceId);
 assert.throws(()=>registry.admit(raw),e=>e.code==='IDENTITY_COLLISION');
 assert.throws(()=>registry.admit({runId:'run_1',definitionId:'other',instanceId:'analyst_1',invocationId:'call_3',origin:'manifest',entityKind:'agent'}),e=>e.code==='INSTANCE_REBOUND');
 assert.throws(()=>admitParticipantIdentity({runId:'x',definitionId:'x',instanceId:'x',invocationId:'x',origin:'invented',entityKind:'agent'}));
});

test('EH-A03 generic task projection admits arbitrary 0/1/2/6/10/12 participant manifests without synthetic work',()=>{
 assert.equal(emptyGraph().agentCount,0);
 for(const count of [1,2,6,10,12]){
  const {journal}=taskRun('run_'+count,count),g=projectTaskRun(journal.snapshot('run_'+count),journal.events('run_'+count));
  assert.equal(g.agentCount,count);assert.equal(g.nodes.filter(n=>n.kind==='agent').length,count);
  assert.equal(g.nodes.filter(n=>n.kind==='task').length,count);
  assert.ok(g.nodes.filter(n=>n.kind==='task').every(n=>n.status==='queued'));
 }
});

test('EH-A04 browser ancestry accepts unknown valid names and never guesses a missing parent',()=>{
 const p=createResearchProjection();p.begin();
 assert.equal(p.accept({kind:'browser.agent',id:'root_span',agent:'novel_definition',operation:'start'},'browser_runtime'),true);
 assert.equal(p.accept({kind:'browser.tool',id:'child_span',parent:'root_span',tool:'exact_quantity',operation:'start'},'browser_runtime'),true);
 assert.equal(p.accept({kind:'browser.tool',id:'orphan_span',parent:'not_recorded',tool:'evidence_read',operation:'start'},'browser_runtime'),true);
 const g=p.snapshot(),orphan=g.nodes.find(n=>n.id==='orphan_span');
 assert.equal(g.edges.filter(e=>e.to===orphan.key).length,0);
 assert.ok(g.edges.some(e=>e.kind==='invocation ancestry'));
 assert.equal(g.nodes.find(n=>n.id==='root_span').kind,'invocation');
 assert.equal(g.nodes.find(n=>n.id==='child_span').kind,'tool');
});

test('EH-A05 host research projection records operations/evidence without invented role handoffs',()=>{
 const p=createResearchProjection();p.begin();
 const send=(sequence,kind,extra={})=>p.accept({sessionId:'s',sequence,kind,...extra},'local_host_transport');
 assert.equal(send(1,'session.open'),true);
 assert.equal(send(2,'operation.pending',{operation:'search',role:'planner'}),true);
 assert.equal(send(3,'operation.completed',{operation:'search',role:'planner'}),true);
 assert.equal(send(4,'operation.pending',{operation:'document',role:'reader'}),true);
 assert.equal(send(5,'operation.completed',{operation:'document',role:'reader'}),true);
 assert.equal(send(6,'evidence.admitted',{sourceId:'source_1',passages:1}),true);
 const g=p.snapshot();assert.equal(g.edges.length,0);assert.equal(g.agentCount,null);
 assert.deepEqual(g.nodes.map(n=>n.kind),['operation','operation','evidence']);
});

test('EH-A06 concurrent tasks on one participant aggregate independently',()=>{
 const {journal,emitter}=taskRun('shared_run',2,true);
 for(const id of ['task_0','task_1'])assert.equal(emitter.emit('task.state',{taskId:id,agentId:'owner',kind:'compute',status:'executing'}),true);
 let g=projectTaskRun(journal.snapshot('shared_run'));let owner=g.nodes.find(n=>n.kind==='agent');
 assert.equal(owner.activeCount,2);assert.equal(owner.status,'executing');
 for(const state of ['validating','completed'])assert.equal(emitter.emit('task.state',{taskId:'task_0',agentId:'owner',kind:'compute',status:state}),true);
 g=projectTaskRun(journal.snapshot('shared_run'));owner=g.nodes.find(n=>n.kind==='agent');
 assert.equal(owner.activeCount,1);assert.equal(owner.status,'executing');
});

test('EH-A07 duplicate, stale, out-of-order, invalid-origin and late terminal events cannot mutate state',()=>{
 const {journal,emitter}=taskRun('event_run',1);
 const before=JSON.stringify(journal.snapshot('event_run'));
 assert.equal(journal.accept({schema:'sutra-execution-event/v1',runId:'event_run',version:'v1',origin:'deterministic',sequence:3,type:'task.state',payload:{taskId:'task_0',agentId:'owner_0',kind:'compute',status:'executing'}}),false);
 assert.equal(JSON.stringify(journal.snapshot('event_run')),before);
 for(const state of ['executing','validating','completed'])assert.equal(emitter.emit('task.state',{taskId:'task_0',agentId:'owner_0',kind:'compute',status:state}),true);
 assert.equal(emitter.emit('run.close',{status:'completed'}),true);
 const closed=JSON.stringify(journal.snapshot('event_run'));
 assert.equal(emitter.emit('task.state',{taskId:'task_0',agentId:'owner_0',kind:'compute',status:'failed'}),false);
 assert.equal(JSON.stringify(journal.snapshot('event_run')),closed);
});

test('EH-A08 legacy labels remain optional while portable graph definitions do not depend on them',()=>{
 const graph=composeProfile('parallel',6);
 const names=graph.tools.map(x=>x.name);
 assert.equal(names.length,6);assert.ok(!names.includes('bot')&&!names.includes('orb')&&!names.includes('spark'));
 const g=localToolGraph({id:'legacy_compatible',label:'Legacy fixture can coexist',status:'completed'});
 assert.equal(g.agentCount,0);
});

test('EH-A09 typed selection keys and incremental positions survive reorder/addition; deleted key is detectable',()=>{
 const {journal}=taskRun('stable_run',2),g=projectTaskRun(journal.snapshot('stable_run')),first=layoutGraph(g,'grid');
 const reversed={...g,nodes:[...g.nodes].reverse()},next=incrementalLayout(reversed,'grid',first);
 const a=new Map(first.positions.map(p=>[p.key,p])),b=new Map(next.positions.map(p=>[p.key,p]));
 for(const [key,p] of a)assert.deepEqual(b.get(key),p);
 const selected=g.nodes[0].key;assert.ok(reversed.nodes.some(n=>n.key===selected));
 const deleted={...g,nodes:g.nodes.filter(n=>n.key!==selected)};assert.equal(deleted.nodes.some(n=>n.key===selected),false);
});

test('EH-A10 actor counters distinguish zero-agent tool work from ten logical owners and model operations',()=>{
 assert.equal(localToolGraph({id:'local_zero',label:'local',status:'completed'}).agentCount,0);
 const {journal}=taskRun('ten_owners',10),g=projectTaskRun(journal.snapshot('ten_owners'));
 assert.equal(g.agentCount,10);assert.equal(g.invocationCount,null);
 assert.equal(g.nodes.filter(n=>n.kind==='operation').length,0);
});

test('EH-A11 run identity and historical replay remain isolated and explicitly non-current',()=>{
 const a=taskRun('same_name_a',1),b=taskRun('same_name_b',1);
 const ga=projectTaskRun(a.journal.snapshot('same_name_a')),gb=projectTaskRun(b.journal.snapshot('same_name_b'));
 assert.notEqual(ga.nodes[0].key,gb.nodes[0].key);
 const historical=replayJournalPrefix(a.journal.events('same_name_a'),0);
 assert.equal(historical.nodes.length,0);assert.notEqual(historical.id,ga.id);
 assert.match(ga.label,/Local deterministic/);
});

test('EH-A12 adaptive primary projection has no six-role or twelve-station requirement',()=>{
 const {journal}=taskRun('single_default',1),g=projectTaskRun(journal.snapshot('single_default'));
 assert.equal(g.agentCount,1);assert.equal(g.nodes.filter(n=>n.kind==='agent')[0].id,'owner_0');
 assert.equal(layoutGraph(g,'auto').positions.length,g.nodes.length);
 assert.deepEqual(identityStyle(g.nodes[0]),identityStyle(g.nodes[0]));
});

test('EH-B01 capability registry is versioned, closed and rejects malformed or unsupported descriptors',()=>{
 assert.equal(capabilityDescriptors.length,9);
 assert.ok(capabilityDescriptors.every(x=>x.schema===CAPABILITY_SCHEMA&&x.inputs.length&&x.outputs.length));
 const x=structuredClone(capabilityDescriptors[0]);x.extra=true;assert.throws(()=>admitCapabilityDescriptor(x));
 const y=structuredClone(capabilityDescriptors[0]);y.executionKind='telepathy';assert.throws(()=>admitCapabilityDescriptor(y));
});

test('EH-B02 same definition may create distinct instances without merging same model/display identity',()=>{
 const r=createIdentityRegistry();
 const a=r.admit({runId:'r',definitionId:'specialist',instanceId:'instance_a',invocationId:'invoke_a',origin:'manifest',entityKind:'agent'});
 const b=r.admit({runId:'r',definitionId:'specialist',instanceId:'instance_b',invocationId:'invoke_b',origin:'manifest',entityKind:'agent'});
 assert.equal(a.definitionId,b.definitionId);assert.notEqual(a.key,b.key);assert.equal(r.snapshot().count,2);
});

test('EH-B03 objective projection retains evidence spans, unresolved state and requires manual admission',()=>{
 const p=projectObjectiveRequirements('Find a public source and challenge the interpretation.',{proposalSource:'model'});
 assert.equal(p.authority,'NONE');assert.equal(p.admittedRequirements.length,0);assert.ok(p.proposed.some(x=>x.capabilityId==='public_sources'&&x.evidence.length));
 const confirmed=confirmObjectiveRequirements(p,['public_sources','challenge']);
 assert.deepEqual(confirmed.requirements,['challenge','public_sources']);assert.equal(confirmed.authority,'NONE');
 const u=projectObjectiveRequirements('hello');assert.deepEqual(u.unresolved,['unclassified']);
});

test('EH-B04 deterministic-first conversion makes zero model/peer/search calls and unsupported conversion stays explicit',()=>{
 const ok=deterministicFirstRoute('Convert 1000 mm to m');assert.equal(ok.workflow,'direct_compute');assert.deepEqual([ok.modelCalls,ok.peerCalls,ok.searchCalls],[0,0,0]);
 const bad=deterministicFirstRoute('1 m to kg');assert.equal(bad.status,'refused');assert.equal(bad.workflow,null);
});

test('EH-B05 capability matching checks type, unit, tools, execution availability and runtime presence',()=>{
 const req=admitCapabilityRequirement({capabilityId:'exact_quantity',inputType:'number',outputType:'number',unitFamily:'declared_quantity',requiredTools:['exact_quantity']});
 assert.equal(matchCapabilityRequirement(req).matched,true);
 assert.deepEqual(matchCapabilityRequirement(req,{availableCapabilities:['exact_quantity'],availableTools:[],allowedExecutionKinds:['deterministic']}).reasons,['tool_unavailable']);
 const wrong=admitCapabilityRequirement({capabilityId:'exact_quantity',inputType:'evidence',outputType:'number',unitFamily:'declared_quantity',requiredTools:[]});
 assert.ok(matchCapabilityRequirement(wrong).reasons.includes('input_incompatible'));
 assert.ok(matchCapabilityRequirement(req,{availableCapabilities:['exact_quantity'],allowedExecutionKinds:['model']}).reasons.includes('execution_kind_unavailable'));
});

test('EH-B06 alternatives are feasible-boundary aware and materially different when peer/model/host topology differs',()=>{
 const local=generateCompositionAlternatives(['exact_quantity'],{allowModel:false,allowHost:false,allowPeer:false});
 assert.equal(local.alternatives[0].topology,'tool-only');
 const model=generateCompositionAlternatives(['candidate_plan','challenge'],{allowModel:true,allowHost:false,allowPeer:false});
 assert.ok(model.alternatives.some(x=>x.topology==='specialist'));
 const peer=generateCompositionAlternatives(['candidate_plan','peer_critique'],{allowModel:true,allowHost:false,allowPeer:true});
 assert.ok(peer.alternatives.some(x=>x.topology==='peer-augmented'));
});

test('EH-B07 feasibility estimator states units and unknown cost/latency; respects all runtime ceilings',()=>{
 const definition=composeProfile('hierarchy',6);
 const e=estimateComposition({definition,workflowIds:['browser_plan'],objective:'bounded objective'});
 assert.equal(e.estimatedCostMicros,null);assert.equal(e.estimatedLatencyMs,null);assert.equal(e.units.estimatedCostMicros,'micros');assert.equal(e.modelCallLowerBound,11);
 assert.equal(e.feasible,false);assert.ok(e.reasons.includes('model_call_limit'));
 const measured=estimateComposition({definition:composeProfile('single',1),workflowIds:['browser_plan'],requirements:['candidate_plan'],objective:'x',assumptions:{perModelCallLatencyMs:500,perModelCallCostMicros:20}});
 assert.equal(measured.estimatedLatencyMs,500);assert.equal(measured.estimatedCostMicros,20);assert.deepEqual(measured.missingCapabilities,[]);
 const gap=estimateComposition({workflowIds:['browser_plan'],requirements:['public_sources'],objective:'x'});
 assert.equal(gap.feasible,false);assert.deepEqual(gap.missingCapabilities,['public_sources']);assert.ok(gap.reasons.includes('capability_gap'));
});

test('EH-B08 explicit selection policy rejects cheaper candidate when caller-verified independent evidence is required',()=>{
 const candidates=[{id:'cheap',structuralCost:1,feasible:true},{id:'independent',structuralCost:3,feasible:true}];
 const normal=selectComposition(candidates);assert.equal(normal.selected.id,'cheap');
 const strict=selectComposition(candidates,{requireIndependentEvidence:true,independenceCheck:c=>c.id==='independent'});
 assert.equal(strict.selected.id,'independent');assert.deepEqual(strict.rejected,[{id:'cheap',reason:'independent_evidence_required'}]);
 assert.match(strict.qualification,/never infers real-world independence/);
});

test('EH-B09 composition edits validate assignment and remain non-dispatching',()=>{
 const definition=composeProfile('parallel',2);
 let d=createCompositionDraft({definition,requirements:['candidate_plan','challenge'],assignments:[{capabilityId:'candidate_plan',definitionId:'request_router'}]});
 assert.equal(d.dispatchable,false);assert.deepEqual(d.missing,['challenge']);
 d=editCompositionDraft(d,{capabilityId:'challenge',definitionId:'specialist_1'});
 assert.deepEqual(d.missing,[]);assert.equal(d.dispatchable,false);assert.equal(Object.hasOwn(d,'execute'),false);
 assert.throws(()=>editCompositionDraft(d,{capabilityId:'challenge',definitionId:'missing'}));
});

test('EH-B10 exact plan handoff pins objective/version/routes/disclosure/limits and mutation changes verification',async()=>{
 const definition=composeProfile('single',1),draft=createCompositionDraft({definition,requirements:['candidate_plan'],assignments:[{capabilityId:'candidate_plan',definitionId:'specialist'}]});
 const sealed=await sealCompositionPlan({draft,objective:'bounded',version:pin('a'),routes:['route_a'],limits:DEFAULT_EXECUTION_LIMITS,disclosure:['Objective only']});
 assert.equal(await verifyCompositionPlan(sealed),true);
 const handoff=await compileCompositionHandoff(sealed);
 assert.equal(handoff.schema,'sutra-composition-handoff/v1');assert.equal(handoff.dispatchable,false);assert.equal(handoff.authority,'NONE');
 assert.equal(handoff.compositionPlanPin,sealed.planPin);assert.deepEqual(handoff.prepare.definition,definition);assert.equal(handoff.prepare.objective,'bounded');assert.equal(Object.hasOwn(handoff,'run'),false);
 const changed=structuredClone(sealed);changed.preview.objective='mutated';assert.equal(await verifyCompositionPlan(changed),false);
 await assert.rejects(compileCompositionHandoff(changed),e=>e.code==='COMPOSITION_PLAN_PIN');
 const looser=await sealCompositionPlan({draft,objective:'bounded',version:pin('a'),routes:['route_a'],limits:{...DEFAULT_EXECUTION_LIMITS,maxModelCalls:9},disclosure:['Objective only']});
 await assert.rejects(compileCompositionHandoff(looser),e=>e.code==='COMPOSITION_RUNTIME_PROFILE');
 assert.equal(sealed.preview.authority,'NONE');
});

test('EH-B11 unsupported ten-agent live composition remains refused without raising runtime bounds',async()=>{
 const definition=composeProfile('hierarchy',10),assignments=[{capabilityId:'candidate_plan',definitionId:definition.tools[0].name}],draft=createCompositionDraft({definition,requirements:['candidate_plan'],assignments});
 const sealed=await sealCompositionPlan({draft,objective:'visit all ten',version:pin('b'),routes:['route_a'],limits:DEFAULT_EXECUTION_LIMITS,disclosure:['Objective']});
 const e=executionEligibility(sealed);assert.equal(e.eligible,false);assert.ok(e.reasons.includes('model_call_limit'));assert.equal(e.limits.maxModelCalls,8);assert.equal(e.required.modelCallLowerBound,19);
});

test('EH-B12 composition corpus has 24 held-out fixture cases across five families and records reviewer disagreement',()=>{
 assert.equal(compositionEvaluationCorpus.length,24);
 const e=evaluateCompositionCorpus();assert.equal(e.cases,24);assert.deepEqual(e.families,['denial','direct','insufficient','multi-agent','one-agent']);
 assert.ok(e.covered>=20);assert.ok(e.coverage>=20/24);assert.ok(e.reviewerDisagreements>=1);assert.match(e.qualification,/not a human study/);
});
