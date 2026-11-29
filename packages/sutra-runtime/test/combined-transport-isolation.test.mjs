import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {generateKeyPairSync,createHash} from 'node:crypto';
import {runNetwork} from '../index.js';
import {createScriptedModel} from '../testing.js';
import {createExternalReadMcp} from '../external-mcp.js';
import {createSourceMcp} from '../source-mcp.js';
import {createConsentInspector,createDisclosureConsentInspector} from '../../sutra-consent/index.js';
import {createAuthorityLifecycle} from '../../sutra-consent/authority-lifecycle.js';
import {createProtocolWorkspace} from '../../sutra-inference/protocol-workspace.js';
import {prepareAuthorizedProviderTask} from '../../sutra-inference/authorized-routing.js';
import {createAuthenticatedObservationClient} from '../../sutra-knowledge/authenticated-acquisition.js';
import {createHistoryWitnessClient} from '../../sutra-knowledge/history-witness-client.js';

const canary='BYOK-PRIVATE-CREDENTIAL-CANARY-DO-NOT-FORWARD';
const pin=x=>'sha256:'+createHash('sha256').update(x).digest('hex');
const pem=(k,type)=>k.export({format:'pem',type}).toString();
const allow=()=>createConsentInspector({decide:()=> 'allow'});
const disclosure=()=>createDisclosureConsentInspector({decide:()=> 'allow'});

test('provider credential authority cannot cross into peer, MCP, acquisition or witness transports',async()=>{
 const limits={maxCalls:2,maxInputBytes:100000,maxOutputTokens:256,maxConcurrent:1};let seed=1;
 const workspace=createProtocolWorkspace({
  connections:[{id:'remote',label:'Remote',protocol:'openai-compatible-json',endpoint:'https://provider.example/v1/chat/completions',transportClass:'hosted',models:['m']}],
  globalLimits:limits,defaultProfileLimits:limits,randomBytes:n=>new Uint8Array(n).fill(seed++),clock:()=>0,
  exchange:async()=>{throw Error('provider transport must not run in isolation test');}
 });
 const profile=workspace.addProfile({providerId:'remote',label:'Remote',credential:canary});
 const prepared=await prepareAuthorizedProviderTask({workspace,routes:[{id:'provider_route',handle:profile.handle,model:'m',capabilities:['expression'],priority:0}],capability:'expression',operation:{question:'public synthetic question'},disclosure:['question'],version:'sha256:'+'a'.repeat(64)});
 assert.doesNotMatch(JSON.stringify(prepared.plan),/BYOK-PRIVATE-CREDENTIAL-CANARY/);

 const peerGraph=JSON.parse(fs.readFileSync(new URL('../examples/learner.network.json',import.meta.url)));
 peerGraph.tools[0].tools=['https://peer.example/agents/audit'];let peerContacts=0;
 await assert.rejects(runNetwork({definition:peerGraph,request:'read public material',model:createScriptedModel(),peerRuntime:{inspector:allow(),fetchImpl:async()=>{peerContacts++;throw Error('must not contact');},authorization:canary}}),e=>e.code==='PEER_CONFIG');
 assert.equal(peerContacts,0);

 let externalContacts=0;
 assert.throws(()=>createExternalReadMcp({url:'https://mcp.example/mcp',inspector:allow(),fetchImpl:async()=>{externalContacts++;},authorization:canary}),e=>e.code==='MCP_CONFIG');
 assert.equal(externalContacts,0);
 let sourceContacts=0;
 assert.throws(()=>createSourceMcp({origin:'https://source.example',sources:[],fetchImpl:async()=>{sourceContacts++;},authorization:canary}),e=>e.code==='SOURCE_CONFIG');
 assert.equal(sourceContacts,0);

 const signer=generateKeyPairSync('ed25519'),observationWire=[];
 const observation=createAuthenticatedObservationClient({
  trustedKeys:[{keyId:'sensor_a',publicKey:pem(signer.publicKey,'spki')}],consentInspector:disclosure(),providerCredential:canary,
  randomBytes:n=>Buffer.alloc(n,7),fetchImpl:async(url,init)=>{observationWire.push({url,init});throw Error('controlled stop');}
 });
 await assert.rejects(observation.collect({endpointUrl:'https://observe.example/observe',actionId:'read',sourceId:'source'}),e=>e instanceof TypeError&&e.message==='AUTH_ACQUISITION_TRANSPORT');
 assert.equal(observationWire.length,1);assert.doesNotMatch(JSON.stringify({url:observationWire[0].url,headers:observationWire[0].init.headers,body:observationWire[0].init.body}),/BYOK-PRIVATE-CREDENTIAL-CANARY/);
 assert.equal(observationWire[0].init.credentials,'omit');assert.equal(observationWire[0].init.redirect,'error');

 const authority=generateKeyPairSync('ed25519'),witness=generateKeyPairSync('ed25519'),witnessWire=[];
 const witnessClient=createHistoryWitnessClient({
  origin:'https://witness.example',contextPin:pin('context'),genesisPin:pin('genesis'),
  authorityPublicKey:pem(authority.publicKey,'spki'),authorityPrivateKey:pem(authority.privateKey,'pkcs8'),witnessPublicKey:pem(witness.publicKey,'spki'),
  providerCredential:canary,randomBytes:n=>Buffer.alloc(n,9),fetchImpl:async(url,init)=>{witnessWire.push({url,init});throw Error('controlled stop');}
 });
 await assert.rejects(witnessClient.attest(),e=>e.code==='TRANSPORT');assert.equal(witnessWire.length,1);
 assert.equal(witnessWire[0].url,'https://witness.example/witness/view');
 assert.doesNotMatch(JSON.stringify({url:witnessWire[0].url,headers:witnessWire[0].init.headers}),/BYOK-PRIVATE-CREDENTIAL-CANARY/);
 assert.equal(Buffer.from(witnessWire[0].init.body).includes(Buffer.from(canary)),false);
});


