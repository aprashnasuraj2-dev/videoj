import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserByokAdapter,inspectBrowserModelConfig} from '../browser-byok.js';

test('browser BYOK sends credential only to exact configured CORS endpoint and parses tool calls',async()=>{
 let seen;
 const fetchImpl=async(url,init)=>{
  seen={url,init};
  return new Response(JSON.stringify({choices:[{message:{content:'',tool_calls:[{id:'x',type:'function',function:{name:'critic',arguments:'{"request":"check"}'}}]}}]}),{status:200,headers:{'Content-Type':'application/json'}});
 };
 const adapter=createBrowserByokAdapter({baseUrl:'https://example.test/v1',model:'demo/model',apiKey:'SECRET_BROWSER_KEY',providerLabel:'browser_byok',fetchImpl});
 const result=await adapter.chat({messages:[{role:'user',content:'hello'}],tools:[{type:'function',function:{name:'critic',parameters:{type:'object'}}}]});
 assert.equal(seen.url,'https://example.test/v1/chat/completions');
 assert.equal(seen.init.credentials,'omit');
 assert.equal(seen.init.redirect,'error');
 assert.equal(seen.init.headers.Authorization,'Bearer SECRET_BROWSER_KEY');
 assert.equal(JSON.parse(seen.init.body).tool_choice,'auto');
 assert.equal(seen.init.signal.aborted,false,'successful browser transport must not be marked aborted during cleanup');
 assert.equal(result.toolCalls[0].function.name,'critic');
 assert.equal(adapter.endpoint,'https://example.test/v1/chat/completions');
 assert.ok(!JSON.stringify(adapter).includes('SECRET_BROWSER_KEY'));
});

test('browser BYOK can force only an offered named tool without exposing raw provider control',async()=>{
 let calls=0,wire;
 const a=createBrowserByokAdapter({baseUrl:'https://example.test/v1',model:'demo/model',maxCalls:2,fetchImpl:async(url,init)=>{calls++;wire=JSON.parse(init.body);return Response.json({choices:[{finish_reason:'tool_calls',message:{content:null,tool_calls:[{id:'c1',type:'function',function:{name:'check',arguments:'{"value":"ready"}'}}]}}]});}});
 const tools=[{type:'function',function:{name:'check',parameters:{type:'object'}}}];
 const r=await a.chat({messages:[{role:'user',content:'probe'}],tools,toolChoice:'check'});assert.equal(r.toolCalls[0].function.name,'check');assert.deepEqual(wire.tool_choice,{type:'function',function:{name:'check'}});assert.equal(calls,1);
 await assert.rejects(a.chat({messages:[{role:'user',content:'probe'}],tools,toolChoice:'other'}),e=>e.code==='TOOL_CHOICE');assert.equal(calls,1);a.revoke();
});

test('browser BYOK accepts loopback HTTP and refuses arbitrary insecure or credentialed origins',()=>{
 assert.equal(inspectBrowserModelConfig({baseUrl:'http://localhost:11434/v1',model:'qwen3'}).endpoint,'http://localhost:11434/v1/chat/completions');
 assert.throws(()=>inspectBrowserModelConfig({baseUrl:'http://example.com/v1',model:'x'}));
 assert.throws(()=>inspectBrowserModelConfig({baseUrl:'https://u:p@example.com/v1',model:'x'}));
});

