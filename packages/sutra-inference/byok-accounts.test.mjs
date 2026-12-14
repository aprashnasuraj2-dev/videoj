import test from 'node:test';import assert from 'node:assert/strict';import {createByokAccounts,rankByok} from './byok-accounts.js';
test('paid and unknown-price BYOK eligible, publisher free policy not imported',()=>{
 const x={id:'a',model:'paid',approved:true,priceHint:'unknown-or-nonzero',health:'ready',reliability:1,speed:1,quality:1};
 const y={...x,id:'b',model:'free',priceHint:'explicit-zero-components',reliability:.5};
 assert.deepEqual(rankByok([x,y]).map(x=>x.model),['paid','free']);
 assert.deepEqual(rankByok([x,y],{allowPaid:false}).map(x=>x.model),['free']);
 assert.equal(rankByok([{...x,approved:false}]).length,0);
});
test('account key stays in closure, exact destination, paid model execution and disconnect',async()=>{
 const key='FIXTURE_PAID_KEY';let requests=0;
 const a=createByokAccounts({fetchImpl:async(url,init)=>{requests++;assert.equal(url,'https://api.openai.com/v1/chat/completions');assert.equal(init.headers.Authorization,'Bearer '+key);assert.equal(JSON.parse(init.body).model,'paid-model');return Response.json({model:'paid-model',choices:[{message:{content:'fixture answer'},finish_reason:'stop'}],usage:{prompt_tokens:5,completion_tokens:3,total_tokens:8}});}});
 const x=a.add({provider:'openai',apiKey:key,model:'paid-model',approved:true});
 assert.doesNotMatch(JSON.stringify(a.list()),/FIXTURE_PAID_KEY/);
 assert.equal(a.choose({strategy:'manual',id:x.id}).model,'paid-model');assert.throws(()=>a.choose({strategy:'manual',id:x.id,allowPaid:false}));
 const adapter=a.createAdapter(x.id);assert.equal((await adapter.chat({messages:[{role:'user',content:'hello'}]})).content,'fixture answer');assert.equal(a.list()[0].usage.totalTokens,8);
 a.disconnect(x.id);await assert.rejects(adapter.chat({messages:[]}));assert.equal(requests,1);assert.deepEqual(a.list(),[]);
});
test('catalog authenticated per account, no automatic inference',async()=>{
 let calls=0;
 const a=createByokAccounts({fetchImpl:async(url,init)=>{calls++;assert.equal(url,'https://eu.api.otari.ai/api/v1/models');assert.equal(init.headers.Authorization,'Bearer otk_v1_eu_FIXTURE');return Response.json({data:[{id:'paid-model'}]});}});
 const x=a.add({provider:'otari_eu',apiKey:'otk_v1_eu_FIXTURE',approved:true});
 await a.discover(x.id);assert.equal(a.list()[0].catalog.models[0].id,'paid-model');assert.equal(a.list()[0].health,'unknown');a.select(x.id,'paid-model');assert.equal(a.choose({id:x.id}).model,'paid-model');assert.equal(calls,1);
});

test('native SSE tool fragments and reported usage are admitted only after complete stream',async()=>{
 const key='SYNTHETIC_STREAM_KEY';let truncated=false;
 const sse=(x)=>'data: '+JSON.stringify(x)+'\n\n';
 const a=createByokAccounts({fetchImpl:async(url,init)=>{
  assert.equal(url,'https://api.otari.ai/api/v1/chat/completions');assert.equal(init.headers.Authorization,'Bearer '+key);assert.equal(JSON.parse(init.body).stream,true);
  const body=sse({model:'paid-model',choices:[{index:0,delta:{tool_calls:[{index:0,id:'call1',type:'function',function:{name:'analyst',arguments:'{"request":'}}]},finish_reason:null}]})+sse({model:'paid-model',choices:[{index:0,delta:{tool_calls:[{index:0,function:{arguments:'"study"}'}}]},finish_reason:'tool_calls'}]})+sse({choices:[],usage:{prompt_tokens:4,completion_tokens:5,total_tokens:9}});
  return new Response(body+(truncated?'':'data: [DONE]\n\n'),{headers:{'Content-Type':'text/event-stream'}});
 }});
 const x=a.add({provider:'otari',apiKey:key,model:'paid-model',approved:true,stream:true});
 const m=a.createAdapter(x.id),observations=[];const r=await m.chat({messages:[{role:'user',content:'test'}],onProgress:p=>observations.push(p)});assert.deepEqual(observations,[{events:1,contentChars:0,toolFragments:1},{events:2,contentChars:0,toolFragments:2},{events:3,contentChars:0,toolFragments:2}]);assert.equal(r.toolCalls[0].function.arguments,'{"request":"study"}');assert.equal(r.reportedModel,'paid-model');assert.equal(r.usage.totalTokens,9);truncated=true;await assert.rejects(m.chat({messages:[]}));m.revoke();
});

