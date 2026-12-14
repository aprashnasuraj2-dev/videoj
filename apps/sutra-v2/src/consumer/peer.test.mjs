import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {inspectPeer,linkPeer,peerInvocation,discoverPeerDirectory,rankDirectoryCapabilities,peerSelections,describeInspectedPeer,admitComposedPeer,CURATED_PEERS} from './peer.mjs';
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

test('two pinned specialists execute sequentially and both contribute to the caller result',async()=>{
 const targets=[{base:'https://study.example/agents/',name:'study'},{base:'https://review.example/agents/',name:'review'}],requests=[],decisions=[];
 const decide=contact=>{decisions.push(contact.kind);return 'allow';};
 const fetchImpl=async(u,init)=>{requests.push(u);assert.equal(init.credentials,'omit');const t=targets.find(t=>u.startsWith(t.base));assert.ok(t);return Response.json(u.endsWith('agent-manifest.json')?{networks:[{name:t.name,front_man:t.name,hocon:'./'+t.name+'.network.json'}]}:{...specialist,tools:[{...specialist.tools[0],name:t.name,instructions:'Contribution from '+t.name}]});};
 const selected=[];for(const t of targets)selected.push(await inspectPeer({url:t.base+t.name,decide,fetchImpl}));
 assert.throws(()=>peerSelections([selected[0],selected[0]]));
 assert.throws(()=>peerSelections([...selected,selected[0]]));
 const local=linkPeer(graph,selected),peerRuntime={...peerInvocation(selected,decide),fetchImpl};let n=0,plannerTurns=0;
 const model={mode:'scripted-test',async chat({tools,messages,origin}){
  n++;if(!tools.length)return {content:origin.includes('study')?'Study advice.':'Review advice.',toolCalls:[],finishReason:'stop'};
  const external=tools.filter(t=>!['analyst','critic'].includes(t.function.name));assert.equal(external.length,2);
  if(plannerTurns<2){const chosen=external[plannerTurns++];return {content:'',toolCalls:[{id:'peer-'+plannerTurns,type:'function',function:{name:chosen.function.name,arguments:JSON.stringify({request:'Review this learning task'})}}],finishReason:'tool_calls'};}
  const history=JSON.stringify(messages);assert.match(history,/Study advice/);assert.match(history,/Review advice/);return {content:'Combined study and review.',toolCalls:[],finishReason:'stop'};
 }};
 const r=await runNetwork({definition:local,name:'consumer',frontMan:'planner',request:'How can I learn?',model,peerRuntime,limits:{maxDepth:3,maxAgents:8,maxSteps:4,maxModelCalls:8,concurrency:1,timeoutMs:10000}});
 assert.equal(n,5);assert.equal(r.completedPeerInvocations.length,2);assert.deepEqual(new Set(r.completedPeerInvocations.map(x=>x.peerUrl)),new Set(selected.map(x=>x.peerUrl)));assert.equal(requests.length,8);assert.equal(decisions.length,8);assert.match(r.text,/Combined study and review/);
});

