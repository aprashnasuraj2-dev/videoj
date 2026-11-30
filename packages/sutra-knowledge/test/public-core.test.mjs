import test from 'node:test';
import assert from 'node:assert/strict';
import {coreContract,executeCore} from '../public-core.js';
import {createVerifier,replayReport} from '../index.js';
import {evaluateFrontier} from '../frontier.js';
import {frontierCase} from '../examples/frontier.mjs';
import {publicResearchVersion} from '../examples/public-research-journeys.mjs';
import {replayPortableKnowledge,challengePortableKnowledge,previewPortableRevision,forkPortableKnowledge,PORTABLE_INVESTIGATION_PROFILE} from '../portable-knowledge-operation.js';
import {triageReviewedInterpretations} from '../semantic-triage.js';
const request=(operation,input)=>JSON.stringify({profile:coreContract.profile,operation,input});
// Test only the documented JSON Schema subset, not a second runtime validator.
function matches(schema,value){
 if(schema.oneOf)return schema.oneOf.filter(s=>matches(s,value)).length===1;
 if(Object.hasOwn(schema,'const'))return schema.const===value;
 if(schema.enum)return schema.enum.includes(value);
 const types=Array.isArray(schema.type)?schema.type:[schema.type];
 return types.some(type=>{
  if(type==='null')return value===null;
  if(type==='boolean')return typeof value==='boolean';
  if(type==='integer')return Number.isInteger(value)&&value>=(schema.minimum??-Infinity)&&value<=(schema.maximum??Infinity);
  if(type==='string')return typeof value==='string'&&value.length>=(schema.minLength??0)&&(!schema.pattern||new RegExp(schema.pattern).test(value));
  if(type==='array')return Array.isArray(value)&&value.length>=(schema.minItems??0)&&value.length<=(schema.maxItems??Infinity)&&(!schema.items||value.every(v=>matches(schema.items,v)));
  if(type==='object'){
   if(!value||typeof value!=='object'||Array.isArray(value))return false;
   return (schema.required??[]).every(k=>Object.hasOwn(value,k))&&Object.keys(value).every(k=>Object.hasOwn(schema.properties??{},k)?matches(schema.properties[k],value[k]):schema.additionalProperties!==false);
  }
  return false;
 });
}
const call=async(operation,input)=>{
 const r=await executeCore(request(operation,input));
 assert.equal(r.status,'completed',JSON.stringify(r));assert.equal(r.authority,'NONE');assert.equal(r.operation,operation);assert.ok(matches(coreContract.operations[operation].outputSchema,r.result),'Output schema mismatch: '+operation);assert.ok(matches(coreContract.response.schema,r),'Response envelope mismatch: '+operation);return r.result;
};
const graphText=JSON.stringify({schemaVersion:1,nodes:[
 {id:'a',kind:'input',value:'2',dimension:[0,0,0],basis:'declared synthetic value'},
 {id:'b',kind:'input',value:'3',dimension:[0,0,0],basis:'declared synthetic value'},
 {id:'c',kind:'derive',op:'add',args:['a','b']}
]});
const artifact=(v,change)=>({profile:PORTABLE_INVESTIGATION_PROFILE,domain:'finance',title:'Public finance fixture',versionText:v.versionText,versionDigest:v.digest,qualification:'Fixture, not source truth.',...(change?{change}:{})});

