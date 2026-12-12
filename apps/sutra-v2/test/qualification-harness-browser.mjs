// Tests the exact owner-run browser harness, but every provider response is
// intercepted with a synthetic response. No secrets, real provider calls or billing.
import assert from 'node:assert/strict';
import {runQualificationFixture} from '../qualify-consumer-provider.mjs';
const model='fixture/model',frame=x=>'data: '+JSON.stringify(x)+'\n\n',usage={prompt_tokens:11,completion_tokens:4,total_tokens:15};
function response(provider,delta,finish){
 const chunk={model,choices:[{index:0,delta,finish_reason:finish}]};
 if(provider==='groq')chunk.x_groq={usage};else chunk.usage=usage;
 return frame(chunk)+'data: [DONE]\n\n';
}
const tool=(name,args,id)=>({tool_calls:[{index:0,id,type:'function',function:{name,arguments:JSON.stringify(args)}}]});
for(const provider of ['nvidia','groq','openrouter','gemini','otari','otari_eu']){
 const result=await runQualificationFixture({provider,model,fixtureTransport:({stage,index,body})=>{
  if(stage==='probe')return response(provider,tool('check',{value:'ready'},'probe1'),'tool_calls');
  const names=(body.tools??[]).map(t=>t.function.name);
  if(index===0){assert.ok(names.includes('website_read_workspace'));return response(provider,tool('website_read_workspace',{},'read1'),'tool_calls');}
  if(index===1){assert.ok(body.messages.some(m=>m.role==='tool'&&m.content.includes('sutra-public-workspace/v1')));return response(provider,tool('analyst',{request:'Review a volunteer training plan'},'review1'),'tool_calls');}
  if(index===2){assert.deepEqual(names,[]);return response(provider,{content:'Start with a short orientation and a supervised practice session.'},'stop');}
  assert.equal(index,3);assert.ok(body.messages.some(m=>m.role==='tool'&&m.content.includes('orientation')));return response(provider,{content:'Use the planner and analyst to create a short orientation followed by supervised practice.'},'stop');
 }});
 assert.equal(result.status,'fixture-passed',JSON.stringify(result));assert.equal(result.probeCalls,1);assert.equal(result.taskCalls,4);assert.equal(result.execution.publicWorkspaceRead,true);assert.equal(result.accountUsage.usageComplete,true);assert.equal(result.accountUsage.totalTokens,75);assert.equal(result.refusedContacts,0);assert.equal(result.pageErrors,0);assert.doesNotMatch(JSON.stringify(result),/SYNTHETIC_QUALIFICATION_BROWSER_KEY/);
 console.log(JSON.stringify({fixture:'owner-qualification-harness',provider,probeCalls:result.probeCalls,taskCalls:result.taskCalls,reportedTokens:result.accountUsage.totalTokens,actualProviderRequests:0}));
}
const refused=await runQualificationFixture({provider:'groq',model,fixtureTransport:({stage})=>stage==='probe'?response('groq',tool('check',{value:'ready'},'probe1'),'tool_calls'):response('groq',{content:'Skipped required workspace action.'},'stop')});
assert.equal(refused.status,'refused');assert.equal(refused.taskCalls,1);assert.equal(refused.execution,undefined);
console.log(JSON.stringify({fixture:'owner-qualification-harness-negative',omittedActionRefused:true,actualProviderRequests:0}));
