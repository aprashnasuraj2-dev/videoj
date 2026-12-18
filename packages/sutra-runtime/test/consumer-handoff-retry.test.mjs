import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runNetwork} from '../index.js';
import {createProviderAdapter} from '../../sutra-inference/client.js';
const definition=JSON.parse(readFileSync(new URL('../../../apps/sutra-v2/public/agents/consumer.network.json',import.meta.url)));
const terminal=content=>({choices:[{index:0,delta:{content},finish_reason:'stop'}]});
const tool=(name,request)=>({choices:[{index:0,delta:{tool_calls:[{index:0,id:'call_'+name,type:'function',function:{name,arguments:JSON.stringify({request})}}]},finish_reason:'tool_calls'}]});
const cap=[{choices:[{index:0,delta:{content:'DISCARDED PARTIAL'},finish_reason:'length'}]},{error:{code:'MAX_TOKENS'}}];
const sse=(frames,done)=>new Response(frames.map(frame=>'data: '+JSON.stringify(frame)+'\n\n').join('')+(done?'data: [DONE]\n\n':''),{headers:{'Content-Type':'text/event-stream'}});
function fixture({capped={analyst:1},retryLocalHandoff=true,direct=false,quota=false,limits,synthesis=[],request}={}){
 const requests=[],roleAttempts={};
 const real=createProviderAdapter({origin:'https://fixture.example',model:'fixture',fetchImpl:async(_,init)=>{
  const body=JSON.parse(init.body),role=requests.at(-1);
  const attempt=roleAttempts[role]=(roleAttempts[role]??0)+1;
  if(capped[role]>=attempt)return sse(cap,false);
  if(quota&&role==='analyst')return new Response(null,{status:429});
  if(role==='analyst')return sse([terminal('Saturday reaches shift workers; weekday sessions can improve repeat attendance.')],true);
  if(role==='critic')return sse([terminal('Saturday could exclude caregivers. Measure unique shift-worker attendance.')],true);
  if(direct)return sse([terminal('Tokyo.')],true);
  const history=JSON.stringify(body.messages);
  assert.doesNotMatch(history,/DISCARDED PARTIAL/);
  if(attempt===1)return sse([tool('analyst','Compare weekday and Saturday attendance.')],true);
  if(attempt===2){assert.match(history,/repeat attendance/);return sse([tool('critic','Challenge the Saturday recommendation.')],true);}
  assert.match(history,/exclude caregivers/);
  if(synthesis.length){assert.deepEqual(body.tools,[]);assert.deepEqual(body.messages.map(m=>m.role),['system','user']);assert.match(body.messages[1].content,/UNVERIFIED REVIEW DATA/);assert.match(body.messages[0].content,/FINAL SYNTHESIS ONLY/);}
  const attemptAnswer=synthesis[attempt-3];
  if(attemptAnswer==='CAP')return sse(cap,false);
  return sse([terminal(attemptAnswer??'Choose Saturday if it reaches more shift workers; check whether it excludes caregivers.')],true);
 }});
 const run=()=>runNetwork({definition,name:'consumer',frontMan:'planner',request:request??(direct?'Name the capital of Japan.':'Compare the library schedules with the analyst and critic.'),retryLocalHandoff,limits:{concurrency:1,...limits},model:{...real,chat(args){requests.push(args.routeContext.role);if(requests.filter(r=>r===args.routeContext.role).length===2&&args.routeContext.role!=='planner')assert.match(args.messages[0].content,/Compact handoff retry/);return real.chat(args);}}});
 return {requests,run};
}
test('actual SSE output cap discards partial text, retries analyst once, and completes critic and final',async()=>{
 const f=fixture(),r=await f.run();
 assert.deepEqual(f.requests,['planner','analyst','analyst','planner','critic','planner']);
 assert.match(r.text,/excludes caregivers/);
 assert.equal(r.modelCalls,6);assert.equal(r.toolCalls,2);assert.equal(r.reportedTokens,null);
 assert.ok(r.events.some(e=>e.kind==='agent'&&e.agent==='critic'&&e.phase==='end'&&e.status==='ok'));
});
test('second cap stops with the missing specialist and no completed answer',async()=>{
 const f=fixture({capped:{analyst:2}});
 await assert.rejects(f.run(),e=>e.code==='ANALYST_OUTPUT_LIMIT'&&e.diagnostics.modelCalls===3);
 assert.deepEqual(f.requests,['planner','analyst','analyst']);
});
test('the retry is shared across the full run and never bypasses the hard call limit',async()=>{
 const f=fixture({capped:{analyst:1,critic:1}});
 await assert.rejects(f.run(),e=>e.code==='CRITIC_OUTPUT_LIMIT');
 assert.deepEqual(f.requests,['planner','analyst','analyst','planner','critic']);
 const limited=fixture({limits:{maxModelCalls:2}});
 await assert.rejects(limited.run(),e=>e.code==='ANALYST_OUTPUT_LIMIT'&&e.diagnostics.modelCalls===2);
});
test('host opt-in, planner output caps and quota errors never trigger a retry',async()=>{
 for(const options of [{retryLocalHandoff:false},{capped:{planner:1}},{capped:{},quota:true}]){
  const f=fixture(options);await assert.rejects(f.run(),e=>['PROVIDER_MAX_TOKENS','PROVIDER_QUOTA'].includes(e.code));
  assert.ok(f.requests.length<=2);
 }
});
test('simple direct answer takes exactly one model call',async()=>{
 const f=fixture({direct:true});const r=await f.run();
 assert.equal(r.text,'Tokyo.');assert.equal(r.modelCalls,1);assert.equal(r.toolCalls,0);
});

test('qualitative synthesis discards unsupported figures and retries without repeating the specialist calls',async()=>{
 const f=fixture({capped:{},request:'Recommend a library schedule and say what could reverse the recommendation.',synthesis:['Saturday wins unless drop-off exceeds 30%.','Try Saturday if it reaches shift workers; compare weekday and Saturday attendance.']});
 const r=await f.run();assert.doesNotMatch(r.text,/30/);assert.equal(r.modelCalls,6);assert.equal(r.toolCalls,2);
 assert.deepEqual(f.requests,['planner','analyst','planner','critic','planner','planner']);
});
test('repeat unsourced figures or a second output cap fail closed',async()=>{
 for(const synthesis of [['A pilot showed 35% attendance.','Avoid a loss of 30%.'],['CAP','CAP']]){
  const f=fixture({capped:{},request:'Recommend a library schedule.',synthesis});
  await assert.rejects(f.run(),e=>e.code==='RECOMMENDATION_INCOMPLETE'&&e.diagnostics.modelCalls===6);
 }
});
test('supplied percentages remain available and a quantitative request is not filtered',async()=>{
 const request='Recommend a schedule given the observed 30% attendance rate.';
 const f=fixture({capped:{},request,synthesis:['Keep Saturday if the observed 30% attendance rate is representative.']});
 assert.match((await f.run()).text,/30%/);
 const math=fixture({capped:{},request:'Recommend a schedule and calculate unique attendance as a percentage.'});
 assert.equal((await math.run()).toolCalls,2);
});
