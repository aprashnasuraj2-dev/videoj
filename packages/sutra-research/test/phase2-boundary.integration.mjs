import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,createHash,sign} from 'node:crypto';
import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import pg from 'pg';
import {createPrincipalAuthenticator,principalIdentityPin} from '../../sutra-consent/principal-identity.mjs';
import {createConsentInspector,createDisclosureConsentInspector} from '../../sutra-consent/index.js';
import {createHistoryWitnessClient} from '../../sutra-knowledge/history-witness-client.js';
import {authorityGenerationPin,openWitnessedAuthority} from '../../sutra-knowledge/witnessed-authority.js';
import {openOperationAuthority} from '../../sutra-inference/storage/postgres-operation-authority.mjs';
import {createHostOperationBoundary} from '../../sutra-runtime/host-operation-boundary.mjs';
import {createResourceGovernance} from '../../sutra-runtime/resource-governance.mjs';
import {createSharedResourceAuthority} from '../../sutra-inference/shared-resource-authority.js';
import {createDisclosureBudget} from '../../sutra-consent/disclosure-budget.js';
import {runTaskGraph} from '../../sutra-runtime/investigation-tasks.js';
import {createTaskRecoveryCheckpoint} from '../../sutra-runtime/execution-recovery.js';
import {sealRoleArtifact} from '../../sutra-knowledge/role-artifact-provenance.js';
import {createPostgresRecoveryStore} from '../storage/postgres-recovery-store.mjs';
import {bindAuthenticatedRecoveryStore} from '../storage/authenticated-recovery-store.mjs';
import {createProtocolWorkspace} from '../../sutra-inference/protocol-workspace.js';
import {createExternalReadMcp} from '../../sutra-runtime/external-mcp.js';
import {createSourceMcp} from '../../sutra-runtime/source-mcp.js';
import {admitManifest,authorizeResearch} from '../research-session.js';
import {createResearchModelBroker} from '../model-broker.js';

const url=process.env.SUTRA_TEST_POSTGRES;
if(!url||new URL(url).pathname!=='/sutra_ci'||!['127.0.0.1','localhost'].includes(new URL(url).hostname))throw Error('Disposable loopback sutra_ci required');
const pin=n=>'sha256:'+BigInt(n).toString(16).padStart(64,'0');
const op=n=>'op_'+BigInt(n).toString(16).padStart(32,'0');
const pem=k=>k.export({format:'pem',type:k.type==='private'?'pkcs8':'spki'}).toString();

