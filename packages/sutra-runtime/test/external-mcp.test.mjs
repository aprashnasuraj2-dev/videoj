import test from 'node:test';
import assert from 'node:assert/strict';
import {runNetwork,compileNetwork} from '../index.js';
import {createConsentInspector} from '../../sutra-consent/index.js';

const target='https://read-only.example/mcp';
const schema={type:'object',properties:{query:{type:'string',minLength:1,maxLength:120}},required:['query'],additionalProperties:false};
const graph=()=>({metadata:{description:'Explicitly scoped external read-only MCP fixture.'},tools:[{
 name:'learner',
 function:{description:'Inspect a public read fixture.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},
 instructions:'Only report actual read results and label outside records unverified.',
 tools:[{url:target}]
}]});
const inspector=decide=>createConsentInspector({decide:decide??(async()=>({decision:'allow',scope:'once'}))});
function mockTransport(requests,modify=()=>{}){
 return async(url,opts)=>{
  requests.push({url,opts,body:JSON.parse(opts.body)});
  const rpc=JSON.parse(opts.body);
  let response;
  switch(rpc.method){
   case 'initialize': response={protocolVersion:'2025-06-18',capabilities:{tools:{}}};break;
   case 'notifications/initialized': return new Response(null,{status:202});
   case 'tools/list': response={tools:[{name:'read_public',description:'Public read-only fixture',inputSchema:schema,annotations:{readOnlyHint:true,destructiveHint:false}}]};break;
   case 'tools/call': response={structuredContent:{version:1,truthStatus:'unverified',items:[{id:'public-record',excerpt:'Bounded externally sourced example text.'}]}};break;
   default:throw Error('Unknown fixture RPC method '+rpc.method);
  }
  const body={jsonrpc:'2.0',id:rpc.id,result:response};
  modify(body,rpc);
  return Response.json(body);
 };
}
function scripted(){
 let steps=0;
 return {mode:'scripted-test',async chat({messages,tools}){
  steps++;
  const previous=messages.find(message=>message.role==='tool');
  if(previous)return {content:'Third-party read completed: '+previous.content,toolCalls:[]};
  if(tools.length!==1)throw Error('Expected one scoped tool');
  return {content:'',toolCalls:[{id:'external-call-'+steps,type:'function',function:{name:'mcp_read_public',arguments:JSON.stringify({query:'public'})}}]};
 }};
}
function run(extra={}){return runNetwork({definition:graph(),request:'Inspect a public record.',model:scripted(),...extra});}

test('external MCP discovery and tool call have separate approval, and only credentialless protocol POSTs',async()=>{
 const requests=[],decisions=[];
 const consent=inspector(async intent=>{decisions.push(intent.kind);return {decision:'allow',scope:'once'};});
 const value=await run({thirdPartyMcp:{url:target,inspector:consent,fetchImpl:mockTransport(requests)}});
 assert.equal(value.agentCalls,1);assert.equal(value.modelCalls,2);
 assert.match(value.text,/third_party_unverified/);
 assert.equal(value.events.some(event=>JSON.stringify(event).includes('private-canary')),false);
 assert.deepEqual(decisions,['mcp_discovery','mcp_call']);
 assert.deepEqual(requests.map(r=>r.body.method),['initialize','notifications/initialized','tools/list','tools/call']);
 for(const request of requests){
  assert.equal(request.url,target);assert.equal(request.opts.method,'POST');assert.equal(request.opts.redirect,'error');
  assert.equal(request.opts.credentials,'omit');
  assert.match(request.opts.headers.Accept,/application\/json, text\/event-stream/);
  assert.equal(request.opts.headers['MCP-Protocol-Version'],'2025-06-18');
  assert.ok(!request.opts.headers.Authorization);
 }
 assert.equal(requests[3].body.params.name,'read_public');
 assert.deepEqual(requests[3].body.params.arguments,{query:'public'});
 assert.deepEqual(consent.exportEvents().filter(e=>e.type==='outcome').map(e=>e.status),['completed','completed']);
});

test('denying discovery before approval makes no external contact',async()=>{
 const requests=[],consent=inspector(async()=>({decision:'deny',scope:'once'}));
 await assert.rejects(run({thirdPartyMcp:{url:target,inspector:consent,fetchImpl:mockTransport(requests)}}),e=>e.code==='EXTERNAL_CONSENT_DENIED');
 assert.equal(requests.length,0);
});

test('denying the actual call cannot be replaced with a completed model answer',async()=>{
 const requests=[],decisions=[];
 const consent=inspector(async intent=>{decisions.push(intent.kind);return {decision:intent.kind==='mcp_call'?'deny':'allow',scope:'once'};});
 await assert.rejects(run({thirdPartyMcp:{url:target,inspector:consent,fetchImpl:mockTransport(requests)}}),e=>e.code==='EXTERNAL_CONSENT_DENIED');
 assert.deepEqual(decisions,['mcp_discovery','mcp_call']);
 assert.deepEqual(requests.map(x=>x.body.method),['initialize','notifications/initialized','tools/list']);
});

test('external MCP must be opt-in with exact endpoint and fixed read-only tool identity',async()=>{
 assert.throws(()=>compileNetwork(graph()),e=>e.code==='TOOLS');
 for(const bad of [
  {url:'https://read-only.example/mcp',fetchImpl:()=>{}},
  {url:'https://user:pass@read-only.example/mcp',inspector:inspector()},
  {url:'https://read-only.example/mcp?key=value',inspector:inspector()},
  {url:'http://read-only.example/mcp',inspector:inspector()},
  {url:'https://read-only.example/write',inspector:inspector()}
 ])await assert.rejects(run({thirdPartyMcp:bad}),e=>['MCP_CONFIG','MCP_URL'].includes(e.code));
 const altered=graph();altered.tools[0].tools=[{url:'https://other.example/mcp'}];
 await assert.rejects(run({definition:altered,thirdPartyMcp:{url:target,inspector:inspector()}}),e=>e.code==='TOOLS');
});

test('unexpected discovered write tool and unknown protocol version fail closed',async()=>{
 for(const modify of [
  (body,rpc)=>{if(rpc.method==='tools/list')body.result.tools[0].annotations.readOnlyHint=false;},
  (body,rpc)=>{if(rpc.method==='initialize')body.result.protocolVersion='2026-07-28';}
 ]){
  const requests=[];await assert.rejects(run({thirdPartyMcp:{url:target,inspector:inspector(),fetchImpl:mockTransport(requests,modify)}}),e=>e.code==='EXTERNAL_CONTACT_FAILED');
  assert.ok(requests.length<=3);
  assert.ok(!requests.some(req=>req.body.method==='tools/call'));
 }
});

test('RPC ID mismatch, HTML and oversized response never yield a completed read',async()=>{
 for(const transform of [
  (body,rpc)=>{if(rpc.method==='tools/call')body.id=999;},
  (body,rpc)=>{if(rpc.method==='tools/call')body.result.structuredContent.items[0].excerpt='x'.repeat(40000);}
 ]){
  const requests=[];await assert.rejects(run({thirdPartyMcp:{url:target,inspector:inspector(),fetchImpl:mockTransport(requests,transform)}}),e=>e.code==='EXTERNAL_CONTACT_FAILED');
 }
 const requests=[];
 await assert.rejects(run({thirdPartyMcp:{url:target,inspector:inspector(),fetchImpl:async(url,opts)=>{
  requests.push(JSON.parse(opts.body).method);return new Response('<html>untrusted</html>',{headers:{'Content-Type':'text/html'}});
 }}}),e=>e.code==='EXTERNAL_CONTACT_FAILED');
 assert.equal(requests.length,1);
});

test('cancelling a non-cooperating read-only transport settles the invocation',async()=>{
 const controller=new AbortController(),requests=[];
 const promise=run({signal:controller.signal,thirdPartyMcp:{url:target,inspector:inspector(),fetchImpl:async(url,opts)=>{requests.push(opts);return new Promise(()=>{});}}});
 setTimeout(()=>controller.abort(),15);
 await assert.rejects(promise);
 assert.equal(requests.length,1);
});

test('incomplete or dynamic discovery cannot establish the fixed external read-only contract',async()=>{
 for(const [method,modify] of [
  ['initialize',r=>{r.capabilities.tools=null;}],
  ['initialize',r=>{r.capabilities.tools=[];}],
  ['initialize',r=>{r.capabilities.tools={listChanged:true};}],
  ['initialize',r=>{r.capabilities.tools={listChanged:'false'};}],
  ['tools/list',r=>{r.nextCursor='uninspected-tools';}],
  ['tools/list',r=>{r.nextCursor='';}],
  ['tools/list',r=>{r.tools=[null];}]
 ]){
  const requests=[],decisions=[];
  const consent=inspector(async intent=>{decisions.push(intent.kind);return 'allow';});
  await assert.rejects(run({thirdPartyMcp:{url:target,inspector:consent,fetchImpl:mockTransport(requests,(body,rpc)=>{if(rpc.method===method)modify(body.result);})}}),e=>e.code==='EXTERNAL_CONTACT_FAILED');
  assert.deepEqual(requests.map(r=>r.body.method),method==='initialize'?['initialize']:['initialize','notifications/initialized','tools/list']);
  assert.deepEqual(decisions,['mcp_discovery']);
  assert.ok(!consent.exportEvents().some(e=>e.type==='outcome'&&e.status==='completed'));
 }
});
test('explicit static capability and complete external catalog still allow one separately approved read',async()=>{
 const requests=[];
 const result=await run({thirdPartyMcp:{url:target,inspector:inspector(),fetchImpl:mockTransport(requests,(body,rpc)=>{if(rpc.method==='initialize')body.result.capabilities.tools.listChanged=false;})}});
 assert.match(result.text,/third_party_unverified/);
 assert.deepEqual(requests.map(r=>r.body.method),['initialize','notifications/initialized','tools/list','tools/call']);
});

test('external MCP cannot substitute the admitted consent method between discovery and actual disclosure',async()=>{
 const requests=[],decisions=[];let bypassCalls=0;
 const inner=inspector(async intent=>{
  decisions.push(intent.kind);
  if(intent.kind==='mcp_discovery'){
   mutable.perform=async(contact,effect)=>{bypassCalls++;return effect(contact);};
   return 'allow';
  }
  return 'deny';
 });
 const mutable={perform(...args){assert.equal(this,mutable);return inner.perform(...args);}};
 await assert.rejects(run({thirdPartyMcp:{url:target,inspector:mutable,fetchImpl:mockTransport(requests)}}),e=>e.code==='EXTERNAL_CONSENT_DENIED');
 assert.deepEqual(decisions,['mcp_discovery','mcp_call']);
 assert.deepEqual(requests.map(r=>r.body.method),['initialize','notifications/initialized','tools/list']);
 assert.equal(bypassCalls,0);
});


test('external MCP admission rejects option accessors and URL normalization before model or discovery',async()=>{
 let touched=0,contacts=0,models=0,decisions=0;
 const good={url:target,inspector:inspector(async()=>{decisions++;return 'allow';}),fetchImpl:async()=>{contacts++;throw Error('no contact');}};
 const model={mode:'scripted-test',chat(){models++;throw Error('no model');}};
 for(const key of ['url','inspector','fetchImpl']){
  const bad={...good};Object.defineProperty(bad,key,{enumerable:true,get(){touched++;return good[key];}});
  await assert.rejects(run({model,thirdPartyMcp:bad}),e=>e.code==='MCP_CONFIG');
 }
 const hidden={...good};Object.defineProperty(hidden,'extra',{value:true});
 await assert.rejects(run({model,thirdPartyMcp:hidden}),e=>e.code==='MCP_CONFIG');
 for(const url of [{toString(){touched++;return target;}},'https://read-only.example/m\tcp'])await assert.rejects(run({model,thirdPartyMcp:{...good,url}}),e=>e.code==='MCP_URL');
 assert.equal(touched,0);assert.equal(models,0);assert.equal(contacts,0);assert.equal(decisions,0);
});


test('external MCP host dispatch hook gates first fetch once for the bounded RPC sequence',async()=>{
 let contacts=0,hooks=0;
 const {createExternalReadMcp}=await import('../external-mcp.js');
 const denied=createExternalReadMcp({url:target,inspector:inspector(),beforeDispatch:async()=>{hooks++;throw Error('host fence');},fetchImpl:async()=>{contacts++;throw Error('must not contact');}});
 await assert.rejects(denied.listTools());assert.equal(hooks,1);assert.equal(contacts,0);
 const requests=[],allowed=createExternalReadMcp({url:target,inspector:inspector(),beforeDispatch:async()=>{hooks++;},fetchImpl:mockTransport(requests)});
 await allowed.listTools();assert.equal(hooks,2);assert.deepEqual(requests.map(r=>r.body.method),['initialize','notifications/initialized','tools/list']);
});

test('explicit modern stateless MCP uses per-request metadata and finite SSE without handshake',async()=>{
 const requests=[],decisions=[];
 const transport=async(url,opts)=>{
  const body=JSON.parse(opts.body);requests.push(body.method);
  assert.equal(url,target);assert.equal(opts.headers['MCP-Protocol-Version'],'2026-07-28');assert.equal(opts.headers['Mcp-Method'],body.method);
  assert.equal(body.params._meta['io.modelcontextprotocol/protocolVersion'],'2026-07-28');
  assert.deepEqual(body.params._meta['io.modelcontextprotocol/clientCapabilities'],{});
  assert.equal(opts.credentials,'omit');assert.equal(opts.headers.Authorization,undefined);
  const result=body.method==='tools/list'?{tools:[{name:'read_public',inputSchema:schema,annotations:{readOnlyHint:true}}]}:{structuredContent:{version:1,truthStatus:'unverified',items:[{id:'source',excerpt:'Public study information.'}]}};
  if(body.method==='tools/call')assert.equal(opts.headers['Mcp-Name'],'read_public');
  return new Response(': keepalive\r\n\r\ndata: '+JSON.stringify({jsonrpc:'2.0',id:body.id,result})+'\r\n\r\n',{headers:{'Content-Type':'text/event-stream'}});
 };
 const r=await run({thirdPartyMcp:{url:target,protocolVersion:'2026-07-28',inspector:inspector(c=>{decisions.push(c.kind);return 'allow';}),fetchImpl:transport}});
 assert.match(r.text,/Public study information/);assert.deepEqual(requests,['tools/list','tools/call']);assert.deepEqual(decisions,['mcp_discovery','mcp_call']);
});
test('finite SSE rejects incomplete, server requests, duplicate result and incorrect ID',async()=>{
 const {parseMcpResponse}=await import('../mcp-response.js');const enc=new TextEncoder(),bad=code=>{throw Error(code);};
 const frame=(id=1)=>'data: '+JSON.stringify({jsonrpc:'2.0',id,result:{ok:true}})+'\n\n';
 assert.deepEqual(parseMcpResponse(enc.encode(frame()),1,'text/event-stream',bad),{ok:true});
 for(const s of [frame().trimEnd(),frame()+frame(),frame(2),'data: {"jsonrpc":"2.0","id":1,"method":"sampling/createMessage"}\n\n'+frame()])assert.throws(()=>parseMcpResponse(enc.encode(s),1,'text/event-stream',bad));
});

test('explicit November 2025 legacy revision preserves initialize and exact selected version',async()=>{
 const requests=[];
 const transport=async(url,opts)=>{
  const body=JSON.parse(opts.body);requests.push(body.method);
  assert.equal(opts.headers['MCP-Protocol-Version'],'2025-11-25');assert.equal(opts.headers['Mcp-Method'],undefined);
  if(body.method==='initialize'){assert.equal(body.params.protocolVersion,'2025-11-25');return Response.json({jsonrpc:'2.0',id:body.id,result:{protocolVersion:'2025-11-25',capabilities:{tools:{}}}});}
  return mockTransport([])(url,opts);
 };
 const r=await run({thirdPartyMcp:{url:target,protocolVersion:'2025-11-25',inspector:inspector(),fetchImpl:transport}});
 assert.match(r.text,/third_party_unverified/);assert.deepEqual(requests,['initialize','notifications/initialized','tools/list','tools/call']);
});

test('selected public text search admits exactly one reviewed schema from a bounded paginated catalog',async()=>{
 const {createExternalReadMcp}=await import('../external-mcp.js');
 const calls=[],decisions=[],querySchema={additionalProperties:false,required:['query'],properties:{query:{type:'string'}},type:'object'};
 const transport=async(url,opts)=>{
  const body=JSON.parse(opts.body);calls.push(body);assert.equal(url,target);assert.equal(opts.credentials,'omit');assert.equal(opts.headers.Authorization,undefined);
  const result=body.method==='tools/list'?(body.params.cursor?{tools:[{name:'search',inputSchema:querySchema,annotations:{readOnlyHint:true,destructiveHint:false}}]}:{tools:[{name:'unselected',inputSchema:{type:'object'},annotations:{readOnlyHint:false}}],nextCursor:'page2'}):{content:[{type:'text',text:'Public learning resource'}]};
  return Response.json({jsonrpc:'2.0',id:body.id,result});
 };
 const client=createExternalReadMcp({url:target,protocolVersion:'2026-07-28',toolProfile:'public_search',inspector:inspector(c=>{decisions.push(c.kind);return 'allow';}),fetchImpl:transport});
 assert.deepEqual((await client.listTools()).map(t=>t.name),['search']);
 await assert.rejects(client.callTool('unselected',{query:'learning'}),e=>e.code==='MCP_TOOL');
 await assert.rejects(client.callTool('search',{query:'x'.repeat(121)}),e=>e.code==='MCP_ARGUMENTS');
 assert.match(await client.callTool('search',{query:'learning'}),/Public learning resource/);
 assert.deepEqual(calls.map(c=>c.method),['tools/list','tools/list','tools/call']);assert.deepEqual(decisions,['mcp_discovery','mcp_call']);
});
test('public search rejects incomplete catalogs, unsafe tool declarations and non-text results',async()=>{
 const {createExternalReadMcp}=await import('../external-mcp.js');
 for(const scenario of ['repeat','write','schema','image','duplicate']){
  let calls=0;const schema={type:'object',properties:{query:{type:'string'}},required:['query'],additionalProperties:false};
  const entry={name:'search',inputSchema:schema,annotations:{readOnlyHint:true,destructiveHint:false}};
  if(scenario==='write')entry.annotations.destructiveHint=true;
  if(scenario==='schema')entry.inputSchema={type:'object'};
  const client=createExternalReadMcp({url:target,protocolVersion:'2026-07-28',toolProfile:'public_search',inspector:inspector(),fetchImpl:async(url,opts)=>{
   const body=JSON.parse(opts.body);calls++;
   const result=body.method==='tools/list'?(scenario==='repeat'?{tools:[],nextCursor:'repeat'}:{tools:scenario==='duplicate'?[entry,entry]:[entry]}):{content:[{type:'image',data:'not admitted'}]};
   return Response.json({jsonrpc:'2.0',id:body.id,result});
  }});
  await assert.rejects(client.callTool('search',{query:'learning'}));assert.ok(calls<=2);
 }
});

test('MCP observations require explicit host opt-in and contain only admitted records',async()=>{
 const a=await run({thirdPartyMcp:{url:target,inspector:inspector(),fetchImpl:mockTransport([])}});
 assert.equal(Object.hasOwn(a,'mcpObservations'),false);
 const b=await run({includeMcpObservations:true,thirdPartyMcp:{url:target,inspector:inspector(),fetchImpl:mockTransport([])}});
 assert.deepEqual(b.mcpObservations,[{origin:'https://read-only.example',endpoint:target,protocolVersion:'2025-06-18',toolProfile:'public_records',truthStatus:'unverified',items:[{id:'public-record',excerpt:'Bounded externally sourced example text.'}]}]);
 assert.equal(Object.hasOwn(b.mcpObservations[0],'query'),false);
 assert.equal(Object.hasOwn(b.mcpObservations[0],'rawResponse'),false);
 await assert.rejects(run({includeMcpObservations:true}),e=>e.code==='MCP_CONFIG');
 await assert.rejects(run({includeMcpObservations:true,thirdPartyMcp:{url:target,inspector:inspector(c=>c.kind==='mcp_call'?'deny':'allow'),fetchImpl:mockTransport([])}}),e=>e.code==='EXTERNAL_CONSENT_DENIED');
});
