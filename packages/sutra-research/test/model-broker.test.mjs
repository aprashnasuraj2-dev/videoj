import test from 'node:test';
import assert from 'node:assert/strict';
import {admitManifest,authorizeResearch} from '../research-session.js';
import {createResearchModelBroker} from '../model-broker.js';
export function modelManifest(){
 return {schema:'sutra-autonomous-research/v1',objective:'Compare battery storage costs',scope:{publicWeb:true,queryDisclosureAllowed:true,allowPrivateNetworks:false,allowAuthentication:false,allowExternalWrites:false,privateEvidenceDisclosureAllowed:false},budget:{maxSearches:4,maxDocuments:8,maxLinkDepth:1,maxDurationSeconds:60,maxDownloadBytes:8388608,maxCostMicros:50000,maxModelCalls:5},providers:[{id:'brave',estimatedMaxCostMicros:1000}],modelPolicy:{allowPublicEvidenceDisclosure:true,roles:[{role:'bot',vendor:'openai',model:'test-bot',maxInputBytes:8192,maxOutputTokens:256,estimatedMaxCostMicros:1000},{role:'orb',vendor:'openai',model:'test-orb',maxInputBytes:16384,maxOutputTokens:1024,estimatedMaxCostMicros:2000},{role:'spark',vendor:'anthropic',model:'test-spark',maxInputBytes:16384,maxOutputTokens:1024,estimatedMaxCostMicros:2000}]}};
}
export function grant(p=modelManifest(),extra={}){const raw=JSON.stringify(p);return authorizeResearch(raw,{approvedPlanPin:admitManifest(raw).planPin,approvePublicContact:true,approveEstimatedCost:true,approveModelDisclosure:true,...extra});}
test('model routes are manifest-pinned and require explicit disclosure; same model is permitted and labeled self-review',()=>{
 assert.throws(()=>grant(modelManifest(),{approveModelDisclosure:false}),/MODEL_DISCLOSURE_APPROVAL/);
 const p=modelManifest();p.modelPolicy.roles[2]={...p.modelPolicy.roles[1],role:'spark'};const a=grant(p);try{assert.equal(a.plan.modelPolicy.reviewMode,'same_configured_model_self_review');}finally{a.close();}
 assert.throws(()=>grant(modelManifest(),{resumeText:'x',resumePin:'x'}),/MODEL_RESUME_UNSUPPORTED/);
});
test('model broker reserves before dispatch, uses official routes, rejects arbitrary tool replies',async()=>{
 const a=grant(),requests=[];let bad=false;
 const broker=createResearchModelBroker({authorization:a,credentials:{openai:'fixture-openai',anthropic:'fixture-anthropic'},exchangeFactory:({routes})=>{assert.equal(routes.length,2);return {close(){},async exchange(req){requests.push(req);assert.equal(a.usage().modelCalls,requests.length);return {status:200,bodyText:JSON.stringify({choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:'{"queries":[]}',...(bad?{tool_calls:[{}]}:{})}}],usage:{completion_tokens:6},model:'reported-fixture-model'})};}};}});
 try{
  const input={objective:'Compare battery storage costs',searchesCompleted:1,documentsAdmitted:0,passagesAdmitted:0,missingObjectiveTerms:[],attemptedQuestions:[]};
  const r=await broker.consult('bot',input,{beforeDispatch:async()=>assert.equal(requests.length,0)});
  assert.equal(r.receipt.vendor,'openai');assert.equal(r.receipt.reportedModel,'reported-fixture-model');assert.ok(!JSON.stringify(r).includes('fixture-openai'));assert.equal(requests[0].endpoint,'https://api.openai.com/v1/chat/completions');
  await assert.rejects(broker.consult('bot',{...input,evidence:['unapproved']}),/MODEL_PACKET/);
  bad=true;await assert.rejects(broker.consult('bot',input),/MODEL_RESPONSE/);
  await assert.rejects(broker.consult('bot',{objective:'password=private'}),/MODEL_SENSITIVE/);assert.equal(requests.length,2);
  await broker.consult('bot',input).catch(()=>{});await assert.rejects(broker.consult('bot',input),/MODEL_BUDGET_EXHAUSTED/);assert.equal(requests.length,3);assert.equal(a.usage().reservedCostMicros,3000);
 }finally{broker.close();a.close();}
});