async function startWitness(t,{context,genesis,authority,witness}){
 const child=spawn(process.execPath,[fileURLToPath(new URL('./phase2-witness-child.mjs',import.meta.url))],{
  env:{...process.env,CTX:context.toString('hex'),GENESIS:genesis.slice(7),AUTHORITY:Buffer.from(pem(authority.publicKey)).toString('base64'),WITNESS:Buffer.from(pem(witness.privateKey)).toString('base64')},
  stdio:['ignore','pipe','pipe']
 });
 t.after(()=>{if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');});
 let stderr='';
 child.stderr.on('data',d=>stderr=(stderr+d).slice(-4096));
 const port=await new Promise((resolve,reject)=>{
  let out='',settled=false;
  const finish=(err,value)=>{if(settled)return;settled=true;clearTimeout(timer);err?reject(err):resolve(value);};
  const timer=setTimeout(()=>finish(Error('witness startup timeout '+stderr)),5000);
  child.stdout.on('data',d=>{out+=d;const m=out.match(/^(\d+)\n/);if(m)finish(null,Number(m[1]));});
  child.once('error',e=>finish(e));
  child.once('exit',code=>finish(Error('witness exited '+code+' '+stderr)));
 });
 return {origin:'http://127.0.0.1:'+port,child};
}
function signedEnvelope({privateKey,keyId,issuer,audience,tenantId,ownerId,generation,issuedAt=1000,expiresAt=1500,sessionId}){
 const claimsText=JSON.stringify({version:'sutra-authenticated-principal/v1',issuer,audience,tenantId,ownerId,issuedAt,expiresAt,generation,sessionId});
 return {keyId,claimsText,signature:sign(null,Buffer.from('SUTRA/authenticated-principal/v1\0'+keyId+'\0'+claimsText),privateKey).toString('base64url')};
}

test('combined authenticated witness, durable lifecycle, no-fallback and recovery rollback boundary',{timeout:30000},async t=>{
 const pool=new pg.Pool({connectionString:url,max:12});t.after(()=>pool.end());
 await pool.query(await readFile(new URL('../../sutra-inference/storage/postgres-operation-schema.sql',import.meta.url),'utf8'));
 await pool.query(await readFile(new URL('../storage/postgres-schema.sql',import.meta.url),'utf8'));
 await pool.query(await readFile(new URL('../storage/postgres-recovery-schema.sql',import.meta.url),'utf8'));

 const principal={tenantId:'phase2-boundary',ownerId:'alice'},principalPin=principalIdentityPin(principal),investigation=pin(100),namespace='phase2-boundary-'+process.pid+'-'+Date.now();
 await pool.query('DELETE FROM sutra_research.recovery_artifacts WHERE tenant_id=$1',[principal.tenantId]);
 await pool.query('DELETE FROM sutra_research.recovery_key_policy WHERE tenant_id=$1',[principal.tenantId]);
 t.after(async()=>{await pool.query('DELETE FROM sutra_research.recovery_artifacts WHERE tenant_id=$1',[principal.tenantId]).catch(()=>{});});
 await pool.query("INSERT INTO sutra_research.tenant_limits(tenant_id,max_sessions,max_events_per_session,max_report_bytes) VALUES($1,20,100000,100000) ON CONFLICT DO NOTHING",[principal.tenantId]);
 const adapters=['model-provider','research-model','external-mcp','source-mcp'];
 for(const [kind,key] of [['global','global'],['principal',principalPin],['investigation',investigation],...adapters.flatMap(a=>[['provider',a],['operation',a]])])
  await pool.query('INSERT INTO sutra_operations.scopes(namespace,kind,scope_key,max_calls,max_units,max_active) VALUES($1,$2,$3,50,50,10)',[namespace,kind,key]);

 const generationAuthority=generateKeyPairSync('ed25519'),witnessKey=generateKeyPairSync('ed25519'),context=createHash('sha256').update('phase2-combined-boundary').digest();
 const witnessServer=await startWitness(t,{context,genesis:authorityGenerationPin(principalPin,1),authority:generationAuthority,witness:witnessKey});
 let nonce=1;
 const witness=createHistoryWitnessClient({
  origin:witnessServer.origin,contextPin:'sha256:'+context.toString('hex'),genesisPin:authorityGenerationPin(principalPin,1),
  authorityPublicKey:pem(generationAuthority.publicKey),authorityPrivateKey:pem(generationAuthority.privateKey),witnessPublicKey:pem(witnessKey.publicKey),
  randomBytes:n=>{const b=Buffer.alloc(n);b.writeUInt32BE(nonce++);return b;}
 });
 const trusted=await witness.attest(),clock=()=>1000;
 const hostA=await openWitnessedAuthority({principalPin,witness,trustedView:trusted,now:clock});
 const hostB=await openWitnessedAuthority({principalPin,witness,trustedView:trusted,now:clock});
 const issuer=generateKeyPairSync('ed25519'),issuerId='phase2-issuer',keyId='keyA',audience='sutra-phase2-host';
 const authenticator=createPrincipalAuthenticator({
  issuers:[{issuer:issuerId,keyId,publicKey:pem(issuer.publicKey)}],audience,now:clock,maxLifetimeMs:1000,
  getCurrentGeneration:async requested=>{if(requested!==principalPin)throw Error('unknown principal');return (await witness.attest()).sequence+1;}
 });
 const session=await authenticator.authenticate(signedEnvelope({privateKey:issuer.privateKey,keyId,issuer:issuerId,audience,...principal,generation:1,sessionId:'session-generation-1'}));
 const operationAuthority=openOperationAuthority(pool,{namespace,principalPin,leaseMs:300000}),states=[];
 const resourceLimits={maxReservations:20,maxCostMicros:10000,maxInputBytes:100000,maxOutputTokens:10000,maxConcurrent:10};
 let resourceSeed=1;const inferenceAuthority=createSharedResourceAuthority({
  globalLimits:resourceLimits,providerPolicies:[{providerId:'provider-a',limits:resourceLimits,defaultCostMicros:10}],
  investigationLimits:resourceLimits,operationLimits:{...resourceLimits,maxReservations:1,maxConcurrent:1},
  leaseTicks:60000,randomBytes:n=>new Uint8Array(n).fill(resourceSeed++),clock
 });
 const researchUsed={searches:0,documents:0,reservedBytes:0,reservedCostMicros:0};
 const researchAuthorization={assertActive(){},reserve(kind,{bytes,costMicros=0}){if(kind==='search')researchUsed.searches++;if(kind==='document')researchUsed.documents++;researchUsed.reservedBytes+=bytes;researchUsed.reservedCostMicros+=costMicros;},usage(){return {...researchUsed};}};
 const disclosureBudget=createDisclosureBudget({maxBytes:1000,maxFields:50,perRecipientBytes:500,perRecipientFields:25,maxClassBytes:{metadata:1000,source_text:500,raw_binding:500,derived_result:500,private_field:100}});
 const resourceGovernance=createResourceGovernance({inferenceAuthority,researchAuthorization,disclosureBudget});
 const boundary=createHostOperationBoundary({authenticator,session,authority:hostA,operationAuthority,resourceGovernance,clock,onState:e=>states.push(e)});
 const resources=n=>({inference:{providerId:'provider-a',investigationId:investigation,operationId:op(n),inputBytes:20,maxOutputTokens:10,estimatedCostMicros:10},research:[{kind:'document',bytes:40,costMicros:2}],disclosures:[{recipient:'https://example.com',bytes:8,fields:1,exposureClass:'metadata'}]});
 const allowDisclosure=createDisclosureConsentInspector({decide:()=>({decision:'allow',scope:'once'})});
 const denyDisclosure=createDisclosureConsentInspector({decide:()=>({decision:'deny',scope:'once'})});
 const allowContact=createConsentInspector({decide:()=>({decision:'allow',scope:'once'})});
 const disclosure=(operation,plan,value)=>({operation,destination:'fixture-provider',purpose:'Synthetic provider disclosure',disclosure:['question'],planPin:plan,preview:{question:value}});
 const contact=value=>({origin:'https://example.com',kind:'mcp_call',purpose:'Synthetic bounded tool call',disclosure:['query'],resource:'https://example.com/mcp',preview:{query:value}});

 let effects=0;
 await assert.rejects(boundary.perform({
  investigationId:investigation,operationId:pin(201),adapterId:'model-provider',intentKind:'disclosure',
  intent:disclosure('modelCall',pin(301),'denied'),inspector:denyDisclosure,resourcePlan:resources(1)
 },async()=>{effects++;}),e=>e.code==='CONSENT_DENIED');
 assert.equal(effects,0);assert.equal((await operationAuthority.status(pin(201))).state,'not_contacted');

 await assert.rejects(boundary.perform({
  investigationId:investigation,operationId:pin(202),adapterId:'research-model',intentKind:'disclosure',
  intent:disclosure('researchCall',pin(302),'unknown'),inspector:allowDisclosure,resourcePlan:resources(2)
 },async()=>{effects++;throw Error('lost upstream response');}));
 assert.equal(effects,1);assert.equal((await operationAuthority.status(pin(202))).state,'unknown');

 let fallbackEffects=0;
 await assert.rejects(boundary.perform({
  investigationId:investigation,operationId:pin(202),adapterId:'external-mcp',intent:contact('fallback'),inspector:allowContact
 },async()=>{fallbackEffects++;}),e=>e.code==='DUPLICATE_OPERATION');
 assert.equal(fallbackEffects,0,'same logical operation cannot fallback through a different adapter after unknown');

 const completed=await boundary.perform({
  investigationId:investigation,operationId:pin(203),adapterId:'external-mcp',intent:contact('known'),inspector:allowContact,resourcePlan:resources(3)
 },async()=>{effects++;return {ok:true};});
 assert.deepEqual(completed,{ok:true});
 assert.equal((await boundary.inspect({investigationId:investigation,operationId:pin(203),adapterId:'external-mcp'})).outcomeState,'verified_complete');


 // Concrete adapter conformance: durable state begins at each adapter's exact I/O hook.
 let providerContacts=0,providerSeed=20;
 const providerLimits={maxCalls:8,maxInputBytes:100000,maxOutputTokens:1000,maxConcurrent:2};
 const protocol=createProtocolWorkspace({
  connections:[{id:'provider-a',label:'Provider A',protocol:'openai-compatible-json',endpoint:'https://provider.example/v1/chat/completions',transportClass:'hosted',models:['fixture-model']}],
  globalLimits:providerLimits,defaultProfileLimits:providerLimits,randomBytes:n=>new Uint8Array(n).fill(providerSeed++),clock,
  exchange:async()=>{providerContacts++;return {status:200,bodyText:JSON.stringify({choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:'provider result'}}],usage:{completion_tokens:1}})};}
 });
 const profile=protocol.addProfile({providerId:'provider-a',label:'Primary',credential:'fixture-provider-secret'});
 const prepared=protocol.prepareRequest({handle:profile.handle,model:'fixture-model',maxOutputTokens:16,operation:{question:'bounded fixture'}},{investigationVersion:investigation,invocationId:'call_'+'6'.repeat(32)});
 const providerResult=await boundary.perform({
  investigationId:investigation,operationId:pin(206),adapterId:'model-provider',intentKind:'disclosure',dispatchMode:'explicit',
  intent:disclosure('modelCall',pin(306),'bounded provider fixture'),inspector:allowDisclosure
 },(_intent,active,markDispatch)=>prepared.execute({signal:active,beforeDispatch:markDispatch}));
 assert.equal(providerResult.value.text,'provider result');assert.equal(providerContacts,1);assert.equal((await operationAuthority.status(pin(206))).state,'settled');

 const researchManifest={schema:'sutra-autonomous-research/v1',objective:'Compare bounded research fixture',scope:{publicWeb:true,queryDisclosureAllowed:true,allowPrivateNetworks:false,allowAuthentication:false,allowExternalWrites:false,privateEvidenceDisclosureAllowed:false},budget:{maxSearches:2,maxDocuments:2,maxLinkDepth:0,maxDurationSeconds:60,maxDownloadBytes:1048576,maxCostMicros:10000,maxModelCalls:2},providers:[{id:'brave',estimatedMaxCostMicros:1000}],modelPolicy:{allowPublicEvidenceDisclosure:true,roles:[{role:'bot',vendor:'openai',model:'fixture-bot',maxInputBytes:8192,maxOutputTokens:128,estimatedMaxCostMicros:1000}]}};
 const researchText=JSON.stringify(researchManifest),researchAuth=authorizeResearch(researchText,{approvedPlanPin:admitManifest(researchText).planPin,approvePublicContact:true,approveEstimatedCost:true,approveModelDisclosure:true});
 let researchContacts=0;
 const researchBroker=createResearchModelBroker({authorization:researchAuth,credentials:{openai:'fixture-research-key'},exchangeFactory:()=>({close(){},async exchange(){researchContacts++;throw Error('lost research provider response');}})});
 const researchPacket={objective:researchManifest.objective,searchesCompleted:0,documentsAdmitted:0,passagesAdmitted:0,missingObjectiveTerms:[],attemptedQuestions:[]};
 await assert.rejects(boundary.perform({
  investigationId:investigation,operationId:pin(207),adapterId:'research-model',intentKind:'disclosure',dispatchMode:'explicit',
  intent:disclosure('researchCall',pin(307),'bounded research model fixture'),inspector:allowDisclosure
 },(_intent,active,markDispatch)=>researchBroker.consult('bot',researchPacket,{signal:active,beforeDispatch:markDispatch,operationId:op(7)})));
 assert.equal(researchContacts,1);assert.equal((await operationAuthority.status(pin(207))).state,'unknown');
 researchBroker.close();researchAuth.close();

 let mcpContacts=0;
 const mcpClient=createExternalReadMcp({url:'https://example.com/mcp',inspector:allowContact,beforeDispatch:async()=>{},fetchImpl:async()=>{mcpContacts++;throw Error('lost MCP response');}});
 await assert.rejects(boundary.perform({
  investigationId:investigation,operationId:pin(208),adapterId:'external-mcp',dispatchMode:'explicit',intent:contact('real-mcp-adapter'),inspector:allowContact
 },(_intent,_active,markDispatch)=>{
  const client=createExternalReadMcp({url:'https://example.com/mcp',inspector:allowContact,beforeDispatch:markDispatch,fetchImpl:async()=>{mcpContacts++;throw Error('lost MCP response');}});
  return client.listTools();
 }));
 assert.equal(mcpContacts,1);assert.equal((await operationAuthority.status(pin(208))).state,'unknown');
 void mcpClient;

 const timingFixture=JSON.parse(await readFile(new URL('../../../apps/sutra/src/fixtures/timing-source.json',import.meta.url),'utf8')),sourceCatalog=[timingFixture.source];
 let sourceContacts=0;
 await assert.rejects(boundary.perform({
  investigationId:investigation,operationId:pin(209),adapterId:'source-mcp',dispatchMode:'explicit',intent:contact('real-source-adapter'),inspector:allowContact
 },(_intent,_active,markDispatch)=>{
  const client=createSourceMcp({origin:'https://example.com',sources:sourceCatalog,inspector:allowContact,beforeDispatch:markDispatch,fetchImpl:async()=>{sourceContacts++;throw Error('lost source response');}});
  return client.callTool('search_lesson',{query:'timing'});
 }));
 assert.equal(sourceContacts,1);assert.equal((await operationAuthority.status(pin(209))).state,'unknown');

 let refusedContacts=0;
 await assert.rejects(boundary.perform({
  investigationId:investigation,operationId:pin(210),adapterId:'external-mcp',dispatchMode:'explicit',intent:contact('invalid-local-call'),inspector:allowContact
 },(_intent,_active,markDispatch)=>{
  const client=createExternalReadMcp({url:'https://example.com/mcp',inspector:allowContact,beforeDispatch:markDispatch,fetchImpl:async()=>{refusedContacts++;throw Error('must not contact');}});
  return client.callTool('not_approved',{});
 }));
 assert.equal(refusedContacts,0);assert.equal((await operationAuthority.status(pin(210))).state,'not_contacted');

 const version=pin(400),recoveryProfile='phase2-boundary/v1',events=[];
 const tasks=[{id:'first',kind:'compute',agentId:'local',dependsOn:[]},{id:'second',kind:'compute',agentId:'local',dependsOn:['first']}];
 const handlers={compute:{execute:({task,inputs})=>({versionDigest:version,kind:task.kind,decisionAuthority:'NONE',value:inputs.length?inputs[0].value.value+1:1}),admit:v=>v}};
 const paused=await runTaskGraph({
  tasks,handlers,runId:'phase2_before_rotation',version,executionOrigin:'deterministic',maxNewTasks:1,recoveryProfile,
  recoveryPrincipalPin:principalPin,recoveryAuthorityGeneration:1,sealArtifact:sealRoleArtifact,onExecutionEvent:e=>events.push(e)
 });
 const checkpoint=await createTaskRecoveryCheckpoint({result:paused,events,recoveryProfile});
 const rawRecovery=createPostgresRecoveryStore(pool,{encryptionKey:Buffer.alloc(32,41),maxArtifactsPerTenant:8});
 const boundRecovery=bindAuthenticatedRecoveryStore({store:rawRecovery,authenticator,handle:session});
 await boundRecovery.save(checkpoint);
 assert.equal((await rawRecovery.inspect(principal,checkpoint.pin)).authorityGeneration,1);

 let lateEffects=0;
 const late=boundary.perform({
  investigationId:investigation,operationId:pin(204),adapterId:'source-mcp',intent:contact('late-result'),inspector:allowContact,resourcePlan:resources(4)
 },async()=>{lateEffects++;await hostB.rotate();return {private:'late result'};});
 await assert.rejects(late,e=>['STALE_ANCHOR','AUTHORITY_BLOCKED','CONTACT_FAILED','CANCELLED'].includes(e.code));
 assert.equal(lateEffects,1);
 assert.equal((await operationAuthority.status(pin(204))).state,'settled','known remote completion remains recorded even when stale publication is denied');
 assert.equal(hostA.snapshot().mode,'blocked');
 const governed=resourceGovernance.snapshot();
 assert.equal(governed.inference.global.used.reservations,3,'denied consent must not reserve inference resources');
 assert.equal(governed.inference.states.unknown,1,'lost research response keeps one inference operation unknown');
 assert.equal(governed.research.documents,3);assert.equal(governed.disclosure.used.fields,3);
 assert.equal(Object.hasOwn(governed,'total'),false,'resource dimensions must never collapse into one score');
 await assert.rejects(boundRecovery.claim({pin:checkpoint.pin,version,recoveryProfile}),e=>e.code==='GENERATION');

 const nextView=hostB.snapshot().trustedView;
 const hostC=await openWitnessedAuthority({principalPin,witness,trustedView:nextView,now:clock});
 const session2=await authenticator.authenticate(signedEnvelope({privateKey:issuer.privateKey,keyId,issuer:issuerId,audience,...principal,generation:2,sessionId:'session-generation-2'}));
 const boundRecovery2=bindAuthenticatedRecoveryStore({store:rawRecovery,authenticator,handle:session2});
 await assert.rejects(boundRecovery2.claim({pin:checkpoint.pin,version,recoveryProfile}),e=>e.code==='AUTHORITY_GENERATION');
 assert.equal((await rawRecovery.inspect(principal,checkpoint.pin)).state,'available');

 const operationAuthority2=openOperationAuthority(pool,{namespace,principalPin,leaseMs:300000});
 const boundary2=createHostOperationBoundary({authenticator,session:session2,authority:hostC,operationAuthority:operationAuthority2,clock});
 let freshEffects=0;
 const fresh=await boundary2.perform({
  investigationId:investigation,operationId:pin(205),adapterId:'model-provider',intentKind:'disclosure',
  intent:disclosure('modelCall',pin(305),'fresh generation'),inspector:allowDisclosure
 },async()=>{freshEffects++;return 'fresh';});
 assert.equal(fresh,'fresh');assert.equal(freshEffects,1);

 assert.ok(states.some(e=>e.outcomeState==='refused'));
 assert.ok(states.some(e=>e.outcomeState==='outcome_unknown'));
 assert.ok(states.some(e=>e.outcomeState==='verified_complete'));
});