test('Claude native Messages maps assistant tool use and tool results without forwarding private keys elsewhere',async()=>{
 let calls=0;const key='SYNTHETIC_CLAUDE_KEY';
 const a=createByokAccounts({fetchImpl:async(url,init)=>{
  calls++;assert.equal(url,'https://api.anthropic.com/v1/messages');assert.equal(init.headers['x-api-key'],key);assert.equal(init.headers.Authorization,undefined);assert.equal(init.headers['anthropic-dangerous-direct-browser-access'],'true');
  const body=JSON.parse(init.body);assert.equal(body.system,'General agent');assert.equal(body.model,'claude-fixture');assert.equal(body.stream,false);
  if(calls===1){assert.equal(body.tools[0].name,'analyst');return Response.json({type:'message',role:'assistant',model:'claude-fixture',stop_reason:'tool_use',content:[{type:'tool_use',id:'toolu_fixture',name:'analyst',input:{request:'explain'}}],usage:{input_tokens:10,output_tokens:5}});}
  assert.equal(body.messages.at(-1).content[0].type,'tool_result');assert.equal(body.messages.at(-1).content[0].tool_use_id,'toolu_fixture');assert.equal(body.messages.at(-2).content[0].type,'tool_use');
  return Response.json({type:'message',role:'assistant',model:'claude-fixture',stop_reason:'end_turn',content:[{type:'text',text:'A useful result.'}],usage:{input_tokens:20,output_tokens:5}});
 }});
 const x=a.add({provider:'anthropic',apiKey:key,model:'claude-fixture',approved:true});
 const m=a.createAdapter(x.id),messages=[{role:'system',content:'General agent'},{role:'user',content:'Explain'}],tools=[{type:'function',function:{name:'analyst',description:'Review',parameters:{type:'object'}}}];
 const first=await m.chat({messages,tools});assert.equal(first.toolCalls[0].id,'toolu_fixture');
 const result=await m.chat({messages:[...messages,{role:'assistant',content:'',tool_calls:first.toolCalls},{role:'tool',tool_call_id:'toolu_fixture',content:'Reviewed'}],tools});
 assert.equal(result.content,'A useful result.');assert.equal(result.usage.totalTokens,25);assert.equal(calls,2);m.revoke();
});

test('explicit model pool ranks both paid and free models within one account; exact manual selection stays pinned',async()=>{
 const a=createByokAccounts({fetchImpl:async(url)=>{assert.equal(url,'https://openrouter.ai/api/v1/models/user?limit=50&offset=0');return Response.json({data:[{id:'paid-model',pricing:{prompt:'0.1',completion:'0.1'}},{id:'free-model',pricing:{prompt:'0',completion:'0'}},{id:'not-approved'}]});}});
 const x=a.add({provider:'openrouter',apiKey:'FIXTURE_POOL_KEY',model:'paid-model',approved:true});
 await a.discover(x.id);a.approvePool(x.id,['paid-model','free-model']);a.setQuality(x.id,'paid-model',1);a.setQuality(x.id,'free-model',0);
 assert.equal(a.choose({strategy:'quality',id:x.id}).model,'paid-model');
 assert.equal(a.choose({strategy:'quality',id:x.id,allowPaid:false}).model,'free-model');
 assert.equal(a.choose({strategy:'manual',id:x.id}).model,'paid-model');
 assert.throws(()=>a.approvePool(x.id,['absent']));
 assert.throws(()=>a.createAdapter(x.id,{model:'not-approved'}));
});