test('closed immutable contract advertises six families and eighteen canonical local operations',()=>{
 assert.equal(Object.keys(coreContract.operations).length,18);
 assert.equal(new Set(Object.values(coreContract.operations).map(o=>o.family)).size,6);
 assert.ok(Object.isFrozen(coreContract.operations.evaluate_graph.input.properties.graphText));
 assert.ok(Object.values(coreContract.operations).every(o=>o.authority==='NONE'&&o.execution==='deterministic-local'));
});
test('exact computation and replay equal existing kernel results, including false replay',async()=>{
 const expected=await createVerifier().evaluate(graphText),actual=await call('evaluate_graph',{graphText});
 assert.deepEqual(actual,expected);
 assert.equal(actual.report.receipts.find(r=>r.id==='c').outcome.value,'5/1');
 assert.equal(await call('replay_graph',{graphText,reportText:actual.reportText}),await replayReport(graphText,actual.reportText));
 const altered=JSON.parse(actual.reportText);altered.graphDigest='sha256:'+'0'.repeat(64);
 const result=await executeCore(request('replay_graph',{graphText,reportText:JSON.stringify(altered)}));
 assert.equal(result.status,'completed');assert.equal(result.result,false);assert.ok(matches(coreContract.response.schema,result));
});
test('observation planning is exact canonical frontier parity and not evidence acquisition',async()=>{
 const frontierText=frontierCase();
 assert.deepEqual(await call('plan_observations',{frontierText}),await evaluateFrontier(frontierText));
});
test('portable challenge, triage, revision, fork and replay use canonical reviewed engines',async()=>{
 const v=await publicResearchVersion('finance',false),a=artifact(v),before=JSON.stringify(a);
 const wire=JSON.parse(v.versionText);
 assert.deepEqual(await call('triage_reviewed',{contractText:wire.contractText,contractPin:wire.contractPin,batchText:wire.batchText}),await triageReviewedInterpretations(wire.contractText,wire.contractPin,wire.batchText));
 assert.deepEqual(await call('challenge_claim',{artifact:a,maxScenarios:8}),await challengePortableKnowledge(a,{maxScenarios:8}));
 assert.deepEqual(await call('replay_investigation',{artifact:a}),await replayPortableKnowledge(a));
 const child=artifact(await publicResearchVersion('finance',true,v.digest),'Use revised declared input.');
 assert.deepEqual(await call('preview_revision',{parent:a,child}),await previewPortableRevision(a,child));
 const fork=await call('fork_investigation',{artifact:a});
 assert.deepEqual(fork,await forkPortableKnowledge(a));assert.notEqual(fork.childDigest,v.digest);
 assert.equal((await call('replay_investigation',{artifact:fork.artifact})).previousDigest,v.digest);
 assert.equal(JSON.stringify(a),before);
 const wrong={...a,versionDigest:'sha256:'+'0'.repeat(64)};
 assert.equal((await executeCore(request('replay_investigation',{artifact:wrong}))).code,'KERNEL_REFUSED');
});
test('rejects invalid, ambiguous, oversized, unauthorized and out-of-scope requests without inference or fallback',async()=>{
 for(const body of [
  JSON.stringify({profile:'sutra-core/v2',operation:'evaluate_graph',input:{graphText}}),
  '{"profile":"sutra-core/v1","operation":"evaluate_graph","operation":"fetch","input":{}}',
  request('fetch',{url:'https://example.org'}),
  request('evaluate_graph',{graphText,authority:'ALL'}),
  request('evaluate_graph',{graphText:'not a graph'}),
  request('challenge_claim',{artifact:{},maxScenarios:99}),
  request('evaluate_graph',{graphText:'x'.repeat(262144)}),
  request('evaluate_graph',{graphText:'é'.repeat(140000)})
 ]){
  const r=await executeCore(body);assert.equal(r.status,'refused');assert.equal(r.authority,'NONE');assert.equal(Object.hasOwn(r,'result'),false);assert.ok(matches(coreContract.response.schema,r));
 }
});

test('output envelope rejects authority drift and distinguishes false replay from refusal',async()=>{
 const r=await executeCore(request('evaluate_graph',{graphText}));
 assert.ok(matches(coreContract.response.schema,r));
 assert.equal(matches(coreContract.response.schema,{...r,authority:'ALL'}),false);
 assert.equal(matches(coreContract.response.schema,{...r,result:{...r.result,unknown:true}}),false);
 assert.equal(matches(coreContract.response.schema,{profile:'sutra-core-result/v1',status:'completed',operation:'replay_graph',result:false,authority:'NONE'}),true);
 assert.equal(matches(coreContract.response.schema,{profile:'sutra-core-result/v1',status:'refused',operation:'replay_graph',code:'KERNEL_REFUSED',result:false,authority:'NONE'}),false);
});

