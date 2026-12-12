import test from 'node:test';import assert from 'node:assert/strict';
import {planConsumerQualification,admitConsumerPlan,admitConsumerRequest,verifyConsumerObservation,verifyConsumerUsage,SYNTHETIC_TASK} from '../../consumer-provider-plan.mjs';
const base={revision:'a'.repeat(40),inventoryDigest:'b'.repeat(64),provider:'nvidia',model:'fixture/model',costMode:'approved_credits_or_cost',authorizationRef:'owner-fixture'};
test('exact V3 provider plan supports NVIDIA/Groq/OpenRouter without automatic fallback',()=>{
 for(const provider of ['nvidia','groq','openrouter','otari','otari_eu']){const p=planConsumerQualification({...base,provider});assert.equal(p.plan.maxCalls,6);assert.equal(p.plan.maxRequestedOutputTokens,2688);assert.equal(p.plan.automaticFallback,false);assert.equal(p.plan.streamUsageRequested,provider==='openrouter');assert.equal(admitConsumerPlan(p,{pin:p.planPin,approveContact:true,approveCost:true}),p.plan);assert.throws(()=>admitConsumerPlan(p,{pin:p.planPin,approveContact:true}));}
 for(const patch of [{provider:'custom'},{model:'openrouter/free'},{costMode:'verified_free_only'},{revision:'bad'}])assert.throws(()=>planConsumerQualification({...base,...patch}));
 assert.doesNotThrow(()=>planConsumerQualification({...base,provider:'openrouter',model:'fixture/model:free',costMode:'verified_free_only'}));
});
test('transport request ceilings and explicit stages are checked',()=>{
 const {plan}=planConsumerQualification(base),body={model:plan.model,stream:true,max_tokens:512,messages:[{role:'user',content:SYNTHETIC_TASK}]};
 assert.equal(admitConsumerRequest({plan,stage:'task',stageCalls:0,body,bytes:100}),true);
 for(const patch of [{stage:'initial'},{stageCalls:5},{bytes:65537},{body:{...body,max_tokens:513}},{body:{...body,model:'other'}},{body:{...body,stream:false}}])assert.equal(admitConsumerRequest({plan,stage:'task',stageCalls:0,body,bytes:100,...patch}),false);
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
 const {plan}=planConsumerQualification(base),body={model:plan.model,stream:true,max_tokens:512,messages:[{role:'user',content:SYNTHETIC_TASK}]};
 const args={plan,stage:'task',stageCalls:0,body,bytes:300};
 for(const b of [{...body,plugins:[]},{...body,messages:[{role:'user',content:'unapproved'}]},{...body,tools:[{type:'function',function:{name:'write'}}],tool_choice:'auto'},{...body,tools:[{type:'server_tool',function:{name:'analyst'}}],tool_choice:'auto'}])assert.equal(admitConsumerRequest({...args,body:b}),false);
});
test('qualification usage reconciles exact actual calls but does not invent missing usage or currency cost',()=>{
 const {plan}=planConsumerQualification(base),usage={authority:'provider-reported-partial-not-billing',reservations:5,dispatched:5,active:0,completed:5,notDispatched:0,unknownOutcome:0,reportedCalls:4,missingUsage:1,promptTokens:30,completionTokens:20,totalTokens:50,outputCeilingExceeded:0,reservedOutputTokens:2176};
 const observation={profile:'sutra-account-observation/v1',provider:plan.provider,model:plan.model,reportedModel:plan.model,toolEvidence:'passed',usage};
 const args={observation,plan,probeCalls:1,taskCalls:4};
 const r=verifyConsumerUsage(args);assert.equal(r.usageComplete,false);assert.equal(r.missingUsage,1);assert.equal(r.totalTokens,50);assert.equal(Object.hasOwn(r,'cost'),false);
 for(const patch of [{totalTokens:51},{unknownOutcome:1},{reportedCalls:5},{outputCeilingExceeded:1},{reservedOutputTokens:512}])assert.throws(()=>verifyConsumerUsage({...args,observation:{...observation,usage:{...usage,...patch}}}),/USAGE_OBSERVATION/);
});