const escapedCanary='escaped'+String.fromCharCode(34,92)+'canary';
const emptyBot=objective=>({objective,searchesCompleted:0,documentsAdmitted:0,passagesAdmitted:0,missingObjectiveTerms:[],attemptedQuestions:[]});
test('escaped credential in approved objective refuses before reservation and contact',async()=>{
 const p=modelManifest();p.objective='Compare storage '+escapedCanary;
 const a=grant(p);let contacts=0;
 const b=createResearchModelBroker({authorization:a,credentials:{openai:escapedCanary,anthropic:'fixture-anthropic'},exchangeFactory:()=>({close(){},async exchange(){contacts++;throw Error('unexpected contact');}})});
 try{
  await assert.rejects(b.consult('bot',emptyBot(p.objective)),e=>e.code==='MODEL_SENSITIVE'&&!e.message.includes(escapedCanary));
  assert.equal(contacts,0);assert.equal(a.usage().modelCalls,0);
 }finally{b.close();a.close();}
});
test('decoded response keys and values cannot publish escaped cross-vendor credentials',async()=>{
 const a=grant();let contacts=0;
 const b=createResearchModelBroker({authorization:a,credentials:{openai:'fixture-openai',anthropic:escapedCanary},exchangeFactory:()=>({close(){},async exchange(){
  contacts++;
  const value=contacts===1?{queries:[{suffix:escapedCanary,questionId:'primary'}]}:{[escapedCanary]:[]};
  return {status:200,bodyText:JSON.stringify({choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:JSON.stringify(value)}}],usage:{completion_tokens:6},model:'reported-fixture-model'})};
 }})});
 try{
  for(let i=0;i<2;i++)await assert.rejects(b.consult('bot',emptyBot('Compare battery storage costs')),e=>e.code==='MODEL_SENSITIVE'&&!e.message.includes(escapedCanary));
  assert.equal(contacts,2);assert.equal(a.usage().modelCalls,2);assert.equal(a.usage().reservedCostMicros,2000);
 }finally{b.close();a.close();}
});
test('model metadata matching a credential cannot be dispatched',async()=>{
 const a=grant();let contacts=0;
 const b=createResearchModelBroker({authorization:a,credentials:{openai:'test-bot',anthropic:'fixture-anthropic'},exchangeFactory:()=>({close(){},async exchange(){contacts++;throw Error('unexpected contact');}})});
 try{
  await assert.rejects(b.consult('bot',emptyBot('Compare battery storage costs')),e=>e.code==='MODEL_SENSITIVE'&&!e.message.includes('test-bot'));
  assert.equal(contacts,0);assert.equal(a.usage().modelCalls,0);
 }finally{b.close();a.close();}
});

test('wire disclosure is validated even if a non-enumerable serialization hook changes the admitted object',async()=>{
 const a=grant();let contacts=0;
 const b=createResearchModelBroker({authorization:a,credentials:{openai:'fixture-openai',anthropic:'fixture-anthropic'},exchangeFactory:()=>({close(){},async exchange(){contacts++;throw Error('unexpected contact');}})});
 try{
  const packet=emptyBot('Compare battery storage costs');
  Object.defineProperty(packet,'toJSON',{value:()=>({...packet,evidence:['not approved for bot']})});
  await assert.rejects(b.consult('bot',packet),e=>e.code==='MODEL_PACKET');
  assert.equal(contacts,0);assert.equal(a.usage().modelCalls,0);
  Object.defineProperty(packet,'fault',{enumerable:true,get(){throw Error('fixture-openai');}});
  await assert.rejects(b.consult('bot',packet),e=>e.code==='MODEL_PACKET'&&!e.message.includes('fixture-openai'));
  assert.equal(contacts,0);assert.equal(a.usage().modelCalls,0);
 }finally{b.close();a.close();}
});
