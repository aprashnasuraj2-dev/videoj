import test from 'node:test';import assert from 'node:assert/strict';
import {runTaskGraph} from '../investigation-tasks.js';
import {createTaskRecoveryCheckpoint,prepareTaskRecovery} from '../execution-recovery.js';
import {createAuthorityLifecycle} from '../../sutra-consent/authority-lifecycle.js';
import {createConsentInspector} from '../../sutra-consent/index.js';
import {sealRoleArtifact} from '../../sutra-knowledge/role-artifact-provenance.js';
const version='sha256:'+'a'.repeat(64),profile='deterministic-recovery/v1';
const tasks=[{id:'first',kind:'compute',agentId:'local',dependsOn:[]},{id:'second',kind:'compute',agentId:'local',dependsOn:['first']}];
const handlers={compute:{execute:({task,inputs})=>({versionDigest:version,kind:task.kind,decisionAuthority:'NONE',value:inputs.length?inputs[0].value.value+1:1}),admit:v=>v}};
test('restored deterministic knowledge cannot restore revoked execution authority',async()=>{
 let now=100;const authority=createAuthorityLifecycle({now:()=>now}),oldGrant=authority.issue({purpose:'deterministic_recovery',binding:version,expiresAt:500}),events=[];
 const paused=await runTaskGraph({tasks,handlers,runId:'before_restart',version,executionOrigin:'deterministic',maxNewTasks:1,recoveryProfile:profile,sealArtifact:sealRoleArtifact,assertCurrent:()=>authority.assertCurrent(oldGrant,{purpose:'deterministic_recovery',binding:version}),onExecutionEvent:e=>events.push(e)});
 assert.equal(paused.status,'paused');assert.equal(paused.artifacts.length,1);
 const checkpoint=await createTaskRecoveryCheckpoint({result:paused,events,recoveryProfile:profile}),retained=authority.snapshot();
 const recovery=await prepareTaskRecovery({text:checkpoint.text,expectedPin:checkpoint.pin,expectedVersion:version,recoveryProfile:profile});
 const rotated=authority.rotate();assert.equal(rotated.generation,retained.generation+1);assert.equal(oldGrant.signal.aborted,true);
 const stale=await runTaskGraph({tasks,handlers,runId:'stale_restart',version,executionOrigin:'deterministic',recovery,recoveryProfile:profile,sealArtifact:sealRoleArtifact,assertCurrent:()=>authority.assertCurrent(oldGrant,{purpose:'deterministic_recovery',binding:version})});
 assert.equal(stale.status,'stale');assert.deepEqual(stale.artifacts,[],'restored artifact must not publish under revoked authority');
 assert.throws(()=>createAuthorityLifecycle({persisted:retained,minimumGeneration:rotated.generation,now:()=>now}),e=>e.code==='ROLLBACK');
 const recoveryAgain=await prepareTaskRecovery({text:checkpoint.text,expectedPin:checkpoint.pin,expectedVersion:version,recoveryProfile:profile});
 const freshGrant=authority.issue({purpose:'deterministic_recovery',binding:version,expiresAt:500});
 const resumed=await runTaskGraph({tasks,handlers,runId:'fresh_restart',version,executionOrigin:'deterministic',recovery:recoveryAgain,recoveryProfile:profile,sealArtifact:sealRoleArtifact,assertCurrent:()=>authority.assertCurrent(freshGrant,{purpose:'deterministic_recovery',binding:version})});
 assert.equal(resumed.status,'completed');assert.equal(resumed.artifacts.length,2);assert.equal(resumed.artifacts[1].value.value,2);
});

