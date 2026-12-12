import test from 'node:test';import assert from 'node:assert/strict';
import {createAnthropicByokAdapter} from './anthropic-byok.js';
const frame=(type,data={})=>'event: '+type+'\ndata: '+JSON.stringify({type,...data})+'\n\n';
const start=()=>frame('message_start',{message:{type:'message',role:'assistant',model:'claude-fixture',content:[],stop_reason:null,usage:{input_tokens:10,output_tokens:1,cache_read_input_tokens:3}}});
const toolStart=()=>frame('content_block_start',{index:0,content_block:{type:'tool_use',id:'toolu_fixture',name:'analyst',input:{}}});
const delta=partial_json=>frame('content_block_delta',{index:0,delta:{type:'input_json_delta',partial_json}});
const close=()=>frame('content_block_stop',{index:0});
const end=reason=>frame('message_delta',{delta:{stop_reason:reason},usage:{output_tokens:5}})+frame('message_stop');
const response=body=>new Response(body,{headers:{'Content-Type':'text/event-stream'}});
const args={messages:[{role:'user',content:'Explain learning'}],tools:[{type:'function',function:{name:'analyst',description:'Review',parameters:{type:'object'}}}]};
test('native Claude named SSE, fragmented tool input and cumulative usage',async()=>{
 const progress=[];const key='SYNTHETIC_CLAUDE_SSE_KEY';let calls=0;
 const a=createAnthropicByokAdapter({apiKey:key,model:'claude-fixture',stream:true,fetchImpl:async(url,init)=>{
  calls++;assert.equal(url,'https://api.anthropic.com/v1/messages');assert.equal(init.headers['x-api-key'],key);assert.equal(init.redirect,'error');assert.equal(init.credentials,'omit');assert.equal(JSON.parse(init.body).stream,true);
  return response(start()+toolStart()+delta('{"request":')+frame('ping')+delta('"review"}')+close()+end('tool_use'));
 }});
 const r=await a.chat({...args,onProgress:p=>progress.push(p)});assert.equal(r.toolCalls[0].function.arguments,'{"request":"review"}');assert.equal(r.reportedModel,'claude-fixture');assert.deepEqual(r.usage,{promptTokens:13,completionTokens:5,totalTokens:18});assert.deepEqual(progress.at(-1),{events:8,contentChars:0,toolFragments:2});assert.equal(calls,1);a.revoke();
});
test('native Claude text SSE and strict terminal refusal',async()=>{
 const text=start()+frame('content_block_start',{index:0,content_block:{type:'text',text:''}})+frame('content_block_delta',{index:0,delta:{type:'text_delta',text:'Useful answer.'}})+close();
 const good=createAnthropicByokAdapter({apiKey:'FIXTURE_CLAUDE_KEY',model:'claude-fixture',stream:true,fetchImpl:async()=>response(text+end('end_turn'))});
 assert.equal((await good.chat(args)).content,'Useful answer.');good.revoke();
 for(const body of [text,text+end('max_tokens'),start()+toolStart()+delta('{"request":1,"request":2}')+close()+end('tool_use'),start()+frame('content_block_start',{index:0,content_block:{type:'thinking',thinking:'not admitted'}}),start()+frame('error',{error:{type:'overloaded_error'}}),start()+toolStart()+delta('{}')+close()+end('end_turn'),text+frame('message_delta',{delta:{stop_reason:'end_turn'},usage:{output_tokens:0}})+frame('message_stop')]){
  const a=createAnthropicByokAdapter({apiKey:'FIXTURE_CLAUDE_KEY',model:'claude-fixture',stream:true,fetchImpl:async()=>response(body)});
  await assert.rejects(a.chat(args));a.revoke();
 }
});