test('account authorization or quota failure blocks other models under the same account',async()=>{
 let calls=0;const a=createByokAccounts({fetchImpl:async()=>{calls++;return new Response('',{status:401});}});
 const x=a.add({provider:'openai',apiKey:'FIXTURE_DISABLED_KEY',model:'one',approved:true});a.select(x.id,'two');a.select(x.id,'one');
 const m=a.createAdapter(x.id);await assert.rejects(m.chat({messages:[{role:'user',content:'test'}]}),e=>e.code==='AUTHENTICATION');m.revoke();
 assert.throws(()=>a.createAdapter(x.id,{model:'two'}));assert.throws(()=>a.choose({strategy:'balanced'}));assert.equal(calls,1);
});

test('explicit bounded capability probe runs a single authorized native-tool request',async()=>{
 let calls=0;const a=createByokAccounts({fetchImpl:async(url,init)=>{calls++;const body=JSON.parse(init.body);assert.equal(body.max_tokens,128);assert.equal(body.tools[0].function.name,'check');assert.deepEqual(body.tool_choice,{type:'function',function:{name:'check'}});return Response.json({model:'paid-model',choices:[{finish_reason:'tool_calls',message:{content:null,tool_calls:[{id:'probe1',type:'function',function:{name:'check',arguments:'{"value":"ready"}'}}]}}]});}});
 const x=a.add({provider:'groq',apiKey:'FIXTURE_PROBE_KEY',model:'paid-model',approved:true});
 await assert.rejects(a.probe(x.id));assert.equal(calls,0);
 await assert.rejects(a.probe(x.id,{approved:true,allowPaid:false}));assert.equal(calls,0);
 assert.equal((await a.probe(x.id,{approved:true})).probe,'tool-call-verified');assert.equal(calls,1);assert.equal(a.list()[0].toolsVerified,true);
});
test('provider Retry-After governs account-wide cooldown without retries',async()=>{
 let now=Date.now(),calls=0;const a=createByokAccounts({clock:()=>now,fetchImpl:async()=>{calls++;return new Response('',{status:429,headers:{'Retry-After':'180'}});}});
 const x=a.add({provider:'groq',apiKey:'FIXTURE_QUOTA_KEY',model:'one',approved:true});a.select(x.id,'two');a.select(x.id,'one');
 const m=a.createAdapter(x.id);await assert.rejects(m.chat({messages:[{role:'user',content:'test'}]}));m.revoke();assert.equal(calls,1);
 now+=120000;assert.throws(()=>a.createAdapter(x.id,{model:'two'}));now+=61000;const later=a.createAdapter(x.id,{model:'two'});later.revoke();
});