test('browser provider enforces requested output token cap, call budget, input cap and revocation',async()=>{
 let calls=0;const a=createBrowserByokAdapter({baseUrl:'https://example.test/v1',model:'demo/model',maxCalls:1,maxOutputTokens:64,maxInputBytes:512,fetchImpl:async(url,init)=>{calls++;assert.equal(JSON.parse(init.body).max_tokens,64);return new Response(JSON.stringify({choices:[{message:{content:'ok'},finish_reason:'stop'}]}),{headers:{'Content-Type':'application/json'}});}});
 await assert.rejects(a.chat({messages:[{role:'user',content:'x'.repeat(1000)}]}),e=>e.code==='INPUT_LIMIT');assert.equal(calls,0);
 await a.chat({messages:[{role:'user',content:'hello'}]});assert.deepEqual(a.budget(),{attemptedCalls:1,reservedOutputTokens:64,remainingCalls:0,usage:'unverified'});
 await assert.rejects(a.chat({messages:[]}),e=>e.code==='CALL_LIMIT');a.revoke();await assert.rejects(a.chat({messages:[]}),e=>e.code==='CANCELLED');assert.equal(calls,1);
});
test('browser provider failures are specific, never retried or silently replaced',async()=>{
 for(const [status,code] of [[401,'AUTHENTICATION'],[402,'PAYMENT_REQUIRED'],[403,'FORBIDDEN'],[404,'MODEL_OR_ENDPOINT_NOT_FOUND'],[429,'QUOTA'],[503,'UNAVAILABLE']]){
 let calls=0;const a=createBrowserByokAdapter({baseUrl:'https://example.test/v1',model:'demo/model',fetchImpl:async()=>{calls++;return new Response('secret error',{status});}});await assert.rejects(a.chat({messages:[]}),e=>e.code===code&&!e.message.includes('secret error'));assert.equal(calls,1);}
 const a=createBrowserByokAdapter({baseUrl:'https://example.test/v1',model:'demo/model',fetchImpl:async()=>new Response(JSON.stringify({choices:[{message:{content:'truncated'},finish_reason:'length'}]}),{headers:{'Content-Type':'application/json'}})});await assert.rejects(a.chat({messages:[]}),e=>e.code==='INCOMPLETE_RESULT');
});
test('revoking browser connection fences a transport which ignores abort',async()=>{
 let release;const a=createBrowserByokAdapter({baseUrl:'https://example.test/v1',model:'demo/model',fetchImpl:()=>new Promise(r=>{release=r;})});
 const call=a.chat({messages:[]});await Promise.resolve();a.revoke();await assert.rejects(call,e=>e.code==='CANCELLED');let cancelled=0;release(new Response(new ReadableStream({cancel(){cancelled++;}}),{headers:{'Content-Type':'application/json'}}));await new Promise(r=>setTimeout(r,0));assert.equal(cancelled,1);
});

test('Groq terminal native usage is admitted only after complete SSE, with matching standard counters when both exist',async()=>{
 const usage={prompt_tokens:9,completion_tokens:4,total_tokens:13};
 const frame=x=>'data: '+JSON.stringify(x)+'\n\n';
 let variant='native',calls=0;
 const a=createBrowserByokAdapter({baseUrl:'https://api.groq.com/openai/v1',providerLabel:'groq',model:'fixture',apiKey:'SYNTHETIC_GROQ_USAGE_KEY',stream:true,fetchImpl:async(url,init)=>{
  calls++;assert.equal(JSON.parse(init.body).stream_options,undefined);
  const x={model:'fixture',choices:[{index:0,delta:{content:'Answer'},finish_reason:'stop'}],x_groq:{usage:{...usage,private_metadata:'NOT_EXPORTED'}}};
  if(variant==='matching')x.usage={...usage};
  if(variant==='conflict')x.usage={prompt_tokens:9,completion_tokens:5,total_tokens:14};
  if(variant==='early')x.choices[0].finish_reason=null;
  if(variant==='malformed')x.x_groq.usage.total_tokens=1;
  return new Response(frame(x)+(variant==='truncated'?'':'data: [DONE]\n\n'),{headers:{'Content-Type':'text/event-stream'}});
 }});
 for(const v of ['native','matching']){variant=v;const r=await a.chat({messages:[]});assert.deepEqual(r.usage,{promptTokens:9,completionTokens:4,totalTokens:13});assert.doesNotMatch(JSON.stringify(r),/NOT_EXPORTED/);}
 for(const v of ['conflict','early','malformed','truncated']){variant=v;await assert.rejects(a.chat({messages:[]}));}
 assert.equal(calls,6);a.revoke();
});
test('provider-specific browser wire requests usage and NVIDIA non-thinking mode without changing generic profiles',async()=>{
 for(const [providerLabel,stream] of [['openrouter',true],['openrouter',false],['nvidia',true],['custom',true]]){
  const a=createBrowserByokAdapter({baseUrl:'https://example.test/v1',providerLabel,model:'fixture',stream,fetchImpl:async(url,init)=>{
   const b=JSON.parse(init.body);assert.deepEqual(b.stream_options,stream&&['openrouter','nvidia'].includes(providerLabel)?{include_usage:true}:undefined);assert.deepEqual(b.chat_template_kwargs,providerLabel==='nvidia'?{enable_thinking:false}:undefined);
   return stream?new Response('data: {"choices":[{"index":0,"delta":{"content":"Answer"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n',{headers:{'Content-Type':'text/event-stream'}}):Response.json({choices:[{message:{content:'Answer'},finish_reason:'stop'}]});
  }});
  const r=await a.chat({messages:[]});assert.equal(r.content,'Answer');assert.equal(r.usage??null,null);a.revoke();
 }
});
