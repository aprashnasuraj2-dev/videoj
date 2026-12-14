import test from 'node:test';import assert from 'node:assert/strict';
import {planConsumerQualification,admitConsumerPlan,admitConsumerRequest,verifyConsumerObservation,verifyConsumerUsage,admitQualificationCredential,SYNTHETIC_TASK} from '../../consumer-provider-plan.mjs';
const base={revision:'a'.repeat(40),inventoryDigest:'b'.repeat(64),provider:'nvidia',model:'fixture/model',costMode:'approved_credits_or_cost',authorizationRef:'owner-fixture'};
test('exact V3 provider plan supports NVIDIA/Groq/OpenRouter without automatic fallback',()=>{
 for(const provider of ['nvidia','groq','openrouter','gemini','otari','otari_eu']){const p=planConsumerQualification({...base,provider});assert.equal(p.plan.maxCalls,6);assert.equal(p.plan.maxRequestedOutputTokens,2688);assert.equal(p.plan.automaticFallback,false);assert.equal(p.plan.streamUsageRequested,['openrouter','nvidia'].includes(provider));assert.equal(admitConsumerPlan(p,{pin:p.planPin,approveContact:true,approveCost:true}),p.plan);assert.throws(()=>admitConsumerPlan(p,{pin:p.planPin,approveContact:true}));}
 for(const patch of [{provider:'custom'},{model:'openrouter/free'},{costMode:'verified_free_only'},{revision:'bad'}])assert.throws(()=>planConsumerQualification({...base,...patch}));
 assert.doesNotThrow(()=>planConsumerQualification({...base,provider:'openrouter',model:'fixture/model:free',costMode:'verified_free_only'}));
});
test('transport request ceilings and explicit stages are checked',()=>{
 const {plan}=planConsumerQualification(base),body={model:plan.model,stream:true,max_tokens:512,messages:[{role:'user',content:SYNTHETIC_TASK}],stream_options:{include_usage:true},chat_template_kwargs:{enable_thinking:false}};
 assert.equal(admitConsumerRequest({plan,stage:'task',stageCalls:0,body,bytes:100}),true);
 for(const patch of [{stage:'initial'},{stageCalls:5},{bytes:65537},{body:{...body,max_tokens:513}},{body:{...body,model:'other'}},{body:{...body,stream:false}}])assert.equal(admitConsumerRequest({plan,stage:'task',stageCalls:0,body,bytes:100,...patch}),false);
});
test('probe wire forces the exact synthetic tool and mirrors NVIDIA production options',()=>{
 const {plan}=planConsumerQualification(base),body={model:plan.model,stream:true,max_tokens:128,messages:[{role:'user',content:'For this capability test, call the supplied check tool exactly once with value ready. Do not answer in prose.'}],tools:[{type:'function',function:{name:'check',parameters:{type:'object'}}}],tool_choice:{type:'function',function:{name:'check'}},stream_options:{include_usage:true},chat_template_kwargs:{enable_thinking:false}};
 const args={plan,stage:'probe',stageCalls:0,body,bytes:300};assert.equal(admitConsumerRequest(args),true);
 for(const bad of [{...body,tool_choice:'auto'},{...body,tool_choice:{type:'function',function:{name:'other'}}},{...body,chat_template_kwargs:{enable_thinking:true}},{...body,stream_options:undefined}])assert.equal(admitConsumerRequest({...args,body:bad}),false);
});

test('success requires real observed delegation, workspace read, exact graph pins and call reconciliation',()=>{
 const m='a'.repeat(64),d='b'.repeat(64),record={profile:'sutra-execution-record/v1',authority:'browser-observed-metadata-only',mode:'byok',publication:{network:'consumer',front:'planner',digests:{manifest:m,definition:d}},counts:{agentInvocations:2,logicalModelCalls:4,observedToolInvocations:2},completedSpecialists:[],publicWorkspaceRead:true,publicMcpRead:null,exactLocalDecisionRead:false};
 const input={record,manifestDigest:m,definitionDigest:d,taskCalls:4};
 assert.equal(verifyConsumerObservation(input).publicWorkspaceRead,true);
 for(const patch of [{taskCalls:3},{manifestDigest:d},{record:{...record,publicWorkspaceRead:false}},{record:{...record,counts:{...record.counts,agentInvocations:1}}}])assert.throws(()=>verifyConsumerObservation({...input,...patch}));
});