test('advertised graph output schema covers decisive, blocked, incompatible and indeterminate outcomes',async()=>{
 const graphText=JSON.stringify({schemaVersion:1,nodes:[
  {id:'a',kind:'input',value:'2',dimension:[1,0,0],basis:'declared length'},
  {id:'b',kind:'input',value:'1',dimension:[1,0,0],basis:'declared length'},
  {id:'zero',kind:'input',value:'0',dimension:[0,0,0],basis:'declared zero'},
  {id:'sum',kind:'derive',op:'add',args:['a','b']},
  {id:'yes',kind:'constraint',op:'gt',args:['a','b']},
  {id:'no',kind:'constraint',op:'lt',args:['a','b']},
  {id:'bad',kind:'derive',op:'add',args:['a','zero']},
  {id:'undefined_ratio',kind:'derive',op:'div',args:['a','zero']},
  {id:'downstream',kind:'derive',op:'add',args:['bad','a']}
 ]});
 const r=await call('evaluate_graph',{graphText}),outcomes=Object.fromEntries(r.report.receipts.map(x=>[x.id,x.outcome.status]));
 assert.equal(outcomes.sum,'computed');assert.equal(outcomes.yes,'constraint_satisfied');assert.equal(outcomes.no,'constraint_refuted');
 assert.equal(outcomes.bad,'incompatible');assert.equal(outcomes.undefined_ratio,'indeterminate');assert.equal(outcomes.downstream,'blocked');
});
test('advertised frontier output schema covers zero-cost, unresolved and impossible plans',async()=>{
 const invariant=JSON.parse(frontierCase());invariant.worlds=invariant.worlds.filter(w=>w.id.startsWith('low'));invariant.observations=[];
 assert.equal((await call('plan_observations',{frontierText:JSON.stringify(invariant)})).status,'invariant_decision');
 const graph=JSON.parse(invariant.worlds[0].graphText);graph.nodes.find(n=>n.id==='E').value='0';invariant.worlds[0].graphText=JSON.stringify(graph);
 assert.equal((await call('plan_observations',{frontierText:JSON.stringify(invariant)})).status,'unresolved_worlds');
 const impossible=JSON.parse(frontierCase());impossible.observations=[];
 const r=await call('plan_observations',{frontierText:JSON.stringify(impossible)});
 assert.equal(r.status,'insufficient_observations');assert.equal(r.witness.length,2);assert.equal(r.plan,null);
});

import {extendedOperations,extendedSample} from '../examples/core-extended-samples.mjs';
import {sealAndCompileSemanticPathway} from '../semantic-pathway-sealing.js';
import {renderInvestigationRoundtrip} from '../controlled-roundtrip.js';
import {planInvestigationClarifications} from '../clarification-plan.js';
import {sourceEconomicsExport} from '../source-economics.js';
import {planRobustAcquisition} from '../robust-acquisition.js';
import {compareScopedQuantities} from '../scope.js';
import {exportEvidenceRevision,openEvidenceRevision} from '../evidence-revision-transaction.js';
import {verifyProofCapsule,createProofCapsule} from '../proof-capsule.js';
test('extended Core routes match the canonical engines and describe actual output',async()=>{
 const direct={
  compile_reviewed_pathway:i=>sealAndCompileSemanticPathway(i),
  explain_investigation:i=>renderInvestigationRoundtrip(i.versionText,i.versionPin),
  plan_clarifications:i=>planInvestigationClarifications(i.versionText,i.versionPin),
  plan_source_economics:i=>sourceEconomicsExport(i.caseText,i.casePin,i.eventText,i.economicText,i.economicPin),
  plan_robust_acquisition:i=>planRobustAcquisition(i.versionText,i.versionPin,i.gridText,i.gridPin,i.policyText,i.policyPin),
  compare_scoped_quantities:i=>compareScopedQuantities(i.comparisonText),
  export_evidence_revision:i=>exportEvidenceRevision(i.versionText,i.versionPin,i.planText,i.planPin),
  open_evidence_revision:i=>openEvidenceRevision(i.bundleText,i.snapshotPin,i.parentPin,i.planPin,i.childPin),
  create_proof_capsule:async i=>{const c=await createProofCapsule(i.eventText);return {format:'sutra-proof-capsule/v1',capsuleText:new TextDecoder().decode(c.bytes),expectedDigest:c.expectedDigest,payloadDigest:c.payloadDigest,historyDigest:c.historyDigest};},
  verify_proof_capsule:i=>verifyProofCapsule(new TextEncoder().encode(i.capsuleText),i.expectedDigest)
 };
 for(const name of extendedOperations){
  const input=await extendedSample(name),r=await call(name,input);assert.deepEqual(r,await direct[name](input),name);
  assert.equal(coreContract.operations[name].id,name);assert.equal(coreContract.operations[name].permission,'NONE');
  const bad=await executeCore(request(name,{...input,authority:'ALL'}));assert.equal(bad.code,'INPUT_SCHEMA');
 }
});
test('extended operations reject stale pins, preserve untrusted status and refuse tampered capsule',async()=>{
 const model=await extendedSample('compile_reviewed_pathway'),r=await call('compile_reviewed_pathway',model);
 assert.equal(r.pathwayProvenance,'UNTRUSTED_MODEL_PROPOSAL');assert.equal(r.decisionAuthority,'NONE');
 const badPin='sha256:'+'0'.repeat(64);
 for(const [name,key] of [['compile_reviewed_pathway','payloadPin'],['explain_investigation','versionPin'],['plan_clarifications','versionPin'],['plan_source_economics','economicPin'],['plan_robust_acquisition','policyPin'],['export_evidence_revision','planPin'],['open_evidence_revision','childPin']]){
  const input=await extendedSample(name);assert.equal((await executeCore(request(name,{...input,[key]:badPin}))).code,'KERNEL_REFUSED',name);
 }
 const cap=await extendedSample('verify_proof_capsule');assert.equal((await call('verify_proof_capsule',{...cap,capsuleText:cap.capsuleText+' '})).reason,'PIN_MISMATCH');
 const scope=await call('compare_scoped_quantities',{comparisonText:(await import('../examples/scopes.mjs')).scopeFixture('torque_energy')});assert.equal(scope.status,'incomparable_declared_scope');
});