// The host pool is never passed through as a real provider model identifier.
test('explicit local role routes, exact model dispatch and run-wide attempt ceiling',async()=>{
 const calls=[],events=[];const a=createByokAccounts({fetchImpl:async(url,init)=>{const body=JSON.parse(init.body);calls.push({url,model:body.model,authorization:init.headers.Authorization});return Response.json({model:body.model,choices:[{finish_reason:'stop',message:{content:'fixture'}}],usage:{prompt_tokens:2,completion_tokens:1,total_tokens:3}});}});
 const planner=a.add({provider:'openai',apiKey:'FIXTURE_PRIMARY_KEY',model:'primary',approved:true});
 const analyst=a.add({provider:'groq',apiKey:'FIXTURE_ANALYST_KEY',model:'specialist',approved:true});
 const r=a.createRunAdapter({id:planner.id,roleRoutes:{analyst:{id:analyst.id,model:'specialist'}},maxCalls:3,onAttempt:e=>events.push(e)});
 assert.equal(r.approvedModel,'sutra/byok-pool');assert.equal(r.routingMode,'host-pool');
 const input={messages:[{role:'user',content:'test'}]};
 await r.chat({...input,model:'publisher-hint',routeContext:{local:true,role:'planner'}});
 await r.chat({...input,routeContext:{local:true,role:'analyst'}});
 await r.chat({...input,routeContext:{local:false,role:'analyst'}});
 assert.deepEqual(calls.map(x=>x.model),['primary','specialist','primary']);
 assert.deepEqual(calls.map(x=>x.authorization),['Bearer FIXTURE_PRIMARY_KEY','Bearer FIXTURE_ANALYST_KEY','Bearer FIXTURE_PRIMARY_KEY']);
 await assert.rejects(r.chat(input));assert.equal(calls.length,3);assert.equal(r.budget().remainingCalls,0);assert.doesNotMatch(JSON.stringify(events),/FIXTURE_.*_KEY/);r.revoke();
 assert.throws(()=>a.createRunAdapter({id:planner.id,allowPaid:false,roleRoutes:{analyst:{id:analyst.id,model:'specialist'}}}));
});
test('one explicitly approved initial quota fallback; no manual fallback or late retry',async()=>{
 let calls=[];const a=createByokAccounts({fetchImpl:async(url,init)=>{const body=JSON.parse(init.body);calls.push(body.model);if(body.model==='preferred')return new Response('',{status:429,headers:{'Retry-After':'180'}});return Response.json({model:body.model,choices:[{finish_reason:'stop',message:{content:'fallback result'}}]});}});
 const p=a.add({provider:'openai',apiKey:'FIXTURE_FIRST_KEY',model:'preferred',approved:true});
 const q=a.add({provider:'groq',apiKey:'FIXTURE_SECOND_KEY',model:'alternate',approved:true});a.setQuality(p.id,'preferred',1);
 const r=a.createRunAdapter({id:p.id,strategy:'quality',allowFallback:true,maxCalls:3});assert.equal(r.routePlan.fallback.model,'alternate');
 const args={messages:[{role:'user',content:'study'}],routeContext:{local:true,role:'planner'}};
 assert.equal((await r.chat(args)).content,'fallback result');assert.equal((await r.chat(args)).content,'fallback result');
 assert.deepEqual(calls,['preferred','alternate','alternate']);await assert.rejects(r.chat(args));assert.equal(calls.length,3);r.revoke();
 const manual=a.createRunAdapter({id:q.id,strategy:'manual',allowFallback:true});assert.equal(manual.routePlan.fallback,null);manual.revoke();
});
test('no route retry on transport ambiguity or quota rejection after a completed turn',async()=>{
 for(const late of [false,true]){
  let calls=0;const a=createByokAccounts({fetchImpl:async()=>{calls++;if(late&&calls===1)return Response.json({choices:[{finish_reason:'stop',message:{content:'first'}}]});if(late)return new Response('',{status:429});throw Error('network ambiguous');}});
  const p=a.add({provider:'openai',apiKey:'FIXTURE_A_KEY',model:'primary',approved:true});a.add({provider:'groq',apiKey:'FIXTURE_B_KEY',model:'alternate',approved:true});a.setQuality(p.id,'primary',1);
  const r=a.createRunAdapter({id:p.id,strategy:'quality',allowFallback:true});const args={messages:[{role:'user',content:'test'}]};if(late)await r.chat(args);
  await assert.rejects(r.chat(args));assert.equal(calls,late?2:1);r.revoke();
 }
});

test('hosted Otari revoke discards local key on acknowledgment or ambiguous outcome; manual accounts cannot use hosted path',async()=>{
 for(const acknowledged of [true,false]){
  let calls=0;const a=createByokAccounts({fetchImpl:async(url,init)=>{calls++;assert.equal(url,'https://otari.ai/api/v1/oauth/apps/revoke');assert.equal(init.body.get('token'),'otk_v1_eu_FIXTURE_HOSTED');return new Response(null,{status:acknowledged?200:503});}});
  const x=a.add({provider:'otari_eu',apiKey:'otk_v1_eu_FIXTURE_HOSTED',approved:true,connectionSource:'hosted'});
  assert.equal(a.list()[0].canRevokeHosted,true);await assert.rejects(a.revokeHosted(x.id));assert.equal(calls,0);assert.equal(a.list().length,1);
  if(acknowledged)assert.equal((await a.revokeHosted(x.id,{approved:true})).status,'provider-acknowledged');else await assert.rejects(a.revokeHosted(x.id,{approved:true}),/REVOKE_UNCONFIRMED/);
  assert.equal(calls,1);assert.deepEqual(a.list(),[]);
  const manual=a.add({provider:'otari_eu',apiKey:'otk_v1_eu_FIXTURE_MANUAL',approved:true});assert.equal(a.list()[0].canRevokeHosted,false);await assert.rejects(a.revokeHosted(manual.id,{approved:true}),/REVOKE_UNSUPPORTED/);assert.equal(calls,1);
 }
});

