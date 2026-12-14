import test from 'node:test';import assert from 'node:assert/strict';
import {planNvidiaServerQualification,admitNvidiaServerPlan,executeNvidiaServerQualification,NVIDIA_QUALIFICATION_ENDPOINT,NVIDIA_QUALIFICATION_MODEL} from '../qualify-nvidia-provider.mjs';
import {providerCredentialBinding} from '../free-admission.js';

const revision='a'.repeat(40);
const usage=(p,c)=>({prompt_tokens:p,completion_tokens:c,total_tokens:p+c});
const frame=x=>'data: '+JSON.stringify(x)+'\n\n';
const toolSse=()=>frame({model:NVIDIA_QUALIFICATION_MODEL,choices:[{index:0,delta:{tool_calls:[{index:0,id:'probe1',type:'function',function:{name:'check',arguments:'{"value":"ready"}'}}]},finish_reason:'tool_calls'}],usage:usage(5,3)})+'data: [DONE]\n\n';
const chatSse=()=>frame({model:NVIDIA_QUALIFICATION_MODEL,choices:[{index:0,delta:{content:'SUTRA_OK'},finish_reason:'stop'}],usage:usage(4,2)})+'data: [DONE]\n\n';
const response=body=>new Response(body,{status:200,headers:{'Content-Type':'text/event-stream'}});
const approved=()=>{const p=planNvidiaServerQualification({revision});return {preview:p,plan:admitNvidiaServerPlan(p,{pin:p.planPin,approveContact:true})};};

test('server NVIDIA qualification plan is exact, deterministic and bounded',()=>{
 const a=planNvidiaServerQualification({revision}),b=planNvidiaServerQualification({revision});
 assert.equal(a.planPin,b.planPin);assert.match(a.planPin,/^[a-f0-9]{64}$/);assert.equal(a.plan.endpoint,NVIDIA_QUALIFICATION_ENDPOINT);assert.equal(a.plan.model,NVIDIA_QUALIFICATION_MODEL);assert.equal(a.plan.maxCalls,2);assert.equal(a.plan.retries,0);assert.equal(a.plan.automaticFallback,false);assert.equal(a.plan.maxRequestedOutputTokens,192);
 assert.throws(()=>admitNvidiaServerPlan(a,{pin:'0'.repeat(64),approveContact:true}),e=>e.code==='PLAN_APPROVAL_REQUIRED');
});

test('server NVIDIA qualification executes exact production-compatible wire with no retry or fallback',async()=>{
 const {preview,plan}=approved(),seen=[];
 const fetchImpl=async(url,init)=>{const body=JSON.parse(init.body);seen.push({url,init,body});return response(seen.length===1?toolSse():chatSse());};
 const credential='nvapi-'+('x'.repeat(32)),r=await executeNvidiaServerQualification({plan,planPin:preview.planPin,key:credential,fetchImpl,clock:()=>Date.parse('2026-12-14T06:45:00Z')});
 assert.equal(r.status,'passed');assert.equal(r.callsAttempted,2);assert.equal(r.completedCalls,2);assert.equal(r.toolCallVerified,true);assert.equal(r.chatVerified,true);assert.equal(r.usageComplete,true);assert.deepEqual(r.usage,{promptTokens:9,completionTokens:5,totalTokens:14});assert.deepEqual(r.reportedModels,[NVIDIA_QUALIFICATION_MODEL,NVIDIA_QUALIFICATION_MODEL]);assert.equal(r.credentialBinding,await providerCredentialBinding('nvidia',NVIDIA_QUALIFICATION_MODEL,credential));assert.match(r.credentialBinding,/^[a-f0-9]{64}$/);
 assert.equal(seen.length,2);for(const x of seen){assert.equal(x.url,NVIDIA_QUALIFICATION_ENDPOINT);assert.equal(x.init.redirect,'manual');assert.equal(x.init.credentials,'omit');assert.equal(x.init.headers.Authorization,'Bearer nvapi-'+('x'.repeat(32)));assert.deepEqual(x.body.stream_options,{include_usage:true});assert.deepEqual(x.body.chat_template_kwargs,{enable_thinking:false});assert.equal(x.body.stream,true);}
 assert.deepEqual(seen[0].body.tool_choice,{type:'function',function:{name:'check'}});assert.equal(seen[0].body.tools[0].function.name,'check');assert.equal(seen[0].body.max_tokens,128);assert.equal(seen[1].body.tools,undefined);assert.equal(seen[1].body.tool_choice,undefined);assert.equal(seen[1].body.max_tokens,64);assert.doesNotMatch(JSON.stringify(r),/nvapi-/);
});

test('server NVIDIA qualification refuses missing usage, auth failure and incomplete SSE without retry',async()=>{
 for(const [kind,fetchImpl,code,calls] of [
  ['usage',async()=>response(frame({choices:[{index:0,delta:{tool_calls:[{index:0,id:'x',type:'function',function:{name:'check',arguments:'{"value":"ready"}'}}]},finish_reason:'tool_calls'}]})+'data: [DONE]\n\n'),'USAGE_REQUIRED',1],
  ['auth',async()=>new Response('private provider prose',{status:401}),'AUTHENTICATION',1],
  ['stream',async()=>response(frame({choices:[{index:0,delta:{content:'partial'},finish_reason:null}]})),'INCOMPLETE_STREAM',1]
 ]){
  const {preview,plan}=approved();let contacted=0;
  const r=await executeNvidiaServerQualification({plan,planPin:preview.planPin,key:'nvapi-'+('y'.repeat(32)),fetchImpl:async(...args)=>{contacted++;return fetchImpl(...args);}});
  assert.equal(r.status,'refused',kind);assert.equal(r.code,code,kind);assert.equal(contacted,calls,kind);assert.equal(r.callsAttempted,1);assert.doesNotMatch(JSON.stringify(r),/private provider prose|nvapi-/);
 }
});