import {casePin} from '../pinned-investigation.js';
import {payloads} from '../examples/reviewed-pathways.mjs';
import {createPathwayReviewHost} from '../semantic-pathway-review-host.js';
import {proveSealedPathwayConvergence} from '../semantic-pathway-sealing.js';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
test('five reviewed input pathways converge through Core without bypassing host approval',async()=>{
 const rows=[],data=payloads();
 for(const [pathway,payload] of Object.entries(data)){
  const payloadText=JSON.stringify(payload),input={pathway,payloadText,payloadPin:await casePin(payloadText)};
  rows.push(await call('compile_reviewed_pathway',input));
 }
 assert.equal(proveSealedPathwayConvergence(rows).status,'CONVERGED');
 const input=await extendedSample('compile_reviewed_pathway');
 const host=createPathwayReviewHost({decide:async()=> 'allow'}),receipt=await casePin('synthetic model receipt; no provider call');
 const plan=await host.prepare(input,{providerReceiptDigest:receipt});
 assert.throws(()=>host.execute(plan),/PATHWAY_HOST_APPROVAL/);
 const token=await host.review(plan),approved=host.execute(token);
 assert.equal(approved.status,'REVIEWED_LOCAL_COMPUTATION');
 assert.deepEqual(approved.compiled,await call('compile_reviewed_pathway',input));
 assert.throws(()=>host.execute(token),/PATHWAY_HOST_APPROVAL/);
 const denied=createPathwayReviewHost({decide:async()=> 'deny'});
 const refused=await denied.review(await denied.prepare(input,{providerReceiptDigest:receipt}));
 assert.equal(refused.status,'REFUSED');assert.throws(()=>denied.execute(refused),/PATHWAY_HOST_APPROVAL/);
});
test('actual Core-exported debugger capsule independently replays with Python and tampering fails',async()=>{
 const cap=await call('create_proof_capsule',await extendedSample('create_proof_capsule'));
 const dir=mkdtempSync(join(tmpdir(),'sutra-core-capsule-'));
 try{
  const path=join(dir,'capsule.json'),verifier=fileURLToPath(new URL('../reference/verify_capsule.py',import.meta.url));
  writeFileSync(path,cap.capsuleText,'utf8');
  const run=()=>spawnSync('python3',[verifier,path,cap.expectedDigest],{encoding:'utf8',timeout:30000,maxBuffer:1048576});
  const valid=run();assert.equal(valid.status,0,valid.stderr||String(valid.error));assert.equal(JSON.parse(valid.stdout).status,'VERIFIED');
  assert.equal((await call('verify_proof_capsule',{capsuleText:cap.capsuleText,expectedDigest:cap.expectedDigest})).status,'VERIFIED');
  writeFileSync(path,cap.capsuleText+' ','utf8');const bad=run();assert.equal(bad.status,1);assert.equal(JSON.parse(bad.stdout).reason,'PIN_MISMATCH');
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('contract remains within existing bridge envelope budget; operation metadata is immutable',()=>{
 assert.ok(new TextEncoder().encode(JSON.stringify(coreContract)).byteLength<coreContract.transport.bridge.envelopeBytes-1024);
 for(const [name,op] of Object.entries(coreContract.operations)){
  assert.equal(op.id,name);assert.equal(op.permission,'NONE');assert.equal(op.limits.requestBytes,262144);
  assert.ok(Object.isFrozen(op.limits));assert.ok(Object.isFrozen(op.outputSchema));
 }
});
