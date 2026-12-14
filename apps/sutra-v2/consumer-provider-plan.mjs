// V3 owner-reviewed, exact-artifact qualification plan. No network or credentials.
import {createHash} from 'node:crypto';
import {providers} from '../../packages/sutra-inference/byok-accounts.js';
export const sha=b=>createHash('sha256').update(b).digest('hex');
const fail=code=>{throw Object.assign(Error(code),{code});};
const supported=new Set(['nvidia','groq','openrouter','gemini','otari','otari_eu']);
export const SYNTHETIC_TASK='Explain which agents are available on this public SUTRA workspace and how a community library could use them to plan volunteer training. First call website_read_workspace for the actual public agent names, then ask analyst or critic to review the plan, and synthesize a concise practical answer.';
export function planConsumerQualification({revision,inventoryDigest,provider,model,costMode,authorizationRef}={}){
 if(!/^[a-f0-9]{40}$/.test(revision??'')||!/^[a-f0-9]{64}$/.test(inventoryDigest??''))fail('BUILD_IDENTITY');
 if(!supported.has(provider)||typeof model!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/.test(model)||['mock-1','openrouter/free','openrouter/auto'].includes(model))fail('EXACT_ROUTE_REQUIRED');
 if(!['verified_free_only','approved_credits_or_cost'].includes(costMode)||typeof authorizationRef!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_.-]{2,79}$/.test(authorizationRef))fail('COST_APPROVAL_REQUIRED');
 // Exact free suffix is a prerequisite, not evidence of zero billing.
 if(costMode==='verified_free_only'&&(provider!=='openrouter'||!model.endsWith(':free')))fail('FREE_ROUTE_UNQUALIFIED');
 const baseUrl=providers[provider].base;
 const plan={profile:'sutra-v3-consumer-provider-plan/v1',revision,inventoryDigest,provider,model,endpoint:baseUrl+'/chat/completions',baseUrl,costMode,authorizationRef,stream:true,streamUsageRequested:['openrouter','nvidia'].includes(provider),probe:{maxCalls:1,maxOutputTokens:128},task:{maxCalls:5,maxOutputTokens:512},maxCalls:6,maxRequestedOutputTokens:2688,maxRequestBytes:65536,retries:0,automaticFallback:false,disclosure:'One synthetic capability probe and one synthetic general task using public same-origin publication data. No visitor data, peer or external MCP contacts.',qualification:'Owner must separately verify terms, credential ownership, exact model availability and cost/credit constraints. No billing guarantee.'};
 return {plan,planPin:sha(JSON.stringify(plan))};
}
export function admitConsumerPlan(preview,{pin,approveContact,approveCost}={}){
 if(!preview?.plan||pin!==preview.planPin||sha(JSON.stringify(preview.plan))!==pin||approveContact!==true||approveCost!==true)fail('PLAN_APPROVAL_REQUIRED');
 return preview.plan;
}
export function admitConsumerRequest({plan,stage,stageCalls,body,bytes}){
 const bound=stage==='probe'?plan.probe:stage==='task'?plan.task:null;
 if(!bound||!Number.isSafeInteger(stageCalls)||stageCalls<0||stageCalls>=bound.maxCalls||!Number.isSafeInteger(bytes)||bytes<1||bytes>plan.maxRequestBytes||!body||body.model!==plan.model||body.stream!==true||body.max_tokens!==bound.maxOutputTokens||!Array.isArray(body.messages)||!body.messages.length||body.messages.length>64)return false;
 if(Object.keys(body).some(k=>!['model','messages','stream','max_tokens','tools','tool_choice','stream_options','chat_template_kwargs'].includes(k)))return false;
 const offered=body.tools??[];
 if(!Array.isArray(offered)||offered.length>3||offered.some(t=>t?.type!=='function'||typeof t.function?.name!=='string')||new Set(offered.map(t=>t.function.name)).size!==offered.length||!offered.length&&body.tool_choice!==undefined)return false;
 const named=body.tool_choice&&typeof body.tool_choice==='object'&&!Array.isArray(body.tool_choice)&&Object.keys(body.tool_choice).length===2&&body.tool_choice.type==='function'&&body.tool_choice.function&&typeof body.tool_choice.function==='object'&&!Array.isArray(body.tool_choice.function)&&Object.keys(body.tool_choice.function).length===1&&typeof body.tool_choice.function.name==='string';
 if(offered.length&&(stage==='probe'?(!named||body.tool_choice.function.name!=='check'||offered.length!==1||offered[0].function.name!=='check'):body.tool_choice!=='auto'))return false;
 if(plan.streamUsageRequested?(body.stream_options?.include_usage!==true||Object.keys(body.stream_options).length!==1):body.stream_options!==undefined)return false;
 if(plan.provider==='nvidia'?(body.chat_template_kwargs?.enable_thinking!==false||Object.keys(body.chat_template_kwargs).length!==1):body.chat_template_kwargs!==undefined)return false;
 if(stage==='probe')return body.messages.length===1&&body.messages[0]?.role==='user'&&body.messages[0]?.content==='For this capability test, call the supplied check tool exactly once with value ready. Do not answer in prose.';
 return offered.every(t=>['analyst','critic','website_read_workspace'].includes(t.function.name))&&body.messages.some(m=>m?.role==='user'&&typeof m.content==='string')&&body.messages.every(m=>m&&['system','user','assistant','tool'].includes(m.role))&&(stageCalls!==0||body.messages.some(m=>m?.role==='user'&&m.content===SYNTHETIC_TASK));
}
export function verifyConsumerObservation({record,manifestDigest,definitionDigest,taskCalls}){
 if(record?.profile!=='sutra-execution-record/v1'||record.authority!=='browser-observed-metadata-only'||record.mode!=='byok'||record.publication?.network!=='consumer'||record.publication?.front!=='planner'||record.publication.digests?.manifest!==manifestDigest||record.publication.digests?.definition!==definitionDigest||record.publicWorkspaceRead!==true||record.publicMcpRead!==null||record.exactLocalDecisionRead!==false||!Array.isArray(record.completedSpecialists)||record.completedSpecialists.length!==0||!Number.isSafeInteger(taskCalls)||taskCalls<3||taskCalls>5||record.counts?.logicalModelCalls!==taskCalls||!Number.isSafeInteger(record.counts?.agentInvocations)||record.counts.agentInvocations<2||record.counts.agentInvocations>3||!Number.isSafeInteger(record.counts?.observedToolInvocations)||record.counts.observedToolInvocations<2||record.counts.observedToolInvocations>6)fail('OBSERVATION_REQUIRED');
 return {agentInvocations:record.counts.agentInvocations,logicalModelCalls:taskCalls,observedToolInvocations:record.counts.observedToolInvocations,publicWorkspaceRead:true,publication:{network:'consumer',manifestDigest,definitionDigest}};
}