test('account local minute cap spans adapters and probes, rejects without transport, expires at boundary',async()=>{
 let now=100000,calls=0;
 const a=createByokAccounts({clock:()=>now,fetchImpl:async()=>{calls++;return Response.json({choices:[{message:{content:'answer'},finish_reason:'stop'}]});}});
 const x=a.add({provider:'openai',apiKey:'FIXTURE_RPM_TEST_KEY',model:'fixture-model',approved:true});
 a.setLocalQuota(x.id,1);const one=a.createAdapter(x.id),two=a.createAdapter(x.id);
 await one.chat({messages:[{role:'user',content:'hello'}]});one.revoke();
 await assert.rejects(two.chat({messages:[]}),e=>e.code==='LOCAL_REQUEST_LIMIT');assert.equal(calls,1);
 assert.equal(a.list()[0].localQuota.remaining,0);now+=59999;await assert.rejects(two.chat({messages:[]}),e=>e.code==='LOCAL_REQUEST_LIMIT');
 now++;await two.chat({messages:[]});assert.equal(calls,2);two.revoke();
});
test('explicit task attempt and output ceilings bind the provider request',async()=>{
 let calls=0;
 const a=createByokAccounts({fetchImpl:async(url,init)=>{calls++;assert.equal(JSON.parse(init.body).max_tokens,96);return Response.json({choices:[{message:{content:'answer'},finish_reason:'stop'}]});}});
 const x=a.add({provider:'groq',apiKey:'FIXTURE_RUN_CAP_KEY',model:'fixture-model',approved:true});
 const r=a.createRunAdapter({id:x.id,maxCalls:1,maxOutputTokens:96});
 await r.chat({messages:[{role:'user',content:'test'}]});
 assert.equal(r.budget().reservedOutputTokens,96);assert.equal(r.budget().remainingCalls,0);
 await assert.rejects(r.chat({messages:[]}),/CALL_LIMIT/);assert.equal(calls,1);r.revoke();
});

test('tab-local output reservations and account usage reconcile across models without inventing charges',async()=>{
 let now=100000,calls=0;
 const a=createByokAccounts({clock:()=>now,fetchImpl:async()=>{calls++;if(calls===3)throw Error('fixture transport uncertain');return Response.json({choices:[{message:{content:'answer'},finish_reason:'stop'}],...(calls===1?{usage:{prompt_tokens:10,completion_tokens:4,total_tokens:14}}:{})});}});
 const x=a.add({provider:'openai',apiKey:'FIXTURE_USAGE_LEDGER_KEY',model:'one',approved:true});a.select(x.id,'two');a.setLocalQuota(x.id,10,128);
 const one=a.createAdapter(x.id,{model:'one',maxOutputTokens:64}),two=a.createAdapter(x.id,{model:'two',maxOutputTokens:64});
 const args={messages:[{role:'user',content:'test'}]};
 await one.chat(args);await two.chat(args);
 await assert.rejects(one.chat(args),e=>e.code==='LOCAL_OUTPUT_LIMIT');assert.equal(calls,2);
 let u=a.list()[0].accountUsage;assert.equal(u.dispatched,2);assert.equal(u.completed,2);assert.equal(u.reportedCalls,1);assert.equal(u.missingUsage,1);assert.equal(u.totalTokens,14);assert.equal(u.reservedOutputTokens,128);
 now+=60000;await assert.rejects(one.chat(args));u=a.list()[0].accountUsage;assert.equal(u.dispatched,3);assert.equal(u.unknownOutcome,1);assert.equal(u.active,0);assert.equal(u.totalTokens,14);
 one.revoke();two.revoke();assert.doesNotMatch(JSON.stringify(a.list()),/FIXTURE_USAGE_LEDGER_KEY/);
});