test('recovery checkpoints do not restore session consent for new external contact',async()=>{
 const events=[];
 const paused=await runTaskGraph({tasks,handlers,runId:'consent_checkpoint',version,executionOrigin:'deterministic',maxNewTasks:1,recoveryProfile:profile,sealArtifact:sealRoleArtifact,onExecutionEvent:e=>events.push(e)});
 assert.equal(paused.status,'paused');assert.equal(paused.artifacts.length,1);
 const checkpoint=await createTaskRecoveryCheckpoint({result:paused,events,recoveryProfile:profile});
 const oldContact={origin:'https://peer.example',kind:'peer_manifest',purpose:'Read fixture',disclosure:['network name'],network:'fixture'};
 let oldDecisions=0,oldEffects=0;
 const oldInspector=createConsentInspector({decide:()=>{oldDecisions++;return {decision:'allow',scope:'session'};}});
 await oldInspector.perform(oldContact,async()=>{oldEffects++;});
 await oldInspector.perform(oldContact,async()=>{oldEffects++;});
 assert.equal(oldDecisions,1);assert.equal(oldEffects,2);
 assert.equal(checkpoint.text.includes('peer.example'),false,'portable computation checkpoint must not persist consent contact records');

 // A restart can recover deterministic knowledge, but the old session-scoped
 // consent cache is process-local and is not reconstructed from the checkpoint.
 const recovered=await prepareTaskRecovery({text:checkpoint.text,expectedPin:checkpoint.pin,expectedVersion:version,recoveryProfile:profile});
 assert.deepEqual(Object.keys(recovered),['kind'],'recovery handle exposes no restored values');
 const resumed=await runTaskGraph({tasks,handlers,runId:'consent_restart',version,executionOrigin:'deterministic',recovery:recovered,recoveryProfile:profile,sealArtifact:sealRoleArtifact});
 assert.equal(resumed.status,'completed');assert.equal(resumed.artifacts.length,2);assert.equal(resumed.artifacts[1].value.value,2);
 let deniedEffects=0,deniedDecisions=0;
 const restartedDenied=createConsentInspector({decide:()=>{deniedDecisions++;return {decision:'deny',scope:'once'};}});
 await assert.rejects(restartedDenied.perform(oldContact,async()=>{deniedEffects++;}),e=>e.code==='CONSENT_DENIED');
 assert.equal(deniedDecisions,1);assert.equal(deniedEffects,0);

 let freshEffects=0;
 const freshApproval=createConsentInspector({decide:()=>({decision:'allow',scope:'once'})});
 await freshApproval.perform(oldContact,async()=>{freshEffects++;});
 assert.equal(freshEffects,1);
});


test('witness-generation-bound recovery refuses rollback and generation omission before restoration',async()=>{
 const principalPin='sha256:'+'b'.repeat(64),events=[];
 const paused=await runTaskGraph({
  tasks,handlers,runId:'witness_generation_checkpoint',version,executionOrigin:'deterministic',
  maxNewTasks:1,recoveryProfile:profile,recoveryPrincipalPin:principalPin,recoveryAuthorityGeneration:1,
  sealArtifact:sealRoleArtifact,onExecutionEvent:e=>events.push(e)
 });
 assert.equal(paused.status,'paused');assert.equal(paused.artifacts.length,1);
 const checkpoint=await createTaskRecoveryCheckpoint({result:paused,events,recoveryProfile:profile});
 const parsed=JSON.parse(checkpoint.text);assert.equal(parsed.schema,'sutra-task-recovery/v3');assert.equal(parsed.principalPin,principalPin);assert.equal(parsed.authorityGeneration,1);
 await assert.rejects(prepareTaskRecovery({text:checkpoint.text,expectedPin:checkpoint.pin,expectedVersion:version,recoveryProfile:profile,expectedPrincipalPin:principalPin}),e=>e.code==='AUTHORITY_GENERATION');
 await assert.rejects(prepareTaskRecovery({text:checkpoint.text,expectedPin:checkpoint.pin,expectedVersion:version,recoveryProfile:profile,expectedPrincipalPin:principalPin,expectedAuthorityGeneration:2}),e=>e.code==='AUTHORITY_GENERATION');
 const recovery=await prepareTaskRecovery({text:checkpoint.text,expectedPin:checkpoint.pin,expectedVersion:version,recoveryProfile:profile,expectedPrincipalPin:principalPin,expectedAuthorityGeneration:1});
 await assert.rejects(runTaskGraph({
  tasks,handlers,runId:'wrong_generation_resume',version,executionOrigin:'deterministic',recovery,
  recoveryProfile:profile,recoveryPrincipalPin:principalPin,recoveryAuthorityGeneration:2,sealArtifact:sealRoleArtifact
 }),e=>e.code==='AUTHORITY_GENERATION');
 const recoveryAgain=await prepareTaskRecovery({text:checkpoint.text,expectedPin:checkpoint.pin,expectedVersion:version,recoveryProfile:profile,expectedPrincipalPin:principalPin,expectedAuthorityGeneration:1});
 const resumed=await runTaskGraph({
  tasks,handlers,runId:'correct_generation_resume',version,executionOrigin:'deterministic',recovery:recoveryAgain,
  recoveryProfile:profile,recoveryPrincipalPin:principalPin,recoveryAuthorityGeneration:1,sealArtifact:sealRoleArtifact
 });
 assert.equal(resumed.status,'completed');assert.equal(resumed.artifacts.length,2);
});


