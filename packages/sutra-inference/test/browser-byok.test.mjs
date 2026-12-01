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
 assert.equal(seen.init.signal.aborted,false,'successful browser transport must not be marked aborted during cleanup');
 assert.equal(result.toolCalls[0].function.name,'critic');
 assert.equal(adapter.endpoint,'https://example.test/v1/chat/completions');
 assert.ok(!JSON.stringify(adapter).includes('SECRET_BROWSER_KEY'));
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
