import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {inspectPeer,linkPeer,peerInvocation,discoverPeerDirectory} from './peer.mjs';
import {runNetwork} from '../../../../packages/sutra-runtime/index.js';
const root='https://example.test/agents/',url=root+'specialist';
const graph=JSON.parse(await readFile(new URL('../../public/agents/consumer.network.json',import.meta.url),'utf8'));
const specialist={metadata:{description:'Public learning specialist'},max_steps:4,tools:[{...graph.tools[1],name:'specialist',instructions:'Explain a useful learning technique.',tools:[]}]};
const manifest={networks:[{name:'specialist',front_man:'specialist',hocon:'./specialist.network.json'}]};
const fixture=()=>{const requests=[];return {requests,fetchImpl:async(u,init)=>{requests.push(u);assert.equal(init.credentials,'omit');assert.equal(init.redirect,'error');assert.equal(init.headers?.Authorization,undefined);return Response.json(u.endsWith('agent-manifest.json')?manifest:specialist);}}};
test('independent explicit approvals for metadata, denied contact stops before request',async()=>{
 const f=fixture();let n=0;await assert.rejects(inspectPeer({url,fetchImpl:f.fetchImpl,decide:()=>++n===1?'allow':'deny'}));assert.deepEqual(f.requests,[root+'agent-manifest.json']);
});
test('general task executes selected external graph with caller-owned model and exact pins',async()=>{
 const f=fixture(),decide=()=> 'allow',selection=await inspectPeer({url,fetchImpl:f.fetchImpl,decide});
 const local=linkPeer(graph,selection);assert.equal(local.tools[0].tools.at(-1),url);assert.equal(graph.tools[0].tools.length,2);
 const peerRuntime={...peerInvocation(selection,decide),fetchImpl:f.fetchImpl};let n=0;
 const model={mode:'scripted-test',async chat({tools,messages}){
  n++;
  if(!tools.length)return {content:'Use spaced retrieval to strengthen memory.',toolCalls:[],finishReason:'stop'};
  if(!messages.some(m=>m.role==='tool')){const external=tools.find(t=>!['analyst','critic'].includes(t.function.name));assert.ok(external);return {content:'',toolCalls:[{id:'peer1',type:'function',function:{name:external.function.name,arguments:JSON.stringify({request:'Suggest a learning technique'})}}],finishReason:'tool_calls'};}
  assert.ok(messages.some(m=>String(m.content).includes('spaced retrieval')));return {content:'Try spaced retrieval, then test yourself.',toolCalls:[],finishReason:'stop'};
 }};
 const r=await runNetwork({definition:local,name:'consumer',frontMan:'planner',request:'Help me learn a new language',model,peerRuntime,limits:{maxDepth:3,maxAgents:5,maxSteps:4,maxModelCalls:8,timeoutMs:10000}});
 assert.equal(n,3);assert.equal(r.peerArtifacts[0].origin,'https://example.test');assert.match(r.text,/spaced retrieval/);assert.equal(f.requests.length,4);
});

test('public directory listing is separately consented metadata only and rejects duplicate network identities',async()=>{
 let calls=0;const base=root+'agent-manifest.json';const options={url:base,decide:()=> 'allow',fetchImpl:async(u,init)=>{calls++;assert.equal(u,base);assert.equal(init.credentials,'omit');return Response.json(manifest);}};
 const result=await discoverPeerDirectory(options);
 assert.deepEqual(result.networks,[{name:'specialist',front:'specialist',peerUrl:url}]);assert.equal(result.qualification,'metadata-only');assert.match(result.sha256,/^[a-f0-9]{64}$/);assert.equal(calls,1);
 await assert.rejects(discoverPeerDirectory({...options,decide:()=> 'deny'}));assert.equal(calls,1);
 await assert.rejects(discoverPeerDirectory({...options,url:base+'?secret=invalid'}));assert.equal(calls,1);
 await assert.rejects(discoverPeerDirectory({...options,fetchImpl:async()=>Response.json({networks:[manifest.networks[0],manifest.networks[0]]})}),/PEER_DIRECTORY_SCHEMA/);
});