test('inspected network review exposes actual publisher declarations and no execution claim',async()=>{
 const f=fixture(),p=await inspectPeer({url,fetchImpl:f.fetchImpl,decide:()=> 'allow'});
 assert.ok(Number.isSafeInteger(p.inspectedAt));assert.equal(p.agents[0].instructions,specialist.tools[0].instructions);assert.equal(p.agents[0].description,specialist.tools[0].function.description);
 const view=describeInspectedPeer(p);assert.match(view,/Entry agent: specialist/);assert.match(view,/Explain a useful learning technique/);assert.match(view,/not executed/);assert.equal(f.requests.length,2);
});
test('review preserves true leaf label without hiding other tool declarations',async()=>{
 const f=fixture(),p=await inspectPeer({url,fetchImpl:f.fetchImpl,decide:()=> 'allow'});
 assert.match(describeInspectedPeer(p),/specialist · leaf/);
 const other={...p,agents:[{...p.agents[0],otherDeclarations:1}]};assert.match(describeInspectedPeer(other),/Other tool declarations: 1/);assert.doesNotMatch(describeInspectedPeer(other),/specialist · leaf/);
});
test('composed peer profile permits only a single inspected leaf',async()=>{const f=fixture(),a=await inspectPeer({url,fetchImpl:f.fetchImpl,decide:()=> 'allow'});assert.equal(admitComposedPeer([a]),a);for(const rows of [[a,{...a,peerUrl:a.peerUrl+'2'}],[{...a,agents:[{...a.agents[0],otherDeclarations:1}]}],[{...a,agents:[{...a.agents[0],delegates:['nested']}]}]])assert.throws(()=>admitComposedPeer(rows),/STUDIO_PEER_PROFILE/);});

test('peer compatibility review discloses projection and keeps original pins',async()=>{
 const g=structuredClone(specialist);g.commondefs={replacement_strings:{name:'Independent reader'}};g.tools[0].instructions='You are {name}.';delete g.tools[0].function.parameters.additionalProperties;g.max_steps=10;
 const selection=await inspectPeer({url,decide:()=> 'allow',fetchImpl:async u=>Response.json(u.endsWith('agent-manifest.json')?manifest:g)});
 assert.match(describeInspectedPeer(selection),/Caller compatibility projection/);assert.match(describeInspectedPeer(selection),/Independent reader/);assert.match(describeInspectedPeer(selection),/site actions and private context unavailable/);
});


test('curated competition peers remain data-only entries for the generic loader',()=>{
 const rows=Object.values(CURATED_PEERS);assert.equal(rows.length,5);assert.equal(new Set(rows.map(x=>x.url)).size,5);
 for(const row of rows){const u=new URL(row.url);assert.equal(u.protocol,'https:');assert.ok(row.label&&row.capability);assert.equal(u.search,'');assert.equal(u.hash,'');}
 assert.equal(CURATED_PEERS.plainly.url,'https://sainath998.github.io/plainly-agent/plainly_document_helper');
 assert.equal(CURATED_PEERS.bacajelas.url,'https://bacajelas-agentic.web.app/bacajelas');
 assert.equal(CURATED_PEERS.voiceloom.url,'https://linhnguyen-gt.github.io/voiceloom/voiceloom');
});


test('generic manifest capability ranking is local, description-driven and publisher-agnostic',async()=>{
 const described={networks:[
  {name:'deadline_reader',front_man:'deadline_reader',hocon:'./deadline.network.json',description:'Find current hackathon competition deadlines and open calls'},
  {name:'document_helper',front_man:'document_helper',hocon:'./doc.network.json',description:'Explain public documents in plain language'}
 ]};
 let contacts=0;const directory=await discoverPeerDirectory({url:root+'agent-manifest.json',decide:()=> 'allow',fetchImpl:async()=>{contacts++;return Response.json(described);}});
 const ranked=rankDirectoryCapabilities('Which hackathon competitions have upcoming deadlines?',directory.networks);
 assert.equal(contacts,1);assert.equal(ranked[0].network.name,'deadline_reader');assert.ok(ranked[0].matches.includes('hackathon')||ranked[0].matches.includes('competition'));assert.equal(ranked.some(x=>x.network.name==='document_helper'),false);
 assert.deepEqual(rankDirectoryCapabilities('private unrelated question',directory.networks),[]);
});

test('directory rejects malformed descriptions rather than rendering publisher control data',async()=>{
 await assert.rejects(discoverPeerDirectory({url:root+'agent-manifest.json',decide:()=> 'allow',fetchImpl:async()=>Response.json({networks:[{name:'x',front_man:'x',hocon:'./x.json',description:'bad\u0000text'}]})}),/PEER_DIRECTORY_SCHEMA/);
});
