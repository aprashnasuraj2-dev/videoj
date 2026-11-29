import test from 'node:test';
import assert from 'node:assert/strict';
import {createProviderWorkspace} from '../../sutra-inference/provider-workspace.js';
import {runComposedSpecialistCouncil} from '../specialist-council.js';

const SECRET='SYNTHETIC_SPECIALIST_SECRET_12345',shareScope='reviewed-specialist-artifacts',model='local/reviewer';
const roster=()=>[
 {id:'lead',role:'Frame the reviewed objective',specialties:['frame','method']},
 {id:'domain',role:'Review evidence and causal assumptions',specialties:['evidence','causal']},
 {id:'critic',role:'Challenge candidate findings',specialties:['challenge']},
 {id:'synth',role:'Reconcile reviewed artifacts',specialties:['synthesize']}
];
function setup(mutator){
 let seed=1;const seen=[];const limits={maxCalls:8,maxInputBytes:200000,maxOutputTokens:4096,maxConcurrent:4};
 const workspace=createProviderWorkspace({catalog:[{id:'local-host',label:'Local host',models:[model]}],globalLimits:limits,defaultProfileLimits:limits,randomBytes:n=>new Uint8Array(n).fill(seed++),clock:()=>0,transports:[{providerId:'local-host',send:async input=>{
  seen.push(input);const op=input.operation;let artifact;
  if(op.kind==='specialist-analysis-v1')artifact={version:1,taskId:op.taskId,agentId:op.agentId,kind:'analysis',summary:'Analysis from '+op.agentId,claimRefs:['source:1'],challengeRefs:[],decisionAuthority:'NONE'};
  else if(op.kind==='specialist-challenge-v1')artifact={version:1,taskId:'challenge',agentId:op.agentId,kind:'challenge',summary:'Challenge checked every analysis artifact.',claimRefs:['source:1'],challengeRefs:op.priorArtifacts.map(x=>x.taskId).sort(),decisionAuthority:'NONE'};
  else artifact={version:1,taskId:'synthesis',agentId:op.agentId,kind:'synthesis',summary:'Synthesis retains unresolved review status.',claimRefs:['source:1'],challengeRefs:['challenge'],decisionAuthority:'NONE'};
  artifact=mutator?.(artifact,op)??artifact;
  return {actualInputBytes:1,actualOutputTokens:1,value:{text:JSON.stringify(artifact)}};
 }}]});
 const p=workspace.addProfile({providerId:'local-host',label:'Approved local review',credential:SECRET});
 const routes=roster().map(r=>({id:r.id,role:r.role,handle:p.handle,model,shareScope}));
 return {workspace,routes,seen};
}
const invoke=s=>runComposedSpecialistCouncil({objective:'Assess whether the measured effect supports the reviewed causal claim.',requirements:['evidence','causal'],roster:roster(),routes:s.routes,workspace:s.workspace,evidenceRefs:['source:1']});

test('dynamic specialist team executes analysis then challenge then synthesis through the existing council scheduler',async()=>{
 const s=setup(),r=await invoke(s);
 assert.equal(r.schema,'sutra-composed-specialist-council/v1');assert.equal(r.decisionAuthority,'NONE');
 assert.equal(r.analysis.length,4);assert.equal(r.challenge.kind,'challenge');assert.equal(r.synthesis.kind,'synthesis');
 assert.deepEqual(r.challenge.challengeRefs,r.analysis.map(x=>x.taskId).sort());assert.deepEqual(r.synthesis.challengeRefs,['challenge']);
 assert.deepEqual(s.seen.map(x=>x.operation.kind),['specialist-analysis-v1','specialist-analysis-v1','specialist-analysis-v1','specialist-analysis-v1','specialist-challenge-v1','specialist-synthesis-v1']);
 assert.ok(s.seen.slice(0,4).every(x=>x.operation.priorArtifacts.length===0));assert.equal(s.seen[4].operation.priorArtifacts.length,4);assert.equal(s.seen[5].operation.priorArtifacts.length,5);
 assert.equal(JSON.stringify(r).includes(SECRET),false);assert.equal(JSON.stringify(s.seen.map(x=>x.operation)).includes(SECRET),false);
 assert.equal(JSON.stringify(r.plan).includes(model),false);assert.equal(JSON.stringify(r.plan).includes('handle'),false);
 assert.equal(s.workspace.budgetSnapshot().global.used.calls,6);
});

test('model cannot grant itself authority, forge challenge ancestry or expand evidence references',async()=>{
 for(const mutate of [
  a=>a.kind==='challenge'?{...a,decisionAuthority:'MODEL'}:a,
  a=>a.kind==='challenge'?{...a,challengeRefs:['analysis_fake']}:a,
  a=>a.kind==='analysis'?{...a,claimRefs:['source:unapproved']}:a
 ]){
  const s=setup(mutate);await assert.rejects(invoke(s),e=>e.code==='SPECIALIST_INCOMPLETE');
  assert.equal(JSON.stringify(s.seen.map(x=>x.operation)).includes(SECRET),false);
 }
});

test('composition cannot substitute a route whose approved role differs from the reviewed roster',async()=>{
 const s=setup();s.routes[1]={...s.routes[1],role:'Different role'};
 await assert.rejects(invoke(s),e=>e.code==='ROUTE_MISSING');assert.equal(s.seen.length,0);
});

test('challenge and synthesis receive structured public artifacts, never provider identity or opaque handles',async()=>{
 const s=setup(),r=await invoke(s);
 for(const call of s.seen.slice(4)){
  const serialized=JSON.stringify(call.operation.priorArtifacts);
  assert.equal(serialized.includes('profileId'),false);assert.equal(serialized.includes('providerId'),false);assert.equal(serialized.includes('model'),false);assert.equal(serialized.includes('handle'),false);assert.equal(serialized.includes(SECRET),false);
  assert.ok(call.operation.priorArtifacts.every(a=>a.decisionAuthority==='NONE'));
 }
 assert.equal(r.qualification.includes('grant no'),true);
});