test('versioned dynamic recovery binds exact manifest, wrong plan, dependency structure and resume bounds while legacy v1 remains readable',async()=>{
 const principalPin='sha256:'+'c'.repeat(64),dynamicProfile='dynamic-investigation/v1';
 const dynamicTasks=[
  {id:'discover',kind:'compute',agentId:'planner',dependsOn:[]},
  {id:'inspect',kind:'compute',agentId:'researcher',dependsOn:['discover']},
  {id:'challenge',kind:'compute',agentId:'critic',dependsOn:['inspect']}
 ];
 const events=[];
 const paused=await runTaskGraph({
  tasks:dynamicTasks,handlers,runId:'dynamic_original',version,executionOrigin:'deterministic',
  maxNewTasks:1,recoveryProfile:dynamicProfile,recoveryPrincipalPin:principalPin,recoveryAuthorityGeneration:3,
  sealArtifact:sealRoleArtifact,onExecutionEvent:e=>events.push(e)
 });
 assert.equal(paused.status,'paused');assert.equal(paused.artifacts.length,1);
 const checkpoint=await createTaskRecoveryCheckpoint({result:paused,events,recoveryProfile:dynamicProfile});
 const parsed=JSON.parse(checkpoint.text);assert.equal(parsed.schema,'sutra-task-recovery/v3');

 await assert.rejects(
  prepareTaskRecovery({text:checkpoint.text,expectedPin:checkpoint.pin,expectedVersion:version,recoveryProfile:'other-plan/v1',expectedPrincipalPin:principalPin,expectedAuthorityGeneration:3}),
  e=>e.code==='PROFILE'
 );

 const changedTasks=[
  dynamicTasks[0],
  {...dynamicTasks[1],dependsOn:[]},
  dynamicTasks[2]
 ];
 const changedRecovery=await prepareTaskRecovery({text:checkpoint.text,expectedPin:checkpoint.pin,expectedVersion:version,recoveryProfile:dynamicProfile,expectedPrincipalPin:principalPin,expectedAuthorityGeneration:3});
 await assert.rejects(runTaskGraph({
  tasks:changedTasks,handlers,runId:'dynamic_changed_manifest',version,executionOrigin:'deterministic',recovery:changedRecovery,
  recoveryProfile:dynamicProfile,recoveryPrincipalPin:principalPin,recoveryAuthorityGeneration:3,sealArtifact:sealRoleArtifact
 }),e=>e.code==='IDENTITY');

 const missingDependency=[dynamicTasks[0],{...dynamicTasks[1],dependsOn:['missing']},dynamicTasks[2]];
 const missingRecovery=await prepareTaskRecovery({text:checkpoint.text,expectedPin:checkpoint.pin,expectedVersion:version,recoveryProfile:dynamicProfile,expectedPrincipalPin:principalPin,expectedAuthorityGeneration:3});
 await assert.rejects(runTaskGraph({
  tasks:missingDependency,handlers,runId:'dynamic_missing_dependency',version,executionOrigin:'deterministic',recovery:missingRecovery,
  recoveryProfile:dynamicProfile,recoveryPrincipalPin:principalPin,recoveryAuthorityGeneration:3,sealArtifact:sealRoleArtifact
 }),/DEPENDENCY|MISSING|TASK_GRAPH/);

 const boundedRecovery=await prepareTaskRecovery({text:checkpoint.text,expectedPin:checkpoint.pin,expectedVersion:version,recoveryProfile:dynamicProfile,expectedPrincipalPin:principalPin,expectedAuthorityGeneration:3});
 const boundedEvents=[];
 const bounded=await runTaskGraph({
  tasks:dynamicTasks,handlers,runId:'dynamic_bounded_resume',version,executionOrigin:'deterministic',recovery:boundedRecovery,
  recoveryProfile:dynamicProfile,recoveryPrincipalPin:principalPin,recoveryAuthorityGeneration:3,maxNewTasks:1,
  sealArtifact:sealRoleArtifact,onExecutionEvent:e=>boundedEvents.push(e)
 });
 assert.equal(bounded.status,'paused');assert.equal(bounded.artifacts.length,2);
 assert.equal(bounded.tasks.filter(t=>t.status==='completed').length,2);
 assert.equal(bounded.tasks.filter(t=>t.status==='queued').length,1);

 // Legacy raw v1 archives remain readable only in their original unscoped mode.
 const legacyEvents=[];
 const legacyPaused=await runTaskGraph({tasks,handlers,runId:'legacy_v1',version,executionOrigin:'deterministic',maxNewTasks:1,recoveryProfile:profile,sealArtifact:sealRoleArtifact,onExecutionEvent:e=>legacyEvents.push(e)});
 const legacy=await createTaskRecoveryCheckpoint({result:legacyPaused,events:legacyEvents,recoveryProfile:profile});
 assert.equal(JSON.parse(legacy.text).schema,'sutra-task-recovery/v1');
 const legacyRecovery=await prepareTaskRecovery({text:legacy.text,expectedPin:legacy.pin,expectedVersion:version,recoveryProfile:profile});
 const legacyResumed=await runTaskGraph({tasks,handlers,runId:'legacy_v1_resume',version,executionOrigin:'deterministic',recovery:legacyRecovery,recoveryProfile:profile,sealArtifact:sealRoleArtifact});
 assert.equal(legacyResumed.status,'completed');
});
