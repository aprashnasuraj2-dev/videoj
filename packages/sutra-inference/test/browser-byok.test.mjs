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