test('local validation and caller cancellation do not poison observed model reliability',async()=>{
 let calls=0,now=100000,phase='success';
 const a=createByokAccounts({clock:()=>now,fetchImpl:async(url,init)=>{
  calls++;now+=20;
  if(phase==='cancel'){return new Promise((resolve,reject)=>{init.signal.addEventListener('abort',()=>reject(Error('cancelled')),{once:true});});}
  if(phase==='failure')return new Response('',{status:503});
  return Response.json({choices:[{message:{content:'answer'},finish_reason:'stop'}]});
 }});
 const x=a.add({provider:'openai',apiKey:'FIXTURE_RELIABILITY_KEY',model:'fixture-model',approved:true});
 const adapter=a.createAdapter(x.id,{maxCalls:5});
 await assert.rejects(adapter.chat({messages:[{role:'user',content:'x'.repeat(70000)}]}));
 let s=a.list()[0];assert.equal(calls,0);assert.equal(s.attempts,1);assert.equal(s.dispatched,0);assert.equal(s.failures,0);assert.equal(s.health,'unknown');assert.equal(s.accountUsage.notDispatched,1);
 const input={messages:[{role:'user',content:'test'}]};
 await adapter.chat(input);s=a.list()[0];assert.equal(s.successes,1);assert.equal(s.latencyMs,20);assert.equal(s.health,'ready');
 phase='cancel';const c=new AbortController();const pending=adapter.chat({...input,signal:c.signal});await Promise.resolve();await Promise.resolve();c.abort();await assert.rejects(pending);
 s=a.list()[0];assert.equal(s.health,'ready');assert.equal(s.failures,0);assert.equal(s.cancelledAfterDispatch,1);assert.equal(s.dispatched,2);
 phase='failure';await assert.rejects(adapter.chat(input));s=a.list()[0];assert.equal(s.health,'degraded');assert.equal(s.failures,1);assert.equal(s.dispatched,3);assert.equal(s.accountUsage.active,0);assert.equal(s.accountUsage.unknownOutcome,2);adapter.revoke();
});

test('tool-call response observation is distinct from passing a named capability probe',async()=>{
 let now=100000,mode='wrong';
 const a=createByokAccounts({clock:()=>now,fetchImpl:async()=>{
  now+=20;return Response.json({model:'fixture-model',choices:[{finish_reason:'tool_calls',message:{content:null,tool_calls:[{id:'call-1',type:'function',function:{name:mode==='wrong'?'other':'check',arguments:'{"value":"ready"}'}}]}}]});
 }});
 const x=a.add({provider:'openai',apiKey:'FIXTURE_TOOL_EVIDENCE_KEY',model:'fixture-model',approved:true});
 const adapter=a.createAdapter(x.id);await adapter.chat({messages:[{role:'user',content:'test'}]});adapter.revoke();
 let s=a.list()[0];assert.equal(s.toolsVerified,false);assert.equal(s.toolProbeAt,null);assert.equal(s.toolResponseObservedAt,100020);assert.equal(s.lastCompletedAt,100020);
 assert.equal((await a.probe(x.id,{approved:true})).probe,'tool-call-not-verified');s=a.list()[0];assert.equal(s.toolsVerified,false);assert.equal(s.toolProbeAt,100040);
 mode='right';assert.equal((await a.probe(x.id,{approved:true})).probe,'tool-call-verified');s=a.list()[0];assert.equal(s.toolsVerified,true);assert.equal(s.toolProbeAt,100060);
});

test('route plan discloses exact inference destinations without credentials',()=>{
 const a=createByokAccounts();
 const one=a.add({provider:'anthropic',apiKey:'FIXTURE_CLAUDE_ROUTE_KEY',model:'claude-fixture',approved:true});
 const two=a.add({provider:'custom',baseUrl:'https://gateway.example/compatible/v1',apiKey:'FIXTURE_CUSTOM_ROUTE_KEY',model:'custom-fixture',approved:true});
 const r=a.createRunAdapter({id:one.id,roleRoutes:{analyst:{id:two.id,model:two.model}}});
 assert.equal(r.routePlan.primary.endpoint,'https://api.anthropic.com/v1/messages');assert.equal(r.routePlan.roles.analyst.endpoint,'https://gateway.example/compatible/v1/chat/completions');
 assert.doesNotMatch(JSON.stringify(r.routePlan),/FIXTURE_.*_KEY/);r.revoke();
});

