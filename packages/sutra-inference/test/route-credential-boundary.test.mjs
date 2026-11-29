import test from 'node:test';
import assert from 'node:assert/strict';
import {createProtocolWorkspace} from '../protocol-workspace.js';
test('enrolled credential in approved endpoint metadata refuses before transport',async()=>{
 const credential='SYNTHETIC_ROUTE_CANARY_12345678';let calls=0,seed=1;
 const limits={maxCalls:2,maxInputBytes:50000,maxOutputTokens:1024,maxConcurrent:1};
 const workspace=createProtocolWorkspace({connections:[{id:'custom',label:'Local model',protocol:'ollama-chat-json',transportClass:'local',endpoint:'http://127.0.0.1:11434/api/'+credential,models:['local/model']}],globalLimits:limits,defaultProfileLimits:limits,randomBytes:n=>new Uint8Array(n).fill(seed++),clock:()=>0,exchange:async()=>{calls++;throw Error('unexpected contact');}});
 const handle=workspace.addProfile({providerId:'custom',label:'Operator',credential}).handle;
 await assert.rejects(workspace.execute({handle,model:'local/model',inputBytes:20,maxOutputTokens:128,operation:{question:'Test'}}),e=>e.code==='SECRET_ECHO'&&!e.message.includes(credential));assert.equal(calls,0);
});

test('alternate and split canaries in outgoing model data refuse before contact',async()=>{
 const credential='SYNTHETIC_ROUTE_CANARY_12345678';let calls=0,seed=1;
 const limits={maxCalls:2,maxInputBytes:50000,maxOutputTokens:1024,maxConcurrent:1};
 const w=createProtocolWorkspace({connections:[{id:'custom',label:'Local model',protocol:'ollama-chat-json',transportClass:'local',endpoint:'http://127.0.0.1:11434/api/chat',models:['local/model']}],globalLimits:limits,defaultProfileLimits:limits,randomBytes:n=>new Uint8Array(n).fill(seed++),clock:()=>0,exchange:async()=>{calls++;throw Error('unexpected contact');}});
 const handle=w.addProfile({providerId:'custom',label:'Operator',credential}).handle;
 for(const operation of [{question:Buffer.from(credential).toString('base64url')},{question:credential.replaceAll('_','%5f')},{parts:[credential.slice(0,10),credential.slice(10,20),credential.slice(20)]},{nested:{first:credential.slice(0,15),second:[credential.slice(15)]}}]){
  await assert.rejects(w.execute({handle,model:'local/model',inputBytes:20,maxOutputTokens:128,operation}),e=>e.code==='SECRET_ECHO'&&!e.message.includes(credential));
 }
 assert.equal(calls,0);assert.equal(w.budgetSnapshot().global.used.calls,0);
});
test('alternate and split provider responses cannot publish and reservation stays charged',async()=>{
 const credential='SYNTHETIC_ROUTE_CANARY_12345678';let seed=1,calls=0;
 const limits={maxCalls:2,maxInputBytes:50000,maxOutputTokens:1024,maxConcurrent:1};
 const encoded=Buffer.from(credential).toString('base64');
 const w=createProtocolWorkspace({connections:[{id:'custom',label:'Hosted model',protocol:'anthropic-messages-json',transportClass:'hosted',endpoint:'https://api.example.com/v1/messages',models:['model']}],globalLimits:limits,defaultProfileLimits:limits,randomBytes:n=>new Uint8Array(n).fill(seed++),clock:()=>0,exchange:async()=>{calls++;return {status:200,bodyText:JSON.stringify({type:'message',role:'assistant',stop_reason:'end_turn',content:[{type:'text',text:encoded.slice(0,12)},{type:'text',text:encoded.slice(12)}],usage:{output_tokens:12}})};}});
 const handle=w.addProfile({providerId:'custom',label:'Operator',credential}).handle;
 await assert.rejects(w.execute({handle,model:'model',inputBytes:20,maxOutputTokens:128,operation:{question:'safe request'}}),e=>e.code==='SECRET_ECHO'&&!e.message.includes(encoded));
 assert.equal(calls,1);const used=w.budgetSnapshot().global.used;assert.equal(used.calls,1);assert.equal(used.unknown,1);assert.equal(used.actualOutputTokens,0);
});