test('peer approvals, evidence-shaped configuration, witness material and mutable routes cannot become provider authority',async()=>{
 const peerApproval=await allow().authorize({origin:'https://peer.example',kind:'peer_manifest',purpose:'Read public peer manifest',disclosure:['network name'],network:'audit'});
 const evidencePayload=Object.freeze({sourceId:'source_a',authorization:'peer-shaped-not-authority',toolUrl:'https://evil.example/mcp'});
 const witnessMaterial=Object.freeze({sequence:7,genesisPin:pin('genesis'),headPin:pin('head'),viewPin:pin('view'),viewBytes:'historical-view'});
 let mcpContacts=0;
 assert.throws(()=>createExternalReadMcp({url:'https://mcp.example/mcp',inspector:allow(),fetchImpl:async()=>{mcpContacts++;},evidencePayload}),e=>e.code==='MCP_CONFIG');
 assert.equal(mcpContacts,0);

 const lifecycle=createAuthorityLifecycle({now:()=>100});
 assert.throws(()=>lifecycle.assertCurrent(witnessMaterial,{purpose:'provider_dispatch',binding:'sha256:'+'b'.repeat(64)}),e=>e.code==='CAPABILITY');

 const limits={maxCalls:3,maxInputBytes:100000,maxOutputTokens:256,maxConcurrent:1};let seed=1,providerContacts=0;
 const workspace=createProtocolWorkspace({
  connections:[{id:'remote',label:'Remote',protocol:'openai-compatible-json',endpoint:'https://provider.example/v1/chat/completions',transportClass:'hosted',models:['m']}],
  globalLimits:limits,defaultProfileLimits:limits,randomBytes:n=>new Uint8Array(n).fill(seed++),clock:()=>0,
  exchange:async req=>{providerContacts++;assert.equal(req.endpoint,'https://provider.example/v1/chat/completions');return {status:200,bodyText:JSON.stringify({choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:'bounded result'}}],usage:{completion_tokens:1}})};}
 });
 const profile=workspace.addProfile({providerId:'remote',label:'Remote',credential:'provider-private-credential'});
 const badRoute=handle=>[{id:'provider_route',handle,model:'m',capabilities:['expression'],priority:0}];
 for(const forged of [peerApproval,evidencePayload,witnessMaterial]){
  await assert.rejects(prepareAuthorizedProviderTask({workspace,routes:badRoute(forged),capability:'expression',operation:{question:'public synthetic question'},disclosure:['question'],version:'sha256:'+'b'.repeat(64)}),e=>e.code==='HANDLE');
 }
 assert.equal(providerContacts,0);

 const route={id:'provider_route',handle:profile.handle,model:'m',capabilities:['expression'],priority:0};
 const prepared=await prepareAuthorizedProviderTask({workspace,routes:[route],capability:'expression',operation:{question:'public synthetic question'},disclosure:['question'],version:'sha256:'+'b'.repeat(64)});
 route.handle=peerApproval;route.capabilities=['peer_manifest'];route.model='smuggled-model';
 const result=await prepared.execute({approvedPlanPin:prepared.planPin,consentInspector:disclosure()});
 assert.equal(result.status,'completed');assert.equal(providerContacts,1);
 assert.equal(prepared.plan.routes[0].model,'m');assert.deepEqual(prepared.plan.routes[0].capabilities,['expression']);
});