test('recent routing observations expire without clearing account authorization or historical counters',async()=>{
 let now=100000;
 const a=createByokAccounts({clock:()=>now,fetchImpl:async()=>{now+=20;return Response.json({choices:[{finish_reason:'tool_calls',message:{content:null,tool_calls:[{id:'probe1',type:'function',function:{name:'check',arguments:'{"value":"ready"}'}}]}}]});}});
 const x=a.add({provider:'groq',apiKey:'FIXTURE_FRESHNESS_KEY',model:'fixture',approved:true});
 await a.probe(x.id,{approved:true});let s=a.list()[0];assert.equal(s.toolEvidence,'passed');assert.equal(s.recentSamples,1);assert.equal(s.reliability,.6);assert.equal(s.recentLatencyMs,20);
 now+=900000;s=a.list()[0];assert.equal(s.toolEvidence,'stale');assert.equal(s.recentSamples,0);assert.equal(s.reliability,.5);assert.equal(s.speed,.5);assert.equal(s.successes,1);assert.equal(s.toolsVerified,true);
});
test('fresh catalog output ceiling refuses oversized route before inference, stale metadata is not a guaranteed limit',async()=>{
 let now=100000,calls=0;
 const a=createByokAccounts({clock:()=>now,fetchImpl:async(url)=>{calls++;return Response.json({data:[{id:'fixture',max_completion_tokens:96}]});}});
 const x=a.add({provider:'groq',apiKey:'FIXTURE_LIMIT_KEY',model:'fixture',approved:true});
 await a.discover(x.id);assert.throws(()=>a.createAdapter(x.id,{maxOutputTokens:128}),/MODEL_OUTPUT_LIMIT/);
 assert.throws(()=>a.createRunAdapter({id:x.id,maxOutputTokens:128}),/MODEL_OUTPUT_LIMIT/);assert.equal(calls,1);
 const m=a.createRunAdapter({id:x.id,maxOutputTokens:96});m.revoke();now+=900000;
 const later=a.createRunAdapter({id:x.id,maxOutputTokens:128});later.revoke();assert.equal(calls,1);
});

test('automatic routing excludes insufficient known output ceilings and exhausted local reservations before approval',async()=>{
 let now=100000,modelCalls=0;
 const a=createByokAccounts({clock:()=>now,fetchImpl:async(url,init)=>{
  if(init.method==='GET')return Response.json({data:[{id:'small',max_completion_tokens:96},{id:'wide',max_completion_tokens:1024}]});
  modelCalls++;return Response.json({choices:[{message:{content:'answer'},finish_reason:'stop'}]});
 }});
 const p=a.add({provider:'groq',apiKey:'FIXTURE_FEASIBLE_ONE',model:'small',approved:true});
 const q=a.add({provider:'openai',apiKey:'FIXTURE_FEASIBLE_TWO',model:'other',approved:true});
 await a.discover(p.id);a.approvePool(p.id,['small','wide']);a.setQuality(p.id,'small',1);a.setQuality(p.id,'wide',.8);a.setQuality(q.id,'other',0);
 const wide=a.createRunAdapter({strategy:'quality',id:p.id,maxOutputTokens:128});assert.equal(wide.routePlan.primary.model,'wide');wide.revoke();
 a.setLocalQuota(p.id,1,128);const one=a.createAdapter(p.id,{model:'wide',maxOutputTokens:128});
 await one.chat({messages:[{role:'user',content:'test'}]});one.revoke();
 const next=a.createRunAdapter({strategy:'quality',id:p.id,maxOutputTokens:128,allowFallback:true});assert.equal(next.routePlan.primary.model,'other');assert.equal(next.routePlan.fallback,null);next.revoke();
 assert.throws(()=>a.createRunAdapter({strategy:'manual',id:p.id,maxOutputTokens:128}),/MODEL_OUTPUT_LIMIT/);
 a.setLocalQuota(q.id,1,16);assert.throws(()=>a.createRunAdapter({strategy:'quality',id:p.id,maxOutputTokens:128}),/NO_ELIGIBLE_MODEL/);
 assert.equal(modelCalls,1);
 now+=60000;const restored=a.createRunAdapter({strategy:'quality',id:p.id,maxOutputTokens:128});assert.equal(restored.routePlan.primary.model,'wide');restored.revoke();
});

