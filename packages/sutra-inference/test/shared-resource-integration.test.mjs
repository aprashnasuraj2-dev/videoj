import test from 'node:test';import assert from 'node:assert/strict';
import {createSharedResourceAuthority} from '../shared-resource-authority.js';
import {createProviderWorkspace} from '../provider-workspace.js';
import {createProtocolWorkspace} from '../protocol-workspace.js';
import {admitManifest,authorizeResearch} from '../../sutra-research/research-session.js';
import {createResearchModelBroker} from '../../sutra-research/model-broker.js';

const local={maxCalls:8,maxInputBytes:100000,maxOutputTokens:4096,maxConcurrent:2};
const sharedLimits=(r,c,b,t,a)=>({maxReservations:r,maxCostMicros:c,maxInputBytes:b,maxOutputTokens:t,maxConcurrent:a});
const op=c=>'op_'+c.repeat(32),call=c=>'call_'+c.repeat(32);
let seed=1;
function authority(maxReservations=2,clock=()=>0){
 return createSharedResourceAuthority({
  globalLimits:sharedLimits(maxReservations,10000,500000,10000,2),
  providerPolicies:[
   {providerId:'openai',limits:sharedLimits(maxReservations,10000,500000,10000,2),defaultCostMicros:1000},
   {providerId:'anthropic',limits:sharedLimits(maxReservations,10000,500000,10000,2),defaultCostMicros:1000}
  ],
  investigationLimits:sharedLimits(maxReservations,10000,500000,10000,2),
  operationLimits:sharedLimits(1,5000,200000,4096,1),leaseTicks:1000,
  randomBytes:n=>new Uint8Array(n).fill(seed++),clock
 });
}
function manifest(){
 return {schema:'sutra-autonomous-research/v1',objective:'Compare battery storage costs',scope:{publicWeb:true,queryDisclosureAllowed:true,allowPrivateNetworks:false,allowAuthentication:false,allowExternalWrites:false,privateEvidenceDisclosureAllowed:false},budget:{maxSearches:4,maxDocuments:8,maxLinkDepth:1,maxDurationSeconds:60,maxDownloadBytes:8388608,maxCostMicros:50000,maxModelCalls:5},providers:[{id:'brave',estimatedMaxCostMicros:1000}],modelPolicy:{allowPublicEvidenceDisclosure:true,defaultModel:{vendor:'openai',model:'test-model',maxInputBytes:8192,maxOutputTokens:256,estimatedMaxCostMicros:1000}}};
}
function grant(){
 const raw=JSON.stringify(manifest()),planPin=admitManifest(raw).planPin;
 return {planPin,authorization:authorizeResearch(raw,{approvedPlanPin:planPin,approvePublicContact:true,approveEstimatedCost:true,approveModelDisclosure:true})};
}
const botInput={objective:'Compare battery storage costs',searchesCompleted:1,documentsAdmitted:0,passagesAdmitted:0,missingObjectiveTerms:[],attemptedQuestions:[]};
function protocol(shared,providerId='openai',exchange=async()=>({status:200,bodyText:JSON.stringify({choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:'provider ok'}}],usage:{completion_tokens:1}})})){
 const w=createProtocolWorkspace({connections:[{id:providerId,label:'Fixture',protocol:'openai-compatible-json',endpoint:'https://'+providerId+'.example/v1/chat/completions',transportClass:'hosted',models:['fixture-model']}],exchange,globalLimits:local,defaultProfileLimits:local,resourceAuthority:shared,randomBytes:n=>new Uint8Array(n).fill(seed++),clock:()=>0});
 return {w,profile:w.addProfile({providerId,label:'Fixture',credential:'fixture-credential-123'})};
}
test('provider workspace and research broker share global/provider/investigation reservations',async()=>{
 seed=1;const shared=authority(2),g=grant();let providerContacts=0,modelContacts=0;
 const {w,profile}=protocol(shared,'openai',async()=>{providerContacts++;return {status:200,bodyText:JSON.stringify({choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:'provider ok'}}],usage:{completion_tokens:1}})};});
 w.ensureInvestigation(g.planPin,local);
 await w.execute({handle:profile.handle,model:'fixture-model',inputBytes:1,maxOutputTokens:16,operation:{question:'one'}},{investigationVersion:g.planPin,invocationId:call('a')});
 const broker=createResearchModelBroker({authorization:g.authorization,credentials:{openai:'fixture-openai'},resourceAuthority:shared,exchangeFactory:()=>({close(){},async exchange(){modelContacts++;return {status:200,bodyText:JSON.stringify({choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:'{"queries":[]}'}}],usage:{completion_tokens:1},model:'test-model'})};}})});
 try{
  await broker.consult('bot',botInput,{operationId:op('b')});
  await assert.rejects(w.execute({handle:profile.handle,model:'fixture-model',inputBytes:1,maxOutputTokens:16,operation:{question:'three'}},{investigationVersion:g.planPin,invocationId:call('c')}),e=>e.code==='BUDGET');
  assert.equal(providerContacts,1);assert.equal(modelContacts,1);
  const s=shared.snapshot();assert.equal(s.global.used.reservations,2);assert.equal(s.global.used.active,0);assert.equal(s.states['settled-cost-unknown'],2);
 }finally{broker.close();g.authorization.close();}
});
test('unknown model dispatch blocks cross-recipient provider fallback for the same operation identity',async()=>{
 seed=1;const shared=authority(4),g=grant();let modelContacts=0,providerContacts=0;
 const broker=createResearchModelBroker({authorization:g.authorization,credentials:{openai:'fixture-openai'},resourceAuthority:shared,exchangeFactory:()=>({close(){},async exchange(){modelContacts++;throw Error('remote result lost');}})});
 try{
  await assert.rejects(broker.consult('bot',botInput,{operationId:op('d')}),/remote result lost/);
  const {w,profile}=protocol(shared,'anthropic',async()=>{providerContacts++;return {status:200,bodyText:'{}'};});w.ensureInvestigation(g.planPin,local);
  await assert.rejects(w.execute({handle:profile.handle,model:'fixture-model',inputBytes:1,maxOutputTokens:16,operation:{question:'fallback'}},{investigationVersion:g.planPin,invocationId:call('d')}),e=>e.code==='OUTCOME_UNKNOWN');
  assert.equal(modelContacts,1);assert.equal(providerContacts,0);
  const row=shared.snapshot().operations.find(x=>x.operationId===op('d'));assert.equal(row.terminalState,'unknown');assert.equal(row.used.reservations,1);
 }finally{broker.close();g.authorization.close();}
});

