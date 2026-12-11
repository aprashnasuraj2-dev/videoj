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
 const m=a.createAdapter(x.id);const r=await m.chat({messages:[{role:'user',content:'test'}]});assert.equal(r.toolCalls[0].function.arguments,'{"request":"study"}');assert.equal(r.reportedModel,'paid-model');assert.equal(r.usage.totalTokens,9);truncated=true;await assert.rejects(m.chat({messages:[]}));m.revoke();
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
 const a=createByokAccounts({fetchImpl:async(url)=>{assert.equal(url,'https://openrouter.ai/api/v1/models');return Response.json({data:[{id:'paid-model',pricing:{prompt:'0.1',completion:'0.1'}},{id:'free-model',pricing:{prompt:'0',completion:'0'}},{id:'not-approved'}]});}});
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
 let calls=0;const a=createByokAccounts({fetchImpl:async(url,init)=>{calls++;const body=JSON.parse(init.body);assert.equal(body.max_tokens,128);assert.equal(body.tools[0].function.name,'check');return Response.json({model:'paid-model',choices:[{finish_reason:'tool_calls',message:{content:null,tool_calls:[{id:'probe1',type:'function',function:{name:'check',arguments:'{"value":"ready"}'}}]}}]});}});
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