test('provider family routes around an unavailable model but never cycles siblings on quota or authorization failure',async()=>{
 for(const status of [404,429,401,403,402,503]){
  const calls=[],events=[];const a=createByokAccounts({fetchImpl:async(url,init)=>{const body=JSON.parse(init.body);calls.push(body.model);assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');assert.equal(init.headers.Authorization,'Bearer FIXTURE_GEMINI_KEY');if(body.model==='retired')return new Response('',{status});return Response.json({model:body.model,choices:[{finish_reason:'stop',message:{content:'alternate model'}}]});}});
  const x=a.add({provider:'gemini',apiKey:'FIXTURE_GEMINI_KEY',model:'retired',approved:true});a.select(x.id,'available');a.select(x.id,'retired');a.setQuality(x.id,'retired',1);
  const r=a.createRunAdapter({id:x.id,strategy:'quality',allowFallback:true,maxCalls:3,onAttempt:e=>events.push(e)});assert.equal(r.routePlan.fallback,null);assert.equal(r.routePlan.modelFallback.model,'available');
  const args={messages:[{role:'user',content:'test'}]};
  if(status===404){assert.equal((await r.chat(args)).content,'alternate model');assert.equal((await r.chat(args)).content,'alternate model');assert.deepEqual(calls,['retired','available','available']);assert.equal(events.find(e=>e.phase==='switch').reason,'MODEL_OR_ENDPOINT_NOT_FOUND');assert.equal(a.choose({strategy:'balanced',id:x.id}).model,'available');}
  else{await assert.rejects(r.chat(args));assert.deepEqual(calls,['retired']);}
  r.revoke();
 }
});
test('model fallback respects approval and account output budget',()=>{
 const a=createByokAccounts();const x=a.add({provider:'gemini',apiKey:'FIXTURE_GEMINI_KEY',model:'one',approved:true});a.select(x.id,'two');a.select(x.id,'one');a.setLocalQuota(x.id,1,512);
 const r=a.createRunAdapter({id:x.id,strategy:'balanced',allowFallback:true,maxOutputTokens:512});assert.equal(r.routePlan.modelFallback,null);r.revoke();
});

test('suggested model pool uses fresh compatible account metadata, no inference or approval mutation',async()=>{
 let now=100000,calls=0;const a=createByokAccounts({clock:()=>now,fetchImpl:async(url,init)=>{calls++;assert.equal(init.method,'GET');return Response.json({data:[{id:'text-tools',supported_parameters:['tools'],architecture:{output_modalities:['text']},pricing:{prompt:'0',completion:'0'}},{id:'image',architecture:{output_modalities:['image']},pricing:{prompt:'0',completion:'0'}},{id:'no-tools',supported_parameters:[]},{id:'tiny',top_provider:{max_completion_tokens:32},pricing:{prompt:'0',completion:'0'}},{id:'duplicate'},{id:'duplicate'},{id:'openrouter/auto'},{id:'unknown'}]});}});
 const x=a.add({provider:'openrouter',apiKey:'FIXTURE_SUGGEST_KEY',approved:true});assert.throws(()=>a.suggestPool(x.id),/CATALOG_REFRESH_REQUIRED/);
 await a.discover(x.id);assert.deepEqual(a.suggestPool(x.id,{allowPaid:false}),['text-tools']);assert.deepEqual(a.suggestPool(x.id),['text-tools','unknown']);assert.deepEqual(a.list()[0].approvedModels,[]);
 for(const m of ['image','no-tools','duplicate','openrouter/auto'])assert.throws(()=>a.approvePool(x.id,[m]),/MODEL_POOL_CONFIG/);
 a.approvePool(x.id,['text-tools','unknown']);assert.deepEqual(a.list()[0].approvedModels,['text-tools','unknown']);assert.equal(calls,1);
 now+=900000;assert.throws(()=>a.suggestPool(x.id),/CATALOG_REFRESH_REQUIRED/);
});
test('authenticated catalog refusal disables stale account routes but does not poison other accounts',async()=>{
 let auth=true,calls=0;const a=createByokAccounts({fetchImpl:async()=>{calls++;return auth?Response.json({data:[{id:'one'}]}):new Response('',{status:401});}});
 const x=a.add({provider:'groq',apiKey:'FIXTURE_CATALOG_REFUSAL_KEY',model:'one',approved:true});const y=a.add({provider:'gemini',apiKey:'FIXTURE_OTHER_ACCOUNT_KEY',model:'two',approved:true});
 await a.discover(x.id);auth=false;await assert.rejects(a.discover(x.id),e=>e.code==='AUTHENTICATION');const row=a.list().find(r=>r.id===x.id);assert.equal(row.health,'disabled');assert.equal(row.catalog,null);assert.throws(()=>a.createAdapter(x.id));assert.equal(a.choose({strategy:'balanced'}).id,y.id);assert.equal(calls,2);
});