// Qualification metadata is copied from the already-rendered local account
// ledger. Missing usage remains missing, and no counter represents billing.
export function verifyConsumerUsage({observation,plan,probeCalls,taskCalls}){
 const o=observation,u=o?.usage;
 if(o?.profile!=='sutra-account-observation/v1'||o.provider!==plan.provider||o.model!==plan.model||o.toolEvidence!=='passed'||o.reportedModel!==null&&(typeof o.reportedModel!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/.test(o.reportedModel)))fail('USAGE_OBSERVATION');
 const calls=probeCalls+taskCalls;
 const fields=['reservations','dispatched','active','completed','notDispatched','unknownOutcome','reportedCalls','missingUsage','promptTokens','completionTokens','totalTokens','outputCeilingExceeded','reservedOutputTokens'];
 if(!u||u.authority!=='provider-reported-partial-not-billing'||fields.some(k=>!Number.isSafeInteger(u[k])||u[k]<0||u[k]>6000000)||u.reservations!==calls||u.dispatched!==calls||u.completed!==calls||u.active||u.notDispatched||u.unknownOutcome||u.reportedCalls+u.missingUsage!==calls||plan.streamUsageRequested&&u.missingUsage!==0||u.promptTokens+u.completionTokens!==u.totalTokens||u.reservedOutputTokens!==probeCalls*plan.probe.maxOutputTokens+taskCalls*plan.task.maxOutputTokens||u.outputCeilingExceeded)fail('USAGE_OBSERVATION');
 return {authority:u.authority,requestedModel:plan.model,reportedModel:o.reportedModel,completedCalls:calls,usageComplete:u.reportedCalls===calls,reportedCalls:u.reportedCalls,missingUsage:u.missingUsage,promptTokens:u.promptTokens,completionTokens:u.completionTokens,totalTokens:u.totalTokens,reservedOutputTokens:u.reservedOutputTokens};
}

// This owner qualification accepts direct inference credentials only, not
// hosted authorization codes, serialized configurations or gateway master keys.
// The prefix check for Otari is deliberately narrower than generic BYOK.
export function admitQualificationCredential({provider,key,model,authorizationRef}={}){
 if(!supported.has(provider)||typeof key!=='string'||! /^[A-Za-z0-9._~-]{8,4096}$/.test(key)||typeof model!=='string'||typeof authorizationRef!=='string'||model.includes(key)||authorizationRef.includes(key))fail('CREDENTIAL_REQUIRED');
 if(provider==='otari'||provider==='otari_eu'){
  if(!key.startsWith('otk_')||key.startsWith('otk_v1_eu_')!==(provider==='otari_eu'))fail('OTARI_INFERENCE_CREDENTIAL_REQUIRED');
 }
 return key;
}
