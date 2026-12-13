import test from 'node:test';
import assert from 'node:assert/strict';
import {compileNetwork,runNetwork} from '../index.js';
import {createDeclaredPeerMcp,validateDeclaredPeerMcp} from '../external-mcp.js';
import {createConsentInspector} from '../../sutra-consent/index.js';

const origin='https://peer.example';
const endpoint=origin+'/api/mcp';
const peerUrl=origin+'/agents/deadline_desk';
const findSchema={type:'object',properties:{withinDays:{type:'integer',minimum:1,maximum:366},deadlineFrom:{type:'string',pattern:'^\\d{4}-\\d{2}-\\d{2}
const planSchema={type:'object',properties:{ids:{type:'array',items:{type:'string'},maxItems:8}},required:['ids'],additionalProperties:false};
const declared=['find_open_calls','plan_deadlines'];

function toolRows(){
 return [
  {name:'find_open_calls',description:'Read open calls from the public board.',inputSchema:findSchema,annotations:{readOnlyHint:true,openWorldHint:false}},
  {name:'plan_deadlines',description:'Read back-planned dates for selected public calls.',inputSchema:planSchema,annotations:{readOnlyHint:true,openWorldHint:false}},
  {name:'write_shortlist',description:'Write private state.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:false,destructiveHint:true}}
 ];
}
function rpcTransport(log,{mutate=()=>{}}={}){
 return async(url,opts={})=>{
  assert.equal(url,endpoint);assert.equal(opts.method,'POST');assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');
  assert.equal(opts.headers.Authorization,undefined);assert.equal(opts.headers['MCP-Protocol-Version'],'2026-07-28');
  const body=JSON.parse(opts.body);log.push({url,opts,body});
  let result;
  if(body.method==='tools/list')result={tools:toolRows(),nextCursor:null};
  else if(body.method==='tools/call'){
   assert.ok(declared.includes(body.params.name));assert.equal(opts.headers['Mcp-Name'],body.params.name);
   result={content:[{type:'text',text:body.params.name==='find_open_calls'?'Open Agentic Web Challenge closes January 11, 2027.':'Start drafting seven days before submit-by.'}]};
  }else throw Error('unexpected rpc '+body.method);
  const payload={jsonrpc:'2.0',id:body.id,result};mutate(payload,body);
  return Response.json(payload);
 };
}

test('declared peer MCP normalizes only the canonical ISO date pattern without executing remote regex',async()=>{
 const calls=[],client=createDeclaredPeerMcp({url:endpoint,toolNames:declared,expectedOrigin:origin,fetchImpl:rpcTransport(calls)});
 const tools=await client.listTools();
 const find=tools.find(t=>t.name==='find_open_calls');
 assert.equal(find.inputSchema.properties.deadlineFrom.pattern,undefined);
 assert.equal(find.inputSchema.properties.deadlineFrom.format,'date');
 assert.equal(find.inputSchema.properties.deadlineTo.format,'date');
 const result=JSON.parse(await client.callTool('find_open_calls',{withinDays:30,deadlineFrom:'2026-12-13',deadlineTo:'2027-01-11'}));
 assert.equal(result.tool,'find_open_calls');
 await assert.rejects(client.callTool('find_open_calls',{deadlineFrom:'2026-99-99'}),e=>e.code==='MCP_ARGUMENTS');
});

test('declared peer MCP exposes only publisher-selected discovered read tools',async()=>{
 const calls=[],client=createDeclaredPeerMcp({url:endpoint,toolNames:declared,expectedOrigin:origin,fetchImpl:rpcTransport(calls)});
 const tools=await client.listTools();
 assert.deepEqual(tools.map(t=>t.name),declared);assert.equal(calls.length,1);
 assert.ok(!tools.some(t=>t.name==='write_shortlist'));
 const result=JSON.parse(await client.callTool('find_open_calls',{withinDays:30}));
 assert.equal(result.sourceType,'peer_same_origin_mcp_unverified');assert.equal(result.truthStatus,'unverified');assert.equal(result.tool,'find_open_calls');
 assert.match(result.content[0].text,/January 11/);assert.equal(calls.length,2);
 await assert.rejects(client.callTool('write_shortlist',{}),e=>e.code==='MCP_TOOL');
});

test('peer MCP descriptor is exact-origin, bounded, read-only and credentialless',async()=>{
 for(const cfg of [
  {url:'https://other.example/api/mcp',toolNames:declared,expectedOrigin:origin},
  {url:origin+'/api/mcp?token=x',toolNames:declared,expectedOrigin:origin},
  {url:origin+'/write',toolNames:declared,expectedOrigin:origin},
  {url:endpoint,toolNames:[],expectedOrigin:origin},
  {url:endpoint,toolNames:['bad tool'],expectedOrigin:origin}
 ])assert.throws(()=>validateDeclaredPeerMcp(cfg));
 for(const mutate of [
  payload=>{payload.result.tools.find(x=>x.name==='find_open_calls').annotations.readOnlyHint=false;},
  payload=>{payload.result.tools.find(x=>x.name==='find_open_calls').annotations.destructiveHint=true;},
  payload=>{payload.result.tools.find(x=>x.name==='find_open_calls').inputSchema={type:'object'};},
  payload=>{payload.result.tools=payload.result.tools.filter(x=>x.name!=='plan_deadlines');}
 ]){
  const client=createDeclaredPeerMcp({url:endpoint,toolNames:declared,expectedOrigin:origin,fetchImpl:rpcTransport([],{mutate})});
  await assert.rejects(client.listTools(),e=>e.code==='MCP_TOOLS');
 }
 for(const pattern of ['.*','^(a+)+
  const body=JSON.parse(opts.body);return Response.json({jsonrpc:'2.0',id:body.id,result:{tools:toolRows()}},{headers:{'Mcp-Session-Id':'forbidden'}});
 }});
 await assert.rejects(sessionClient.listTools(),e=>e.code==='MCP_RESPONSE');
});

test('network compiler admits declared same-origin peer MCP only under the peer publisher origin',()=>{
 const graph={metadata:{description:'Peer MCP fixture.'},tools:[{
  name:'reader',function:{description:'Read public calls.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Use the declared MCP reader only.',tools:[{url:endpoint,tools:['find_open_calls']}]
 }]};
 assert.doesNotThrow(()=>compileNetwork(graph,{name:'peer',frontMan:'reader',peerMcpOrigin:origin}));
 assert.throws(()=>compileNetwork(graph,{name:'peer',frontMan:'reader'}),e=>e.code==='TOOLS');
 const cross=structuredClone(graph);cross.tools[0].tools=[{url:'https://other.example/api/mcp',tools:['find_open_calls']}];
 assert.throws(()=>compileNetwork(cross,{name:'peer',frontMan:'reader',peerMcpOrigin:origin}),e=>e.code==='TOOLS');
});

test('peer composition can use its same-origin read-only MCP without inheriting a second consent card',async()=>{
 const root={metadata:{description:'Caller fixture.'},tools:[{
  name:'caller',function:{description:'Ask independent specialist.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Delegate the public deadline question.',tools:[peerUrl]
 }]};
 const peer={metadata:{description:'Independent deadline reader.'},tools:[{
  name:'deadline_reader',function:{description:'Read the public deadline board.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Use mcp_find_open_calls and return only the public result.',tools:[{url:endpoint,tools:['find_open_calls']}]
 }]};
 const manifest={networks:[{name:'deadline_desk',front_man:'deadline_reader',hocon:'./deadline_desk.network.json'}]};
 const contacts=[],consents=[];
 const inspector=createConsentInspector({decide:async contact=>{consents.push(contact.kind);return {decision:'allow',scope:'once'};}});
 const fetchImpl=async(url,opts={})=>{
  if(opts.method==='POST'){contacts.push('mcp:'+JSON.parse(opts.body).method);return rpcTransport([])(url,opts);}
  contacts.push(url);
  return Response.json(url.endsWith('agent-manifest.json')?manifest:peer);
 };
 let sequence=0;
 const model={mode:'scripted-test',async chat({messages,tools}){
  sequence++;const names=tools.map(t=>t.function.name),last=[...messages].reverse().find(m=>m.role==='tool');
  const mcp=names.find(n=>n==='mcp_find_open_calls');
  if(mcp){
   if(!last)return {content:'',toolCalls:[{id:'mcp-'+sequence,type:'function',function:{name:mcp,arguments:JSON.stringify({withinDays:30})}}]};
   return {content:'Peer grounded answer: '+last.content,toolCalls:[]};
  }
  const remote=names.find(n=>!n.startsWith('mcp_'));
  if(remote){
   if(!last)return {content:'',toolCalls:[{id:'peer-'+sequence,type:'function',function:{name:remote,arguments:JSON.stringify({request:'Which open challenge closes soon?'})}}]};
   return {content:'Caller final answer: '+last.content,toolCalls:[]};
  }
  throw Error('unexpected tool table');
 }};
 const result=await runNetwork({definition:root,name:'caller_network',frontMan:'caller',request:'Find an open challenge deadline.',model,peerRuntime:{inspector,fetchImpl},limits:{maxDepth:3,maxAgents:4,maxModelCalls:6,maxSteps:4,maxToolCalls:4,timeoutMs:15000}});
 assert.match(result.text,/Caller final answer/);assert.match(result.text,/January 11/);
 assert.equal(result.completedPeerInvocations.length,1);assert.equal(result.completedPeerInvocations[0].origin,origin);
 assert.deepEqual(consents,['peer_manifest','peer_graph'],'same-origin MCP is within the already-approved peer trust boundary');
 assert.deepEqual(contacts,[origin+'/agents/agent-manifest.json',origin+'/agents/deadline_desk.network.json','mcp:tools/list','mcp:tools/call']);
 assert.equal(result.modelCalls,4);
});
},deadlineTo:{type:'string',pattern:'^\\d{4}-\\d{2}-\\d{2}
const planSchema={type:'object',properties:{ids:{type:'array',items:{type:'string'},maxItems:8}},required:['ids'],additionalProperties:false};
const declared=['find_open_calls','plan_deadlines'];

function toolRows(){
 return [
  {name:'find_open_calls',description:'Read open calls from the public board.',inputSchema:findSchema,annotations:{readOnlyHint:true,openWorldHint:false}},
  {name:'plan_deadlines',description:'Read back-planned dates for selected public calls.',inputSchema:planSchema,annotations:{readOnlyHint:true,openWorldHint:false}},
  {name:'write_shortlist',description:'Write private state.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:false,destructiveHint:true}}
 ];
}
function rpcTransport(log,{mutate=()=>{}}={}){
 return async(url,opts={})=>{
  assert.equal(url,endpoint);assert.equal(opts.method,'POST');assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');
  assert.equal(opts.headers.Authorization,undefined);assert.equal(opts.headers['MCP-Protocol-Version'],'2026-07-28');
  const body=JSON.parse(opts.body);log.push({url,opts,body});
  let result;
  if(body.method==='tools/list')result={tools:toolRows(),nextCursor:null};
  else if(body.method==='tools/call'){
   assert.ok(declared.includes(body.params.name));assert.equal(opts.headers['Mcp-Name'],body.params.name);
   result={content:[{type:'text',text:body.params.name==='find_open_calls'?'Open Agentic Web Challenge closes January 11, 2027.':'Start drafting seven days before submit-by.'}]};
  }else throw Error('unexpected rpc '+body.method);
  const payload={jsonrpc:'2.0',id:body.id,result};mutate(payload,body);
  return Response.json(payload);
 };
}

test('declared peer MCP exposes only publisher-selected discovered read tools',async()=>{
 const calls=[],client=createDeclaredPeerMcp({url:endpoint,toolNames:declared,expectedOrigin:origin,fetchImpl:rpcTransport(calls)});
 const tools=await client.listTools();
 assert.deepEqual(tools.map(t=>t.name),declared);assert.equal(calls.length,1);
 assert.ok(!tools.some(t=>t.name==='write_shortlist'));
 const result=JSON.parse(await client.callTool('find_open_calls',{withinDays:30}));
 assert.equal(result.sourceType,'peer_same_origin_mcp_unverified');assert.equal(result.truthStatus,'unverified');assert.equal(result.tool,'find_open_calls');
 assert.match(result.content[0].text,/January 11/);assert.equal(calls.length,2);
 await assert.rejects(client.callTool('write_shortlist',{}),e=>e.code==='MCP_TOOL');
});

test('peer MCP descriptor is exact-origin, bounded, read-only and credentialless',async()=>{
 for(const cfg of [
  {url:'https://other.example/api/mcp',toolNames:declared,expectedOrigin:origin},
  {url:origin+'/api/mcp?token=x',toolNames:declared,expectedOrigin:origin},
  {url:origin+'/write',toolNames:declared,expectedOrigin:origin},
  {url:endpoint,toolNames:[],expectedOrigin:origin},
  {url:endpoint,toolNames:['bad tool'],expectedOrigin:origin}
 ])assert.throws(()=>validateDeclaredPeerMcp(cfg));
 for(const mutate of [
  payload=>{payload.result.tools.find(x=>x.name==='find_open_calls').annotations.readOnlyHint=false;},
  payload=>{payload.result.tools.find(x=>x.name==='find_open_calls').annotations.destructiveHint=true;},
  payload=>{payload.result.tools.find(x=>x.name==='find_open_calls').inputSchema={type:'object'};},
  payload=>{payload.result.tools=payload.result.tools.filter(x=>x.name!=='plan_deadlines');}
 ]){
  const client=createDeclaredPeerMcp({url:endpoint,toolNames:declared,expectedOrigin:origin,fetchImpl:rpcTransport([],{mutate})});
  await assert.rejects(client.listTools(),e=>e.code==='MCP_TOOLS');
 }
 const sessionClient=createDeclaredPeerMcp({url:endpoint,toolNames:['find_open_calls'],expectedOrigin:origin,fetchImpl:async(url,opts)=>{
  const body=JSON.parse(opts.body);return Response.json({jsonrpc:'2.0',id:body.id,result:{tools:toolRows()}},{headers:{'Mcp-Session-Id':'forbidden'}});
 }});
 await assert.rejects(sessionClient.listTools(),e=>e.code==='MCP_RESPONSE');
});

test('network compiler admits declared same-origin peer MCP only under the peer publisher origin',()=>{
 const graph={metadata:{description:'Peer MCP fixture.'},tools:[{
  name:'reader',function:{description:'Read public calls.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Use the declared MCP reader only.',tools:[{url:endpoint,tools:['find_open_calls']}]
 }]};
 assert.doesNotThrow(()=>compileNetwork(graph,{name:'peer',frontMan:'reader',peerMcpOrigin:origin}));
 assert.throws(()=>compileNetwork(graph,{name:'peer',frontMan:'reader'}),e=>e.code==='TOOLS');
 const cross=structuredClone(graph);cross.tools[0].tools=[{url:'https://other.example/api/mcp',tools:['find_open_calls']}];
 assert.throws(()=>compileNetwork(cross,{name:'peer',frontMan:'reader',peerMcpOrigin:origin}),e=>e.code==='TOOLS');
});

test('peer composition can use its same-origin read-only MCP without inheriting a second consent card',async()=>{
 const root={metadata:{description:'Caller fixture.'},tools:[{
  name:'caller',function:{description:'Ask independent specialist.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Delegate the public deadline question.',tools:[peerUrl]
 }]};
 const peer={metadata:{description:'Independent deadline reader.'},tools:[{
  name:'deadline_reader',function:{description:'Read the public deadline board.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Use mcp_find_open_calls and return only the public result.',tools:[{url:endpoint,tools:['find_open_calls']}]
 }]};
 const manifest={networks:[{name:'deadline_desk',front_man:'deadline_reader',hocon:'./deadline_desk.network.json'}]};
 const contacts=[],consents=[];
 const inspector=createConsentInspector({decide:async contact=>{consents.push(contact.kind);return {decision:'allow',scope:'once'};}});
 const fetchImpl=async(url,opts={})=>{
  if(opts.method==='POST'){contacts.push('mcp:'+JSON.parse(opts.body).method);return rpcTransport([])(url,opts);}
  contacts.push(url);
  return Response.json(url.endsWith('agent-manifest.json')?manifest:peer);
 };
 let sequence=0;
 const model={mode:'scripted-test',async chat({messages,tools}){
  sequence++;const names=tools.map(t=>t.function.name),last=[...messages].reverse().find(m=>m.role==='tool');
  const mcp=names.find(n=>n==='mcp_find_open_calls');
  if(mcp){
   if(!last)return {content:'',toolCalls:[{id:'mcp-'+sequence,type:'function',function:{name:mcp,arguments:JSON.stringify({withinDays:30})}}]};
   return {content:'Peer grounded answer: '+last.content,toolCalls:[]};
  }
  const remote=names.find(n=>!n.startsWith('mcp_'));
  if(remote){
   if(!last)return {content:'',toolCalls:[{id:'peer-'+sequence,type:'function',function:{name:remote,arguments:JSON.stringify({request:'Which open challenge closes soon?'})}}]};
   return {content:'Caller final answer: '+last.content,toolCalls:[]};
  }
  throw Error('unexpected tool table');
 }};
 const result=await runNetwork({definition:root,name:'caller_network',frontMan:'caller',request:'Find an open challenge deadline.',model,peerRuntime:{inspector,fetchImpl},limits:{maxDepth:3,maxAgents:4,maxModelCalls:6,maxSteps:4,maxToolCalls:4,timeoutMs:15000}});
 assert.match(result.text,/Caller final answer/);assert.match(result.text,/January 11/);
 assert.equal(result.completedPeerInvocations.length,1);assert.equal(result.completedPeerInvocations[0].origin,origin);
 assert.deepEqual(consents,['peer_manifest','peer_graph'],'same-origin MCP is within the already-approved peer trust boundary');
 assert.deepEqual(contacts,[origin+'/agents/agent-manifest.json',origin+'/agents/deadline_desk.network.json','mcp:tools/list','mcp:tools/call']);
 assert.equal(result.modelCalls,4);
});
}},additionalProperties:false};
const planSchema={type:'object',properties:{ids:{type:'array',items:{type:'string'},maxItems:8}},required:['ids'],additionalProperties:false};
const declared=['find_open_calls','plan_deadlines'];

function toolRows(){
 return [
  {name:'find_open_calls',description:'Read open calls from the public board.',inputSchema:findSchema,annotations:{readOnlyHint:true,openWorldHint:false}},
  {name:'plan_deadlines',description:'Read back-planned dates for selected public calls.',inputSchema:planSchema,annotations:{readOnlyHint:true,openWorldHint:false}},
  {name:'write_shortlist',description:'Write private state.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:false,destructiveHint:true}}
 ];
}
function rpcTransport(log,{mutate=()=>{}}={}){
 return async(url,opts={})=>{
  assert.equal(url,endpoint);assert.equal(opts.method,'POST');assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');
  assert.equal(opts.headers.Authorization,undefined);assert.equal(opts.headers['MCP-Protocol-Version'],'2026-07-28');
  const body=JSON.parse(opts.body);log.push({url,opts,body});
  let result;
  if(body.method==='tools/list')result={tools:toolRows(),nextCursor:null};
  else if(body.method==='tools/call'){
   assert.ok(declared.includes(body.params.name));assert.equal(opts.headers['Mcp-Name'],body.params.name);
   result={content:[{type:'text',text:body.params.name==='find_open_calls'?'Open Agentic Web Challenge closes January 11, 2027.':'Start drafting seven days before submit-by.'}]};
  }else throw Error('unexpected rpc '+body.method);
  const payload={jsonrpc:'2.0',id:body.id,result};mutate(payload,body);
  return Response.json(payload);
 };
}

test('declared peer MCP exposes only publisher-selected discovered read tools',async()=>{
 const calls=[],client=createDeclaredPeerMcp({url:endpoint,toolNames:declared,expectedOrigin:origin,fetchImpl:rpcTransport(calls)});
 const tools=await client.listTools();
 assert.deepEqual(tools.map(t=>t.name),declared);assert.equal(calls.length,1);
 assert.ok(!tools.some(t=>t.name==='write_shortlist'));
 const result=JSON.parse(await client.callTool('find_open_calls',{withinDays:30}));
 assert.equal(result.sourceType,'peer_same_origin_mcp_unverified');assert.equal(result.truthStatus,'unverified');assert.equal(result.tool,'find_open_calls');
 assert.match(result.content[0].text,/January 11/);assert.equal(calls.length,2);
 await assert.rejects(client.callTool('write_shortlist',{}),e=>e.code==='MCP_TOOL');
});

test('peer MCP descriptor is exact-origin, bounded, read-only and credentialless',async()=>{
 for(const cfg of [
  {url:'https://other.example/api/mcp',toolNames:declared,expectedOrigin:origin},
  {url:origin+'/api/mcp?token=x',toolNames:declared,expectedOrigin:origin},
  {url:origin+'/write',toolNames:declared,expectedOrigin:origin},
  {url:endpoint,toolNames:[],expectedOrigin:origin},
  {url:endpoint,toolNames:['bad tool'],expectedOrigin:origin}
 ])assert.throws(()=>validateDeclaredPeerMcp(cfg));
 for(const mutate of [
  payload=>{payload.result.tools.find(x=>x.name==='find_open_calls').annotations.readOnlyHint=false;},
  payload=>{payload.result.tools.find(x=>x.name==='find_open_calls').annotations.destructiveHint=true;},
  payload=>{payload.result.tools.find(x=>x.name==='find_open_calls').inputSchema={type:'object'};},
  payload=>{payload.result.tools=payload.result.tools.filter(x=>x.name!=='plan_deadlines');}
 ]){
  const client=createDeclaredPeerMcp({url:endpoint,toolNames:declared,expectedOrigin:origin,fetchImpl:rpcTransport([],{mutate})});
  await assert.rejects(client.listTools(),e=>e.code==='MCP_TOOLS');
 }
 const sessionClient=createDeclaredPeerMcp({url:endpoint,toolNames:['find_open_calls'],expectedOrigin:origin,fetchImpl:async(url,opts)=>{
  const body=JSON.parse(opts.body);return Response.json({jsonrpc:'2.0',id:body.id,result:{tools:toolRows()}},{headers:{'Mcp-Session-Id':'forbidden'}});
 }});
 await assert.rejects(sessionClient.listTools(),e=>e.code==='MCP_RESPONSE');
});

test('network compiler admits declared same-origin peer MCP only under the peer publisher origin',()=>{
 const graph={metadata:{description:'Peer MCP fixture.'},tools:[{
  name:'reader',function:{description:'Read public calls.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Use the declared MCP reader only.',tools:[{url:endpoint,tools:['find_open_calls']}]
 }]};
 assert.doesNotThrow(()=>compileNetwork(graph,{name:'peer',frontMan:'reader',peerMcpOrigin:origin}));
 assert.throws(()=>compileNetwork(graph,{name:'peer',frontMan:'reader'}),e=>e.code==='TOOLS');
 const cross=structuredClone(graph);cross.tools[0].tools=[{url:'https://other.example/api/mcp',tools:['find_open_calls']}];
 assert.throws(()=>compileNetwork(cross,{name:'peer',frontMan:'reader',peerMcpOrigin:origin}),e=>e.code==='TOOLS');
});

test('peer composition can use its same-origin read-only MCP without inheriting a second consent card',async()=>{
 const root={metadata:{description:'Caller fixture.'},tools:[{
  name:'caller',function:{description:'Ask independent specialist.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Delegate the public deadline question.',tools:[peerUrl]
 }]};
 const peer={metadata:{description:'Independent deadline reader.'},tools:[{
  name:'deadline_reader',function:{description:'Read the public deadline board.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Use mcp_find_open_calls and return only the public result.',tools:[{url:endpoint,tools:['find_open_calls']}]
 }]};
 const manifest={networks:[{name:'deadline_desk',front_man:'deadline_reader',hocon:'./deadline_desk.network.json'}]};
 const contacts=[],consents=[];
 const inspector=createConsentInspector({decide:async contact=>{consents.push(contact.kind);return {decision:'allow',scope:'once'};}});
 const fetchImpl=async(url,opts={})=>{
  if(opts.method==='POST'){contacts.push('mcp:'+JSON.parse(opts.body).method);return rpcTransport([])(url,opts);}
  contacts.push(url);
  return Response.json(url.endsWith('agent-manifest.json')?manifest:peer);
 };
 let sequence=0;
 const model={mode:'scripted-test',async chat({messages,tools}){
  sequence++;const names=tools.map(t=>t.function.name),last=[...messages].reverse().find(m=>m.role==='tool');
  const mcp=names.find(n=>n==='mcp_find_open_calls');
  if(mcp){
   if(!last)return {content:'',toolCalls:[{id:'mcp-'+sequence,type:'function',function:{name:mcp,arguments:JSON.stringify({withinDays:30})}}]};
   return {content:'Peer grounded answer: '+last.content,toolCalls:[]};
  }
  const remote=names.find(n=>!n.startsWith('mcp_'));
  if(remote){
   if(!last)return {content:'',toolCalls:[{id:'peer-'+sequence,type:'function',function:{name:remote,arguments:JSON.stringify({request:'Which open challenge closes soon?'})}}]};
   return {content:'Caller final answer: '+last.content,toolCalls:[]};
  }
  throw Error('unexpected tool table');
 }};
 const result=await runNetwork({definition:root,name:'caller_network',frontMan:'caller',request:'Find an open challenge deadline.',model,peerRuntime:{inspector,fetchImpl},limits:{maxDepth:3,maxAgents:4,maxModelCalls:6,maxSteps:4,maxToolCalls:4,timeoutMs:15000}});
 assert.match(result.text,/Caller final answer/);assert.match(result.text,/January 11/);
 assert.equal(result.completedPeerInvocations.length,1);assert.equal(result.completedPeerInvocations[0].origin,origin);
 assert.deepEqual(consents,['peer_manifest','peer_graph'],'same-origin MCP is within the already-approved peer trust boundary');
 assert.deepEqual(contacts,[origin+'/agents/agent-manifest.json',origin+'/agents/deadline_desk.network.json','mcp:tools/list','mcp:tools/call']);
 assert.equal(result.modelCalls,4);
});
,'^\\d+
  const body=JSON.parse(opts.body);return Response.json({jsonrpc:'2.0',id:body.id,result:{tools:toolRows()}},{headers:{'Mcp-Session-Id':'forbidden'}});
 }});
 await assert.rejects(sessionClient.listTools(),e=>e.code==='MCP_RESPONSE');
});

test('network compiler admits declared same-origin peer MCP only under the peer publisher origin',()=>{
 const graph={metadata:{description:'Peer MCP fixture.'},tools:[{
  name:'reader',function:{description:'Read public calls.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Use the declared MCP reader only.',tools:[{url:endpoint,tools:['find_open_calls']}]
 }]};
 assert.doesNotThrow(()=>compileNetwork(graph,{name:'peer',frontMan:'reader',peerMcpOrigin:origin}));
 assert.throws(()=>compileNetwork(graph,{name:'peer',frontMan:'reader'}),e=>e.code==='TOOLS');
 const cross=structuredClone(graph);cross.tools[0].tools=[{url:'https://other.example/api/mcp',tools:['find_open_calls']}];
 assert.throws(()=>compileNetwork(cross,{name:'peer',frontMan:'reader',peerMcpOrigin:origin}),e=>e.code==='TOOLS');
});

test('peer composition can use its same-origin read-only MCP without inheriting a second consent card',async()=>{
 const root={metadata:{description:'Caller fixture.'},tools:[{
  name:'caller',function:{description:'Ask independent specialist.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Delegate the public deadline question.',tools:[peerUrl]
 }]};
 const peer={metadata:{description:'Independent deadline reader.'},tools:[{
  name:'deadline_reader',function:{description:'Read the public deadline board.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Use mcp_find_open_calls and return only the public result.',tools:[{url:endpoint,tools:['find_open_calls']}]
 }]};
 const manifest={networks:[{name:'deadline_desk',front_man:'deadline_reader',hocon:'./deadline_desk.network.json'}]};
 const contacts=[],consents=[];
 const inspector=createConsentInspector({decide:async contact=>{consents.push(contact.kind);return {decision:'allow',scope:'once'};}});
 const fetchImpl=async(url,opts={})=>{
  if(opts.method==='POST'){contacts.push('mcp:'+JSON.parse(opts.body).method);return rpcTransport([])(url,opts);}
  contacts.push(url);
  return Response.json(url.endsWith('agent-manifest.json')?manifest:peer);
 };
 let sequence=0;
 const model={mode:'scripted-test',async chat({messages,tools}){
  sequence++;const names=tools.map(t=>t.function.name),last=[...messages].reverse().find(m=>m.role==='tool');
  const mcp=names.find(n=>n==='mcp_find_open_calls');
  if(mcp){
   if(!last)return {content:'',toolCalls:[{id:'mcp-'+sequence,type:'function',function:{name:mcp,arguments:JSON.stringify({withinDays:30})}}]};
   return {content:'Peer grounded answer: '+last.content,toolCalls:[]};
  }
  const remote=names.find(n=>!n.startsWith('mcp_'));
  if(remote){
   if(!last)return {content:'',toolCalls:[{id:'peer-'+sequence,type:'function',function:{name:remote,arguments:JSON.stringify({request:'Which open challenge closes soon?'})}}]};
   return {content:'Caller final answer: '+last.content,toolCalls:[]};
  }
  throw Error('unexpected tool table');
 }};
 const result=await runNetwork({definition:root,name:'caller_network',frontMan:'caller',request:'Find an open challenge deadline.',model,peerRuntime:{inspector,fetchImpl},limits:{maxDepth:3,maxAgents:4,maxModelCalls:6,maxSteps:4,maxToolCalls:4,timeoutMs:15000}});
 assert.match(result.text,/Caller final answer/);assert.match(result.text,/January 11/);
 assert.equal(result.completedPeerInvocations.length,1);assert.equal(result.completedPeerInvocations[0].origin,origin);
 assert.deepEqual(consents,['peer_manifest','peer_graph'],'same-origin MCP is within the already-approved peer trust boundary');
 assert.deepEqual(contacts,[origin+'/agents/agent-manifest.json',origin+'/agents/deadline_desk.network.json','mcp:tools/list','mcp:tools/call']);
 assert.equal(result.modelCalls,4);
});
},deadlineTo:{type:'string',pattern:'^\\d{4}-\\d{2}-\\d{2}
const planSchema={type:'object',properties:{ids:{type:'array',items:{type:'string'},maxItems:8}},required:['ids'],additionalProperties:false};
const declared=['find_open_calls','plan_deadlines'];

function toolRows(){
 return [
  {name:'find_open_calls',description:'Read open calls from the public board.',inputSchema:findSchema,annotations:{readOnlyHint:true,openWorldHint:false}},
  {name:'plan_deadlines',description:'Read back-planned dates for selected public calls.',inputSchema:planSchema,annotations:{readOnlyHint:true,openWorldHint:false}},
  {name:'write_shortlist',description:'Write private state.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:false,destructiveHint:true}}
 ];
}
function rpcTransport(log,{mutate=()=>{}}={}){
 return async(url,opts={})=>{
  assert.equal(url,endpoint);assert.equal(opts.method,'POST');assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');
  assert.equal(opts.headers.Authorization,undefined);assert.equal(opts.headers['MCP-Protocol-Version'],'2026-07-28');
  const body=JSON.parse(opts.body);log.push({url,opts,body});
  let result;
  if(body.method==='tools/list')result={tools:toolRows(),nextCursor:null};
  else if(body.method==='tools/call'){
   assert.ok(declared.includes(body.params.name));assert.equal(opts.headers['Mcp-Name'],body.params.name);
   result={content:[{type:'text',text:body.params.name==='find_open_calls'?'Open Agentic Web Challenge closes January 11, 2027.':'Start drafting seven days before submit-by.'}]};
  }else throw Error('unexpected rpc '+body.method);
  const payload={jsonrpc:'2.0',id:body.id,result};mutate(payload,body);
  return Response.json(payload);
 };
}

test('declared peer MCP exposes only publisher-selected discovered read tools',async()=>{
 const calls=[],client=createDeclaredPeerMcp({url:endpoint,toolNames:declared,expectedOrigin:origin,fetchImpl:rpcTransport(calls)});
 const tools=await client.listTools();
 assert.deepEqual(tools.map(t=>t.name),declared);assert.equal(calls.length,1);
 assert.ok(!tools.some(t=>t.name==='write_shortlist'));
 const result=JSON.parse(await client.callTool('find_open_calls',{withinDays:30}));
 assert.equal(result.sourceType,'peer_same_origin_mcp_unverified');assert.equal(result.truthStatus,'unverified');assert.equal(result.tool,'find_open_calls');
 assert.match(result.content[0].text,/January 11/);assert.equal(calls.length,2);
 await assert.rejects(client.callTool('write_shortlist',{}),e=>e.code==='MCP_TOOL');
});

test('peer MCP descriptor is exact-origin, bounded, read-only and credentialless',async()=>{
 for(const cfg of [
  {url:'https://other.example/api/mcp',toolNames:declared,expectedOrigin:origin},
  {url:origin+'/api/mcp?token=x',toolNames:declared,expectedOrigin:origin},
  {url:origin+'/write',toolNames:declared,expectedOrigin:origin},
  {url:endpoint,toolNames:[],expectedOrigin:origin},
  {url:endpoint,toolNames:['bad tool'],expectedOrigin:origin}
 ])assert.throws(()=>validateDeclaredPeerMcp(cfg));
 for(const mutate of [
  payload=>{payload.result.tools.find(x=>x.name==='find_open_calls').annotations.readOnlyHint=false;},
  payload=>{payload.result.tools.find(x=>x.name==='find_open_calls').annotations.destructiveHint=true;},
  payload=>{payload.result.tools.find(x=>x.name==='find_open_calls').inputSchema={type:'object'};},
  payload=>{payload.result.tools=payload.result.tools.filter(x=>x.name!=='plan_deadlines');}
 ]){
  const client=createDeclaredPeerMcp({url:endpoint,toolNames:declared,expectedOrigin:origin,fetchImpl:rpcTransport([],{mutate})});
  await assert.rejects(client.listTools(),e=>e.code==='MCP_TOOLS');
 }
 const sessionClient=createDeclaredPeerMcp({url:endpoint,toolNames:['find_open_calls'],expectedOrigin:origin,fetchImpl:async(url,opts)=>{
  const body=JSON.parse(opts.body);return Response.json({jsonrpc:'2.0',id:body.id,result:{tools:toolRows()}},{headers:{'Mcp-Session-Id':'forbidden'}});
 }});
 await assert.rejects(sessionClient.listTools(),e=>e.code==='MCP_RESPONSE');
});

test('network compiler admits declared same-origin peer MCP only under the peer publisher origin',()=>{
 const graph={metadata:{description:'Peer MCP fixture.'},tools:[{
  name:'reader',function:{description:'Read public calls.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Use the declared MCP reader only.',tools:[{url:endpoint,tools:['find_open_calls']}]
 }]};
 assert.doesNotThrow(()=>compileNetwork(graph,{name:'peer',frontMan:'reader',peerMcpOrigin:origin}));
 assert.throws(()=>compileNetwork(graph,{name:'peer',frontMan:'reader'}),e=>e.code==='TOOLS');
 const cross=structuredClone(graph);cross.tools[0].tools=[{url:'https://other.example/api/mcp',tools:['find_open_calls']}];
 assert.throws(()=>compileNetwork(cross,{name:'peer',frontMan:'reader',peerMcpOrigin:origin}),e=>e.code==='TOOLS');
});

test('peer composition can use its same-origin read-only MCP without inheriting a second consent card',async()=>{
 const root={metadata:{description:'Caller fixture.'},tools:[{
  name:'caller',function:{description:'Ask independent specialist.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Delegate the public deadline question.',tools:[peerUrl]
 }]};
 const peer={metadata:{description:'Independent deadline reader.'},tools:[{
  name:'deadline_reader',function:{description:'Read the public deadline board.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Use mcp_find_open_calls and return only the public result.',tools:[{url:endpoint,tools:['find_open_calls']}]
 }]};
 const manifest={networks:[{name:'deadline_desk',front_man:'deadline_reader',hocon:'./deadline_desk.network.json'}]};
 const contacts=[],consents=[];
 const inspector=createConsentInspector({decide:async contact=>{consents.push(contact.kind);return {decision:'allow',scope:'once'};}});
 const fetchImpl=async(url,opts={})=>{
  if(opts.method==='POST'){contacts.push('mcp:'+JSON.parse(opts.body).method);return rpcTransport([])(url,opts);}
  contacts.push(url);
  return Response.json(url.endsWith('agent-manifest.json')?manifest:peer);
 };
 let sequence=0;
 const model={mode:'scripted-test',async chat({messages,tools}){
  sequence++;const names=tools.map(t=>t.function.name),last=[...messages].reverse().find(m=>m.role==='tool');
  const mcp=names.find(n=>n==='mcp_find_open_calls');
  if(mcp){
   if(!last)return {content:'',toolCalls:[{id:'mcp-'+sequence,type:'function',function:{name:mcp,arguments:JSON.stringify({withinDays:30})}}]};
   return {content:'Peer grounded answer: '+last.content,toolCalls:[]};
  }
  const remote=names.find(n=>!n.startsWith('mcp_'));
  if(remote){
   if(!last)return {content:'',toolCalls:[{id:'peer-'+sequence,type:'function',function:{name:remote,arguments:JSON.stringify({request:'Which open challenge closes soon?'})}}]};
   return {content:'Caller final answer: '+last.content,toolCalls:[]};
  }
  throw Error('unexpected tool table');
 }};
 const result=await runNetwork({definition:root,name:'caller_network',frontMan:'caller',request:'Find an open challenge deadline.',model,peerRuntime:{inspector,fetchImpl},limits:{maxDepth:3,maxAgents:4,maxModelCalls:6,maxSteps:4,maxToolCalls:4,timeoutMs:15000}});
 assert.match(result.text,/Caller final answer/);assert.match(result.text,/January 11/);
 assert.equal(result.completedPeerInvocations.length,1);assert.equal(result.completedPeerInvocations[0].origin,origin);
 assert.deepEqual(consents,['peer_manifest','peer_graph'],'same-origin MCP is within the already-approved peer trust boundary');
 assert.deepEqual(contacts,[origin+'/agents/agent-manifest.json',origin+'/agents/deadline_desk.network.json','mcp:tools/list','mcp:tools/call']);
 assert.equal(result.modelCalls,4);
});
}},additionalProperties:false};
const planSchema={type:'object',properties:{ids:{type:'array',items:{type:'string'},maxItems:8}},required:['ids'],additionalProperties:false};
const declared=['find_open_calls','plan_deadlines'];

function toolRows(){
 return [
  {name:'find_open_calls',description:'Read open calls from the public board.',inputSchema:findSchema,annotations:{readOnlyHint:true,openWorldHint:false}},
  {name:'plan_deadlines',description:'Read back-planned dates for selected public calls.',inputSchema:planSchema,annotations:{readOnlyHint:true,openWorldHint:false}},
  {name:'write_shortlist',description:'Write private state.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:false,destructiveHint:true}}
 ];
}
function rpcTransport(log,{mutate=()=>{}}={}){
 return async(url,opts={})=>{
  assert.equal(url,endpoint);assert.equal(opts.method,'POST');assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');
  assert.equal(opts.headers.Authorization,undefined);assert.equal(opts.headers['MCP-Protocol-Version'],'2026-07-28');
  const body=JSON.parse(opts.body);log.push({url,opts,body});
  let result;
  if(body.method==='tools/list')result={tools:toolRows(),nextCursor:null};
  else if(body.method==='tools/call'){
   assert.ok(declared.includes(body.params.name));assert.equal(opts.headers['Mcp-Name'],body.params.name);
   result={content:[{type:'text',text:body.params.name==='find_open_calls'?'Open Agentic Web Challenge closes January 11, 2027.':'Start drafting seven days before submit-by.'}]};
  }else throw Error('unexpected rpc '+body.method);
  const payload={jsonrpc:'2.0',id:body.id,result};mutate(payload,body);
  return Response.json(payload);
 };
}

test('declared peer MCP exposes only publisher-selected discovered read tools',async()=>{
 const calls=[],client=createDeclaredPeerMcp({url:endpoint,toolNames:declared,expectedOrigin:origin,fetchImpl:rpcTransport(calls)});
 const tools=await client.listTools();
 assert.deepEqual(tools.map(t=>t.name),declared);assert.equal(calls.length,1);
 assert.ok(!tools.some(t=>t.name==='write_shortlist'));
 const result=JSON.parse(await client.callTool('find_open_calls',{withinDays:30}));
 assert.equal(result.sourceType,'peer_same_origin_mcp_unverified');assert.equal(result.truthStatus,'unverified');assert.equal(result.tool,'find_open_calls');
 assert.match(result.content[0].text,/January 11/);assert.equal(calls.length,2);
 await assert.rejects(client.callTool('write_shortlist',{}),e=>e.code==='MCP_TOOL');
});

test('peer MCP descriptor is exact-origin, bounded, read-only and credentialless',async()=>{
 for(const cfg of [
  {url:'https://other.example/api/mcp',toolNames:declared,expectedOrigin:origin},
  {url:origin+'/api/mcp?token=x',toolNames:declared,expectedOrigin:origin},
  {url:origin+'/write',toolNames:declared,expectedOrigin:origin},
  {url:endpoint,toolNames:[],expectedOrigin:origin},
  {url:endpoint,toolNames:['bad tool'],expectedOrigin:origin}
 ])assert.throws(()=>validateDeclaredPeerMcp(cfg));
 for(const mutate of [
  payload=>{payload.result.tools.find(x=>x.name==='find_open_calls').annotations.readOnlyHint=false;},
  payload=>{payload.result.tools.find(x=>x.name==='find_open_calls').annotations.destructiveHint=true;},
  payload=>{payload.result.tools.find(x=>x.name==='find_open_calls').inputSchema={type:'object'};},
  payload=>{payload.result.tools=payload.result.tools.filter(x=>x.name!=='plan_deadlines');}
 ]){
  const client=createDeclaredPeerMcp({url:endpoint,toolNames:declared,expectedOrigin:origin,fetchImpl:rpcTransport([],{mutate})});
  await assert.rejects(client.listTools(),e=>e.code==='MCP_TOOLS');
 }
 const sessionClient=createDeclaredPeerMcp({url:endpoint,toolNames:['find_open_calls'],expectedOrigin:origin,fetchImpl:async(url,opts)=>{
  const body=JSON.parse(opts.body);return Response.json({jsonrpc:'2.0',id:body.id,result:{tools:toolRows()}},{headers:{'Mcp-Session-Id':'forbidden'}});
 }});
 await assert.rejects(sessionClient.listTools(),e=>e.code==='MCP_RESPONSE');
});

test('network compiler admits declared same-origin peer MCP only under the peer publisher origin',()=>{
 const graph={metadata:{description:'Peer MCP fixture.'},tools:[{
  name:'reader',function:{description:'Read public calls.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Use the declared MCP reader only.',tools:[{url:endpoint,tools:['find_open_calls']}]
 }]};
 assert.doesNotThrow(()=>compileNetwork(graph,{name:'peer',frontMan:'reader',peerMcpOrigin:origin}));
 assert.throws(()=>compileNetwork(graph,{name:'peer',frontMan:'reader'}),e=>e.code==='TOOLS');
 const cross=structuredClone(graph);cross.tools[0].tools=[{url:'https://other.example/api/mcp',tools:['find_open_calls']}];
 assert.throws(()=>compileNetwork(cross,{name:'peer',frontMan:'reader',peerMcpOrigin:origin}),e=>e.code==='TOOLS');
});

test('peer composition can use its same-origin read-only MCP without inheriting a second consent card',async()=>{
 const root={metadata:{description:'Caller fixture.'},tools:[{
  name:'caller',function:{description:'Ask independent specialist.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Delegate the public deadline question.',tools:[peerUrl]
 }]};
 const peer={metadata:{description:'Independent deadline reader.'},tools:[{
  name:'deadline_reader',function:{description:'Read the public deadline board.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Use mcp_find_open_calls and return only the public result.',tools:[{url:endpoint,tools:['find_open_calls']}]
 }]};
 const manifest={networks:[{name:'deadline_desk',front_man:'deadline_reader',hocon:'./deadline_desk.network.json'}]};
 const contacts=[],consents=[];
 const inspector=createConsentInspector({decide:async contact=>{consents.push(contact.kind);return {decision:'allow',scope:'once'};}});
 const fetchImpl=async(url,opts={})=>{
  if(opts.method==='POST'){contacts.push('mcp:'+JSON.parse(opts.body).method);return rpcTransport([])(url,opts);}
  contacts.push(url);
  return Response.json(url.endsWith('agent-manifest.json')?manifest:peer);
 };
 let sequence=0;
 const model={mode:'scripted-test',async chat({messages,tools}){
  sequence++;const names=tools.map(t=>t.function.name),last=[...messages].reverse().find(m=>m.role==='tool');
  const mcp=names.find(n=>n==='mcp_find_open_calls');
  if(mcp){
   if(!last)return {content:'',toolCalls:[{id:'mcp-'+sequence,type:'function',function:{name:mcp,arguments:JSON.stringify({withinDays:30})}}]};
   return {content:'Peer grounded answer: '+last.content,toolCalls:[]};
  }
  const remote=names.find(n=>!n.startsWith('mcp_'));
  if(remote){
   if(!last)return {content:'',toolCalls:[{id:'peer-'+sequence,type:'function',function:{name:remote,arguments:JSON.stringify({request:'Which open challenge closes soon?'})}}]};
   return {content:'Caller final answer: '+last.content,toolCalls:[]};
  }
  throw Error('unexpected tool table');
 }};
 const result=await runNetwork({definition:root,name:'caller_network',frontMan:'caller',request:'Find an open challenge deadline.',model,peerRuntime:{inspector,fetchImpl},limits:{maxDepth:3,maxAgents:4,maxModelCalls:6,maxSteps:4,maxToolCalls:4,timeoutMs:15000}});
 assert.match(result.text,/Caller final answer/);assert.match(result.text,/January 11/);
 assert.equal(result.completedPeerInvocations.length,1);assert.equal(result.completedPeerInvocations[0].origin,origin);
 assert.deepEqual(consents,['peer_manifest','peer_graph'],'same-origin MCP is within the already-approved peer trust boundary');
 assert.deepEqual(contacts,[origin+'/agents/agent-manifest.json',origin+'/agents/deadline_desk.network.json','mcp:tools/list','mcp:tools/call']);
 assert.equal(result.modelCalls,4);
});
]){
  const client=createDeclaredPeerMcp({url:endpoint,toolNames:['find_open_calls'],expectedOrigin:origin,fetchImpl:async(url,opts)=>{
   const body=JSON.parse(opts.body);
   const rows=toolRows();rows.find(x=>x.name==='find_open_calls').inputSchema.properties.deadlineFrom={type:'string',pattern};
   return Response.json({jsonrpc:'2.0',id:body.id,result:{tools:rows,nextCursor:null}});
  }});
  await assert.rejects(client.listTools(),e=>e.code==='MCP_TOOLS');
 }
 const sessionClient=createDeclaredPeerMcp({url:endpoint,toolNames:['find_open_calls'],expectedOrigin:origin,fetchImpl:async(url,opts)=>{
  const body=JSON.parse(opts.body);return Response.json({jsonrpc:'2.0',id:body.id,result:{tools:toolRows()}},{headers:{'Mcp-Session-Id':'forbidden'}});
 }});
 await assert.rejects(sessionClient.listTools(),e=>e.code==='MCP_RESPONSE');
});

test('network compiler admits declared same-origin peer MCP only under the peer publisher origin',()=>{
 const graph={metadata:{description:'Peer MCP fixture.'},tools:[{
  name:'reader',function:{description:'Read public calls.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Use the declared MCP reader only.',tools:[{url:endpoint,tools:['find_open_calls']}]
 }]};
 assert.doesNotThrow(()=>compileNetwork(graph,{name:'peer',frontMan:'reader',peerMcpOrigin:origin}));
 assert.throws(()=>compileNetwork(graph,{name:'peer',frontMan:'reader'}),e=>e.code==='TOOLS');
 const cross=structuredClone(graph);cross.tools[0].tools=[{url:'https://other.example/api/mcp',tools:['find_open_calls']}];
 assert.throws(()=>compileNetwork(cross,{name:'peer',frontMan:'reader',peerMcpOrigin:origin}),e=>e.code==='TOOLS');
});

test('peer composition can use its same-origin read-only MCP without inheriting a second consent card',async()=>{
 const root={metadata:{description:'Caller fixture.'},tools:[{
  name:'caller',function:{description:'Ask independent specialist.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Delegate the public deadline question.',tools:[peerUrl]
 }]};
 const peer={metadata:{description:'Independent deadline reader.'},tools:[{
  name:'deadline_reader',function:{description:'Read the public deadline board.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Use mcp_find_open_calls and return only the public result.',tools:[{url:endpoint,tools:['find_open_calls']}]
 }]};
 const manifest={networks:[{name:'deadline_desk',front_man:'deadline_reader',hocon:'./deadline_desk.network.json'}]};
 const contacts=[],consents=[];
 const inspector=createConsentInspector({decide:async contact=>{consents.push(contact.kind);return {decision:'allow',scope:'once'};}});
 const fetchImpl=async(url,opts={})=>{
  if(opts.method==='POST'){contacts.push('mcp:'+JSON.parse(opts.body).method);return rpcTransport([])(url,opts);}
  contacts.push(url);
  return Response.json(url.endsWith('agent-manifest.json')?manifest:peer);
 };
 let sequence=0;
 const model={mode:'scripted-test',async chat({messages,tools}){
  sequence++;const names=tools.map(t=>t.function.name),last=[...messages].reverse().find(m=>m.role==='tool');
  const mcp=names.find(n=>n==='mcp_find_open_calls');
  if(mcp){
   if(!last)return {content:'',toolCalls:[{id:'mcp-'+sequence,type:'function',function:{name:mcp,arguments:JSON.stringify({withinDays:30})}}]};
   return {content:'Peer grounded answer: '+last.content,toolCalls:[]};
  }
  const remote=names.find(n=>!n.startsWith('mcp_'));
  if(remote){
   if(!last)return {content:'',toolCalls:[{id:'peer-'+sequence,type:'function',function:{name:remote,arguments:JSON.stringify({request:'Which open challenge closes soon?'})}}]};
   return {content:'Caller final answer: '+last.content,toolCalls:[]};
  }
  throw Error('unexpected tool table');
 }};
 const result=await runNetwork({definition:root,name:'caller_network',frontMan:'caller',request:'Find an open challenge deadline.',model,peerRuntime:{inspector,fetchImpl},limits:{maxDepth:3,maxAgents:4,maxModelCalls:6,maxSteps:4,maxToolCalls:4,timeoutMs:15000}});
 assert.match(result.text,/Caller final answer/);assert.match(result.text,/January 11/);
 assert.equal(result.completedPeerInvocations.length,1);assert.equal(result.completedPeerInvocations[0].origin,origin);
 assert.deepEqual(consents,['peer_manifest','peer_graph'],'same-origin MCP is within the already-approved peer trust boundary');
 assert.deepEqual(contacts,[origin+'/agents/agent-manifest.json',origin+'/agents/deadline_desk.network.json','mcp:tools/list','mcp:tools/call']);
 assert.equal(result.modelCalls,4);
});
},deadlineTo:{type:'string',pattern:'^\\d{4}-\\d{2}-\\d{2}
const planSchema={type:'object',properties:{ids:{type:'array',items:{type:'string'},maxItems:8}},required:['ids'],additionalProperties:false};
const declared=['find_open_calls','plan_deadlines'];

function toolRows(){
 return [
  {name:'find_open_calls',description:'Read open calls from the public board.',inputSchema:findSchema,annotations:{readOnlyHint:true,openWorldHint:false}},
  {name:'plan_deadlines',description:'Read back-planned dates for selected public calls.',inputSchema:planSchema,annotations:{readOnlyHint:true,openWorldHint:false}},
  {name:'write_shortlist',description:'Write private state.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:false,destructiveHint:true}}
 ];
}
function rpcTransport(log,{mutate=()=>{}}={}){
 return async(url,opts={})=>{
  assert.equal(url,endpoint);assert.equal(opts.method,'POST');assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');
  assert.equal(opts.headers.Authorization,undefined);assert.equal(opts.headers['MCP-Protocol-Version'],'2026-07-28');
  const body=JSON.parse(opts.body);log.push({url,opts,body});
  let result;
  if(body.method==='tools/list')result={tools:toolRows(),nextCursor:null};
  else if(body.method==='tools/call'){
   assert.ok(declared.includes(body.params.name));assert.equal(opts.headers['Mcp-Name'],body.params.name);
   result={content:[{type:'text',text:body.params.name==='find_open_calls'?'Open Agentic Web Challenge closes January 11, 2027.':'Start drafting seven days before submit-by.'}]};
  }else throw Error('unexpected rpc '+body.method);
  const payload={jsonrpc:'2.0',id:body.id,result};mutate(payload,body);
  return Response.json(payload);
 };
}

test('declared peer MCP exposes only publisher-selected discovered read tools',async()=>{
 const calls=[],client=createDeclaredPeerMcp({url:endpoint,toolNames:declared,expectedOrigin:origin,fetchImpl:rpcTransport(calls)});
 const tools=await client.listTools();
 assert.deepEqual(tools.map(t=>t.name),declared);assert.equal(calls.length,1);
 assert.ok(!tools.some(t=>t.name==='write_shortlist'));
 const result=JSON.parse(await client.callTool('find_open_calls',{withinDays:30}));
 assert.equal(result.sourceType,'peer_same_origin_mcp_unverified');assert.equal(result.truthStatus,'unverified');assert.equal(result.tool,'find_open_calls');
 assert.match(result.content[0].text,/January 11/);assert.equal(calls.length,2);
 await assert.rejects(client.callTool('write_shortlist',{}),e=>e.code==='MCP_TOOL');
});

test('peer MCP descriptor is exact-origin, bounded, read-only and credentialless',async()=>{
 for(const cfg of [
  {url:'https://other.example/api/mcp',toolNames:declared,expectedOrigin:origin},
  {url:origin+'/api/mcp?token=x',toolNames:declared,expectedOrigin:origin},
  {url:origin+'/write',toolNames:declared,expectedOrigin:origin},
  {url:endpoint,toolNames:[],expectedOrigin:origin},
  {url:endpoint,toolNames:['bad tool'],expectedOrigin:origin}
 ])assert.throws(()=>validateDeclaredPeerMcp(cfg));
 for(const mutate of [
  payload=>{payload.result.tools.find(x=>x.name==='find_open_calls').annotations.readOnlyHint=false;},
  payload=>{payload.result.tools.find(x=>x.name==='find_open_calls').annotations.destructiveHint=true;},
  payload=>{payload.result.tools.find(x=>x.name==='find_open_calls').inputSchema={type:'object'};},
  payload=>{payload.result.tools=payload.result.tools.filter(x=>x.name!=='plan_deadlines');}
 ]){
  const client=createDeclaredPeerMcp({url:endpoint,toolNames:declared,expectedOrigin:origin,fetchImpl:rpcTransport([],{mutate})});
  await assert.rejects(client.listTools(),e=>e.code==='MCP_TOOLS');
 }
 const sessionClient=createDeclaredPeerMcp({url:endpoint,toolNames:['find_open_calls'],expectedOrigin:origin,fetchImpl:async(url,opts)=>{
  const body=JSON.parse(opts.body);return Response.json({jsonrpc:'2.0',id:body.id,result:{tools:toolRows()}},{headers:{'Mcp-Session-Id':'forbidden'}});
 }});
 await assert.rejects(sessionClient.listTools(),e=>e.code==='MCP_RESPONSE');
});

test('network compiler admits declared same-origin peer MCP only under the peer publisher origin',()=>{
 const graph={metadata:{description:'Peer MCP fixture.'},tools:[{
  name:'reader',function:{description:'Read public calls.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Use the declared MCP reader only.',tools:[{url:endpoint,tools:['find_open_calls']}]
 }]};
 assert.doesNotThrow(()=>compileNetwork(graph,{name:'peer',frontMan:'reader',peerMcpOrigin:origin}));
 assert.throws(()=>compileNetwork(graph,{name:'peer',frontMan:'reader'}),e=>e.code==='TOOLS');
 const cross=structuredClone(graph);cross.tools[0].tools=[{url:'https://other.example/api/mcp',tools:['find_open_calls']}];
 assert.throws(()=>compileNetwork(cross,{name:'peer',frontMan:'reader',peerMcpOrigin:origin}),e=>e.code==='TOOLS');
});

test('peer composition can use its same-origin read-only MCP without inheriting a second consent card',async()=>{
 const root={metadata:{description:'Caller fixture.'},tools:[{
  name:'caller',function:{description:'Ask independent specialist.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Delegate the public deadline question.',tools:[peerUrl]
 }]};
 const peer={metadata:{description:'Independent deadline reader.'},tools:[{
  name:'deadline_reader',function:{description:'Read the public deadline board.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Use mcp_find_open_calls and return only the public result.',tools:[{url:endpoint,tools:['find_open_calls']}]
 }]};
 const manifest={networks:[{name:'deadline_desk',front_man:'deadline_reader',hocon:'./deadline_desk.network.json'}]};
 const contacts=[],consents=[];
 const inspector=createConsentInspector({decide:async contact=>{consents.push(contact.kind);return {decision:'allow',scope:'once'};}});
 const fetchImpl=async(url,opts={})=>{
  if(opts.method==='POST'){contacts.push('mcp:'+JSON.parse(opts.body).method);return rpcTransport([])(url,opts);}
  contacts.push(url);
  return Response.json(url.endsWith('agent-manifest.json')?manifest:peer);
 };
 let sequence=0;
 const model={mode:'scripted-test',async chat({messages,tools}){
  sequence++;const names=tools.map(t=>t.function.name),last=[...messages].reverse().find(m=>m.role==='tool');
  const mcp=names.find(n=>n==='mcp_find_open_calls');
  if(mcp){
   if(!last)return {content:'',toolCalls:[{id:'mcp-'+sequence,type:'function',function:{name:mcp,arguments:JSON.stringify({withinDays:30})}}]};
   return {content:'Peer grounded answer: '+last.content,toolCalls:[]};
  }
  const remote=names.find(n=>!n.startsWith('mcp_'));
  if(remote){
   if(!last)return {content:'',toolCalls:[{id:'peer-'+sequence,type:'function',function:{name:remote,arguments:JSON.stringify({request:'Which open challenge closes soon?'})}}]};
   return {content:'Caller final answer: '+last.content,toolCalls:[]};
  }
  throw Error('unexpected tool table');
 }};
 const result=await runNetwork({definition:root,name:'caller_network',frontMan:'caller',request:'Find an open challenge deadline.',model,peerRuntime:{inspector,fetchImpl},limits:{maxDepth:3,maxAgents:4,maxModelCalls:6,maxSteps:4,maxToolCalls:4,timeoutMs:15000}});
 assert.match(result.text,/Caller final answer/);assert.match(result.text,/January 11/);
 assert.equal(result.completedPeerInvocations.length,1);assert.equal(result.completedPeerInvocations[0].origin,origin);
 assert.deepEqual(consents,['peer_manifest','peer_graph'],'same-origin MCP is within the already-approved peer trust boundary');
 assert.deepEqual(contacts,[origin+'/agents/agent-manifest.json',origin+'/agents/deadline_desk.network.json','mcp:tools/list','mcp:tools/call']);
 assert.equal(result.modelCalls,4);
});
}},additionalProperties:false};
const planSchema={type:'object',properties:{ids:{type:'array',items:{type:'string'},maxItems:8}},required:['ids'],additionalProperties:false};
const declared=['find_open_calls','plan_deadlines'];

function toolRows(){
 return [
  {name:'find_open_calls',description:'Read open calls from the public board.',inputSchema:findSchema,annotations:{readOnlyHint:true,openWorldHint:false}},
  {name:'plan_deadlines',description:'Read back-planned dates for selected public calls.',inputSchema:planSchema,annotations:{readOnlyHint:true,openWorldHint:false}},
  {name:'write_shortlist',description:'Write private state.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:false,destructiveHint:true}}
 ];
}
function rpcTransport(log,{mutate=()=>{}}={}){
 return async(url,opts={})=>{
  assert.equal(url,endpoint);assert.equal(opts.method,'POST');assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');
  assert.equal(opts.headers.Authorization,undefined);assert.equal(opts.headers['MCP-Protocol-Version'],'2026-07-28');
  const body=JSON.parse(opts.body);log.push({url,opts,body});
  let result;
  if(body.method==='tools/list')result={tools:toolRows(),nextCursor:null};
  else if(body.method==='tools/call'){
   assert.ok(declared.includes(body.params.name));assert.equal(opts.headers['Mcp-Name'],body.params.name);
   result={content:[{type:'text',text:body.params.name==='find_open_calls'?'Open Agentic Web Challenge closes January 11, 2027.':'Start drafting seven days before submit-by.'}]};
  }else throw Error('unexpected rpc '+body.method);
  const payload={jsonrpc:'2.0',id:body.id,result};mutate(payload,body);
  return Response.json(payload);
 };
}

test('declared peer MCP exposes only publisher-selected discovered read tools',async()=>{
 const calls=[],client=createDeclaredPeerMcp({url:endpoint,toolNames:declared,expectedOrigin:origin,fetchImpl:rpcTransport(calls)});
 const tools=await client.listTools();
 assert.deepEqual(tools.map(t=>t.name),declared);assert.equal(calls.length,1);
 assert.ok(!tools.some(t=>t.name==='write_shortlist'));
 const result=JSON.parse(await client.callTool('find_open_calls',{withinDays:30}));
 assert.equal(result.sourceType,'peer_same_origin_mcp_unverified');assert.equal(result.truthStatus,'unverified');assert.equal(result.tool,'find_open_calls');
 assert.match(result.content[0].text,/January 11/);assert.equal(calls.length,2);
 await assert.rejects(client.callTool('write_shortlist',{}),e=>e.code==='MCP_TOOL');
});

test('peer MCP descriptor is exact-origin, bounded, read-only and credentialless',async()=>{
 for(const cfg of [
  {url:'https://other.example/api/mcp',toolNames:declared,expectedOrigin:origin},
  {url:origin+'/api/mcp?token=x',toolNames:declared,expectedOrigin:origin},
  {url:origin+'/write',toolNames:declared,expectedOrigin:origin},
  {url:endpoint,toolNames:[],expectedOrigin:origin},
  {url:endpoint,toolNames:['bad tool'],expectedOrigin:origin}
 ])assert.throws(()=>validateDeclaredPeerMcp(cfg));
 for(const mutate of [
  payload=>{payload.result.tools.find(x=>x.name==='find_open_calls').annotations.readOnlyHint=false;},
  payload=>{payload.result.tools.find(x=>x.name==='find_open_calls').annotations.destructiveHint=true;},
  payload=>{payload.result.tools.find(x=>x.name==='find_open_calls').inputSchema={type:'object'};},
  payload=>{payload.result.tools=payload.result.tools.filter(x=>x.name!=='plan_deadlines');}
 ]){
  const client=createDeclaredPeerMcp({url:endpoint,toolNames:declared,expectedOrigin:origin,fetchImpl:rpcTransport([],{mutate})});
  await assert.rejects(client.listTools(),e=>e.code==='MCP_TOOLS');
 }
 const sessionClient=createDeclaredPeerMcp({url:endpoint,toolNames:['find_open_calls'],expectedOrigin:origin,fetchImpl:async(url,opts)=>{
  const body=JSON.parse(opts.body);return Response.json({jsonrpc:'2.0',id:body.id,result:{tools:toolRows()}},{headers:{'Mcp-Session-Id':'forbidden'}});
 }});
 await assert.rejects(sessionClient.listTools(),e=>e.code==='MCP_RESPONSE');
});

test('network compiler admits declared same-origin peer MCP only under the peer publisher origin',()=>{
 const graph={metadata:{description:'Peer MCP fixture.'},tools:[{
  name:'reader',function:{description:'Read public calls.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Use the declared MCP reader only.',tools:[{url:endpoint,tools:['find_open_calls']}]
 }]};
 assert.doesNotThrow(()=>compileNetwork(graph,{name:'peer',frontMan:'reader',peerMcpOrigin:origin}));
 assert.throws(()=>compileNetwork(graph,{name:'peer',frontMan:'reader'}),e=>e.code==='TOOLS');
 const cross=structuredClone(graph);cross.tools[0].tools=[{url:'https://other.example/api/mcp',tools:['find_open_calls']}];
 assert.throws(()=>compileNetwork(cross,{name:'peer',frontMan:'reader',peerMcpOrigin:origin}),e=>e.code==='TOOLS');
});

test('peer composition can use its same-origin read-only MCP without inheriting a second consent card',async()=>{
 const root={metadata:{description:'Caller fixture.'},tools:[{
  name:'caller',function:{description:'Ask independent specialist.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Delegate the public deadline question.',tools:[peerUrl]
 }]};
 const peer={metadata:{description:'Independent deadline reader.'},tools:[{
  name:'deadline_reader',function:{description:'Read the public deadline board.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
  instructions:'Use mcp_find_open_calls and return only the public result.',tools:[{url:endpoint,tools:['find_open_calls']}]
 }]};
 const manifest={networks:[{name:'deadline_desk',front_man:'deadline_reader',hocon:'./deadline_desk.network.json'}]};
 const contacts=[],consents=[];
 const inspector=createConsentInspector({decide:async contact=>{consents.push(contact.kind);return {decision:'allow',scope:'once'};}});
 const fetchImpl=async(url,opts={})=>{
  if(opts.method==='POST'){contacts.push('mcp:'+JSON.parse(opts.body).method);return rpcTransport([])(url,opts);}
  contacts.push(url);
  return Response.json(url.endsWith('agent-manifest.json')?manifest:peer);
 };
 let sequence=0;
 const model={mode:'scripted-test',async chat({messages,tools}){
  sequence++;const names=tools.map(t=>t.function.name),last=[...messages].reverse().find(m=>m.role==='tool');
  const mcp=names.find(n=>n==='mcp_find_open_calls');
  if(mcp){
   if(!last)return {content:'',toolCalls:[{id:'mcp-'+sequence,type:'function',function:{name:mcp,arguments:JSON.stringify({withinDays:30})}}]};
   return {content:'Peer grounded answer: '+last.content,toolCalls:[]};
  }
  const remote=names.find(n=>!n.startsWith('mcp_'));
  if(remote){
   if(!last)return {content:'',toolCalls:[{id:'peer-'+sequence,type:'function',function:{name:remote,arguments:JSON.stringify({request:'Which open challenge closes soon?'})}}]};
   return {content:'Caller final answer: '+last.content,toolCalls:[]};
  }
  throw Error('unexpected tool table');
 }};
 const result=await runNetwork({definition:root,name:'caller_network',frontMan:'caller',request:'Find an open challenge deadline.',model,peerRuntime:{inspector,fetchImpl},limits:{maxDepth:3,maxAgents:4,maxModelCalls:6,maxSteps:4,maxToolCalls:4,timeoutMs:15000}});
 assert.match(result.text,/Caller final answer/);assert.match(result.text,/January 11/);
 assert.equal(result.completedPeerInvocations.length,1);assert.equal(result.completedPeerInvocations[0].origin,origin);
 assert.deepEqual(consents,['peer_manifest','peer_graph'],'same-origin MCP is within the already-approved peer trust boundary');
 assert.deepEqual(contacts,[origin+'/agents/agent-manifest.json',origin+'/agents/deadline_desk.network.json','mcp:tools/list','mcp:tools/call']);
 assert.equal(result.modelCalls,4);
});