test('shared lease expires during asynchronous provider or research admission: neither may contact a recipient',async()=>{
 seed=1;let tick=0,contacts=0;const shared=authority(4,()=>tick),g=grant();
 const w=createProviderWorkspace({catalog:[{id:'openai',label:'Fixture',models:['fixture-model']}],globalLimits:local,defaultProfileLimits:local,resourceAuthority:shared,clock:()=>0,randomBytes:n=>new Uint8Array(n).fill(seed++),dispatchGuard:async()=>{tick=1000;return true;},transports:[{providerId:'openai',send:async()=>{contacts++;return {actualInputBytes:1,actualOutputTokens:1,value:{text:'unexpected'}};}}]});
 const p=w.addProfile({providerId:'openai',label:'Fixture',credential:'fixture-credential-123'});
 w.ensureInvestigation(g.planPin,local);
 await assert.rejects(w.execute({handle:p.handle,model:'fixture-model',inputBytes:1,maxOutputTokens:16,operation:{question:'expired'}},{investigationVersion:g.planPin,invocationId:call('a')}),e=>e.code==='RESOURCE_LEASE_INACTIVE');
 const broker=createResearchModelBroker({authorization:g.authorization,credentials:{openai:'fixture-openai'},resourceAuthority:shared,exchangeFactory:()=>({close(){},async exchange(){contacts++;throw Error('must not contact');}})});
 try{
  await assert.rejects(broker.consult('bot',botInput,{operationId:op('b'),beforeDispatch:async()=>{tick=2000;}}),e=>e.code==='MODEL_RESOURCE_LEASE_INACTIVE');
  assert.equal(contacts,0);assert.equal(shared.snapshot().global.used.reservations,2);assert.equal(shared.snapshot().global.used.active,0);assert.equal(shared.snapshot().states['refused-before-effect'],2);
 }finally{broker.close();g.authorization.close();}
});