test('OpenRouter qualification pins its requested usage option and refuses wire drift',()=>{
 const {plan}=planConsumerQualification({...base,provider:'openrouter',model:'fixture/model:free',costMode:'verified_free_only'});
 const body={model:plan.model,stream:true,max_tokens:512,messages:[{role:'user',content:SYNTHETIC_TASK}],stream_options:{include_usage:true}};
 const input={plan,stage:'task',stageCalls:0,body,bytes:100};
 assert.equal(admitConsumerRequest(input),true);
 for(const stream_options of [undefined,{include_usage:false},{include_usage:true,other:true}])assert.equal(admitConsumerRequest({...input,body:{...body,stream_options}}),false);
});

test('approved synthetic task rejects extra wire options and unreviewed tools',()=>{
 const {plan}=planConsumerQualification(base),body={model:plan.model,stream:true,max_tokens:512,messages:[{role:'user',content:SYNTHETIC_TASK}],stream_options:{include_usage:true},chat_template_kwargs:{enable_thinking:false}};
 const args={plan,stage:'task',stageCalls:0,body,bytes:300};
 for(const b of [{...body,plugins:[]},{...body,messages:[{role:'user',content:'unapproved'}]},{...body,tools:[{type:'function',function:{name:'write'}}],tool_choice:'auto'},{...body,tools:[{type:'server_tool',function:{name:'analyst'}}],tool_choice:'auto'}])assert.equal(admitConsumerRequest({...args,body:b}),false);
});
test('qualification usage reconciles exact actual calls but does not invent missing usage or currency cost',()=>{
 const {plan}=planConsumerQualification(base),usage={authority:'provider-reported-partial-not-billing',reservations:5,dispatched:5,active:0,completed:5,notDispatched:0,unknownOutcome:0,reportedCalls:5,missingUsage:0,promptTokens:30,completionTokens:20,totalTokens:50,outputCeilingExceeded:0,reservedOutputTokens:2176};
 const observation={profile:'sutra-account-observation/v1',provider:plan.provider,model:plan.model,reportedModel:plan.model,toolEvidence:'passed',usage};
 const args={observation,plan,probeCalls:1,taskCalls:4};
 const r=verifyConsumerUsage(args);assert.equal(r.usageComplete,true);assert.equal(r.missingUsage,0);assert.equal(r.totalTokens,50);assert.equal(Object.hasOwn(r,'cost'),false);
 for(const patch of [{totalTokens:51},{unknownOutcome:1},{reportedCalls:4,missingUsage:1},{outputCeilingExceeded:1},{reservedOutputTokens:512}])assert.throws(()=>verifyConsumerUsage({...args,observation:{...observation,usage:{...usage,...patch}}}),/USAGE_OBSERVATION/);
});

test('explicit direct credential qualification refuses serialized configurations and wrong Otari region',()=>{
 const args={model:'fixture/model',authorizationRef:'owner-fixture'};
 assert.equal(admitQualificationCredential({...args,provider:'gemini',key:'FIXTURE_GEMINI_KEY'}),'FIXTURE_GEMINI_KEY');
 assert.equal(admitQualificationCredential({...args,provider:'otari_eu',key:'otk_v1_eu_FIXTURE'}),'otk_v1_eu_FIXTURE');
 assert.equal(admitQualificationCredential({...args,provider:'otari',key:'otk_v1_global_FIXTURE'}),'otk_v1_global_FIXTURE');
 for(const [provider,key] of [['otari','code-not-an-inference-key'],['otari_eu','otk_v1_global_FIXTURE'],['otari','otk_v1_eu_FIXTURE'],['gemini','{"implementation":"code"}'],['groq','abc defgh'],['nvidia','fixture/model']]){
  assert.throws(()=>admitQualificationCredential({...args,provider,key}),/CREDENTIAL_REQUIRED|OTARI_INFERENCE_CREDENTIAL_REQUIRED/);
 }
});
test('provider plan pins correct Gemini and Otari destinations without credentials',()=>{
 for(const [provider,endpoint] of [['gemini','https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'],['otari','https://api.otari.ai/api/v1/chat/completions'],['otari_eu','https://eu.api.otari.ai/api/v1/chat/completions']]){
  const p=planConsumerQualification({...base,provider});assert.equal(p.plan.endpoint,endpoint);assert.throws(()=>planConsumerQualification({...base,provider,costMode:'verified_free_only'}),/FREE_ROUTE_UNQUALIFIED/);
 }
});
