import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {loadPeerNetwork,loadLocalNetwork} from '../index.js';
import {createConsentInspector} from '../../sutra-consent/index.js';
const graph=JSON.parse(fs.readFileSync(new URL('../examples/learner.network.json',import.meta.url)));
const response=body=>Response.json(body);
const manifest=(hocon='./transit.network.json')=>({networks:[{name:'transit',front_man:'learner',hocon}]});
const peerUrl='https://peer.example/agents/transit';
test('peer URL derives site base, exact name and consents before each public artifact fetch',async()=>{
 const order=[];const inspector=createConsentInspector({decide:async intent=>{order.push('decision:'+intent.kind+':'+intent.origin);return {decision:'allow',scope:'once'};}});
 const fetchImpl=async(url,opts)=>{
  const parsed=new URL(url);order.push('fetch:'+parsed.origin+parsed.pathname);
  assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');
  if(parsed.pathname.endsWith('/agent-manifest.json'))return response(manifest());
  if(parsed.pathname.endsWith('/transit.network.json'))return response(graph);
  throw Error('unexpected fetch');
 };
 const loaded=await loadPeerNetwork({peerUrl,inspector,fetchImpl});
 assert.equal(loaded.name,'transit');assert.equal(loaded.frontMan,'learner');assert.equal(loaded.artifacts.manifest,'https://peer.example/agents/agent-manifest.json');
 assert.deepEqual(order,[
  'decision:peer_manifest:https://peer.example','fetch:https://peer.example/agents/agent-manifest.json',
  'decision:peer_graph:https://peer.example','fetch:https://peer.example/agents/transit.network.json'
 ]);
});
test('manifest denial emits no fetch and graph denial emits no graph fetch',async()=>{
 let fetches=0;
 const denyManifest=createConsentInspector({decide:async()=>({decision:'deny',scope:'once'})});
 await assert.rejects(loadPeerNetwork({peerUrl,inspector:denyManifest,fetchImpl:async()=>{fetches++;}}),e=>e.code==='CONSENT_DENIED');assert.equal(fetches,0);
 let decisions=0;fetches=0;
 const denyGraph=createConsentInspector({decide:async()=>({decision:++decisions===1?'allow':'deny',scope:'once'})});
 await assert.rejects(loadPeerNetwork({peerUrl,inspector:denyGraph,fetchImpl:async url=>{fetches++;return response(manifest());}}),e=>e.code==='CONSENT_DENIED');assert.equal(fetches,1);
});
test('missing or duplicate exact network fails after manifest without graph fallback',async()=>{
 for(const networks of [
  [{name:'transit_plus',front_man:'learner',hocon:'./other.json'}],
  [{name:'transit',front_man:'learner',hocon:'./a.json'},{name:'transit',front_man:'learner',hocon:'./b.json'}]
 ]){
  let fetches=0;const inspector=createConsentInspector({decide:async()=>({decision:'allow',scope:'once'})});
  await assert.rejects(loadPeerNetwork({peerUrl,inspector,fetchImpl:async url=>{fetches++;return response({networks});}}),e=>e.code==='NETWORK_MATCH');
  assert.equal(fetches,1);
 }
});
test('encoded exact name is deliberate while query fragment and trailing slash are rejected before contact',async()=>{
 let decisions=0,fetches=0;const inspector=createConsentInspector({decide:async()=>{decisions++;return {decision:'allow',scope:'once'};}});
 const fetchImpl=async url=>{fetches++;return response(url.endsWith('agent-manifest.json')?manifest():graph);};
 const loaded=await loadPeerNetwork({peerUrl:'https://peer.example/root/agents/%74ransit',inspector,fetchImpl});assert.equal(loaded.name,'transit');assert.equal(loaded.artifacts.manifest,'https://peer.example/root/agents/agent-manifest.json');
 const prior={decisions,fetches};
 for(const bad of ['https://peer.example/agents/transit/','https://peer.example/agents/transit?q=1','https://peer.example/agents/transit#x','https://peer.example/agents/transit%2Fsecret']){
  await assert.rejects(loadPeerNetwork({peerUrl:bad,inspector,fetchImpl}),e=>['PEER_URL','NETWORK_ID'].includes(e.code));
 }
 assert.deepEqual({decisions,fetches},prior);
});
test('absolute graph origin gets a distinct consent decision and never receives credentials',async()=>{
 const intents=[],calls=[];const inspector=createConsentInspector({decide:async intent=>{intents.push({kind:intent.kind,origin:intent.origin});return {decision:'allow',scope:'once'};}});
 const fetchImpl=async(url,opts)=>{
  calls.push({url,credentials:opts.credentials,authorization:opts.headers.Authorization});
  return response(url.includes('agent-manifest')?manifest('https://cdn.example/public/transit.json'):graph);
 };
 const loaded=await loadPeerNetwork({peerUrl,inspector,fetchImpl});
 assert.equal(loaded.artifacts.definition,'https://cdn.example/public/transit.json');
 assert.deepEqual(intents,[{kind:'peer_manifest',origin:'https://peer.example'},{kind:'peer_graph',origin:'https://cdn.example'}]);
 assert.ok(calls.every(call=>call.credentials==='omit'&&call.authorization===undefined));
});
test('executable peer metadata and malformed graph fail closed',async()=>{
 for(const [manifestBody,code] of [
  [{...manifest(),coded_tools:{url:'./tools.js'}},'UNSUPPORTED_CAPABILITY'],
  [manifest(),'CYCLE']
 ]){
  const inspector=createConsentInspector({decide:async()=>({decision:'allow',scope:'once'})});let call=0;
  await assert.rejects(loadPeerNetwork({peerUrl,inspector,fetchImpl:async url=>{
   call++;if(call===1)return response(manifestBody);
   const bad=structuredClone(graph);bad.tools[1].tools=['learner'];return response(bad);
  }}),e=>e.code===code);
 }
});

test('approved peer that never responds hits bounded artifact timeout without fallback',async()=>{
 const inspector=createConsentInspector({decide:async()=>({decision:'allow',scope:'once'})});
 const start=Date.now();
 await assert.rejects(loadPeerNetwork({peerUrl,inspector,timeoutMs:25,fetchImpl:async()=>new Promise(()=>{})}),e=>e.code==='ARTIFACT_TIMEOUT');
 assert.ok(Date.now()-start<1000);
});
test('404 peer manifest and invalid JSON are visible artifact failures',async()=>{
 const inspector=createConsentInspector({decide:async()=>({decision:'allow',scope:'once'})});
 await assert.rejects(loadPeerNetwork({peerUrl,inspector,fetchImpl:async()=>new Response('missing',{status:404})}),e=>e.code==='MANIFEST_UNAVAILABLE');
 await assert.rejects(loadPeerNetwork({peerUrl,inspector,fetchImpl:async()=>new Response('{bad',{headers:{'Content-Type':'application/json'}})}),e=>e.code==='MANIFEST_UNAVAILABLE');
});

test('authority-like site path cannot replace the peer URL origin during manifest resolution',async()=>{
 const target='https://peer.example//other.example/agents/%74ransit';
 const manifestUrl='https://peer.example//other.example/agents/agent-manifest.json';
 const graphUrl='https://peer.example//other.example/agents/transit.network.json';
 const intents=[],calls=[];
 const inspector=createConsentInspector({decide:async intent=>{intents.push([intent.origin,intent.resource]);return {decision:'allow',scope:'once'};}});
 const fetchImpl=async url=>{
  calls.push(url);
  assert.ok([manifestUrl,graphUrl].includes(url),'no implicit authority switch');
  return response(url===manifestUrl?manifest():graph);
 };
 const loaded=await loadPeerNetwork({peerUrl:target,inspector,fetchImpl});
 assert.equal(loaded.name,'transit');assert.equal(loaded.origin,'https://peer.example');
 assert.deepEqual(loaded.artifacts,{manifest:manifestUrl,definition:graphUrl});
 assert.deepEqual(calls,[manifestUrl,graphUrl]);assert.deepEqual(intents,calls.map(url=>['https://peer.example',url]));
});


test('standalone peer loader refuses executable configuration and coercible destination or timeout before contact',async()=>{
 let touched=0,contacts=0,decisions=0;
 const inspector=createConsentInspector({decide:async()=>{decisions++;return 'allow';}});
 const fetchImpl=async()=>{contacts++;throw Error('no contact expected');};
 const valid={peerUrl,inspector,fetchImpl};
 for(const key of ['peerUrl','inspector','fetchImpl','timeoutMs']){
  const bad={...valid};Object.defineProperty(bad,key,{enumerable:true,get(){touched++;return valid[key];}});
  await assert.rejects(loadPeerNetwork(bad),e=>e.code==='PEER_CONFIG');
 }
 const hidden={...valid};Object.defineProperty(hidden,'extra',{value:true});
 await assert.rejects(loadPeerNetwork(hidden),e=>e.code==='PEER_CONFIG');
 for(const url of [{toString(){touched++;return peerUrl;}},'https://peer.example/agents/tra\tnsit','https://peer.example/'+('a'.repeat(2048))+'/transit'])await assert.rejects(loadPeerNetwork({...valid,peerUrl:url}),e=>e.code==='PEER_URL');
 await assert.rejects(loadPeerNetwork({...valid,timeoutMs:{valueOf(){touched++;return 50;}}}),e=>e.code==='LIMIT_CONFIG');
 assert.equal(touched,0);assert.equal(contacts,0);assert.equal(decisions,0);
});

test('ambiguous peer publication fails before model or additional graph consent',async()=>{
 for(const stage of ['manifest','graph']){
  const intents=[],calls=[];
  const inspector=createConsentInspector({decide:async intent=>{intents.push(intent.kind);return {decision:'allow',scope:'once'};}});
  await assert.rejects(loadPeerNetwork({peerUrl,inspector,fetchImpl:async url=>{
   const isManifest=url.endsWith('agent-manifest.json');calls.push(url);
   const body=isManifest?(stage==='manifest'?'{"networks":[],"networks":'+JSON.stringify(manifest().networks)+'}':JSON.stringify(manifest())):
    '{"tools":[],'+JSON.stringify(graph).slice(1);
   return new Response(body,{headers:{'Content-Type':'application/json'}});
  }}),e=>e.code===(stage==='manifest'?'MANIFEST_UNAVAILABLE':'GRAPH_UNAVAILABLE'));
  assert.equal(calls.length,stage==='manifest'?1:2);
  assert.deepEqual(intents,stage==='manifest'?['peer_manifest']:['peer_manifest','peer_graph']);
 }
});

test('invalid selected manifest front and oversized artifact location refuse before graph contact',async()=>{
 for(const entry of [{front_man:''},{front_man:'x'.repeat(61)},{front_man:'constructor'},{front_man:'bad/front'},{hocon:'x'.repeat(2049)}]){
  const body=manifest();Object.assign(body.networks[0],entry);
  const code=Object.hasOwn(entry,'hocon')?'MANIFEST':'NETWORK_ID';
  let localFetches=0;
  await assert.rejects(loadLocalNetwork({baseUrl:'https://local.example/agents/',expectedOrigin:'https://local.example',networkName:'transit',fetchImpl:async()=>{localFetches++;return response(body);}}),e=>e.code===code);
  assert.equal(localFetches,1,'invalid local manifest must not fetch a graph');
  const decisions=[],calls=[];
  const inspector=createConsentInspector({decide:async intent=>{decisions.push(intent.kind);return {decision:'allow',scope:'once'};}});
  await assert.rejects(loadPeerNetwork({peerUrl,inspector,fetchImpl:async url=>{calls.push(url);return response(body);}}),e=>e.code===code);
  assert.deepEqual(decisions,['peer_manifest']);assert.deepEqual(calls,['https://peer.example/agents/agent-manifest.json']);
 }
});

test('explicit unsupported publication schema/version and executable descriptors refuse before graph contact',async()=>{
 for(const [field,value,code] of [
  ['version',99,'UNSUPPORTED_FIELD'],['schema','unknown/v99','UNSUPPORTED_FIELD'],
  ['coded_tools',null,'UNSUPPORTED_CAPABILITY'],['actions',false,'MANIFEST_ACTIONS']
 ]){
  const body={...manifest(),[field]:value};
  let localFetches=0;await assert.rejects(loadLocalNetwork({baseUrl:'https://local.example/agents/',expectedOrigin:'https://local.example',networkName:'transit',fetchImpl:async()=>{localFetches++;return response(body);}}),e=>e.code===code);
  assert.equal(localFetches,1);
  const decisions=[],calls=[],inspector=createConsentInspector({decide:async intent=>{decisions.push(intent.kind);return {decision:'allow',scope:'once'};}});
  await assert.rejects(loadPeerNetwork({peerUrl,inspector,fetchImpl:async url=>{calls.push(url);return response(body);}}),e=>e.code===code);
  assert.deepEqual(decisions,['peer_manifest']);assert.deepEqual(calls,['https://peer.example/agents/agent-manifest.json']);
 }
});

test('resolved JSON publication refuses hostile graph bytes on both local and consented peer routes',async()=>{
 const changed=mutate=>{const g=structuredClone(graph);mutate(g);return JSON.stringify(g);};
 const cases=[
  ['malformed JSON','{"tools":','ARTIFACT_JSON','GRAPH_UNAVAILABLE'],
  ['unresolved HOCON','include "private.conf"','ARTIFACT_JSON','GRAPH_UNAVAILABLE'],
  ['duplicate names',changed(g=>g.tools[1].name=g.tools[0].name),'AGENT_NAME','AGENT_NAME'],
  ['absent front',changed(g=>g.tools[0].name='other'),'REFERENCE','REFERENCE'],
  ['dangling reference',changed(g=>g.tools[0].tools=['not_published']),'REFERENCE','REFERENCE'],
  ['explicit unknown graph version',changed(g=>g.version=99),'UNSUPPORTED_FIELD','UNSUPPORTED_FIELD'],
  ['executable graph descriptor',changed(g=>g.tools[1].class='RunCode'),'UNSUPPORTED_FIELD','UNSUPPORTED_FIELD'],
  ['oversize artifact',' '.repeat(65537),'ARTIFACT_SIZE','GRAPH_UNAVAILABLE']
 ];
 // The missing front graph must otherwise be valid, so it specifically reaches FRONT validation.
 cases[3]=['absent front',changed(g=>{g.tools[0].name='other';g.tools[0].tools=[];g.tools[1].tools=[];}),'FRONT','FRONT'];
 for(const [label,bytes,localCode,peerCode] of cases){
  const localCalls=[],peerCalls=[],decisions=[];
  const makeResponse=url=>url.endsWith('/agent-manifest.json')?response(manifest()):new Response(bytes,{headers:{'Content-Type':'application/json'}});
  await assert.rejects(loadLocalNetwork({baseUrl:'https://local.example/agents/',expectedOrigin:'https://local.example',networkName:'transit',fetchImpl:async url=>{localCalls.push(url);return makeResponse(url);}}),e=>e.code===localCode,label);
  const inspector=createConsentInspector({decide:async intent=>{decisions.push(intent.kind);return {decision:'allow',scope:'once'};}});
  await assert.rejects(loadPeerNetwork({peerUrl,inspector,fetchImpl:async url=>{peerCalls.push(url);return makeResponse(url);}}),e=>e.code===peerCode,label);
  assert.deepEqual(localCalls,['https://local.example/agents/agent-manifest.json','https://local.example/agents/transit.network.json']);
  assert.deepEqual(peerCalls,['https://peer.example/agents/agent-manifest.json','https://peer.example/agents/transit.network.json']);
  assert.deepEqual(decisions,['peer_manifest','peer_graph']);
 }
});

test('query-bearing publication resource is refused before graph consent or fetch',async()=>{
 const calls=[],decisions=[];
 const inspector=createConsentInspector({decide:async intent=>{decisions.push(intent.kind);return 'allow';}});
 await assert.rejects(loadPeerNetwork({peerUrl,inspector,fetchImpl:async url=>{calls.push(url);return response(manifest('./transit.network.json?private=synthetic-canary'));}}),e=>e.code==='ARTIFACT_ORIGIN'&&!e.message.includes('synthetic-canary'));
 assert.deepEqual(calls,['https://peer.example/agents/agent-manifest.json']);assert.deepEqual(decisions,['peer_manifest']);
});

test('public peer shared text and implicit object closure project safely with original artifact pin',async()=>{
 const g=structuredClone(graph);g.commondefs={replacement_strings:{brand:'Independent helper',rules:'Use only the supplied public text.'}};g.max_steps=10;g.tools[0].instructions='Welcome to {brand}. {rules}';delete g.tools[0].function.parameters.additionalProperties;
 const inspector=createConsentInspector({decide:()=> 'allow'});
 const loaded=await loadPeerNetwork({peerUrl,inspector,fetchImpl:async url=>response(url.endsWith('agent-manifest.json')?manifest():g)});
 assert.equal(loaded.definition.tools[0].instructions,'Welcome to Independent helper. Use only the supplied public text.');
 assert.equal(loaded.definition.tools[0].function.parameters.additionalProperties,false);assert.equal(loaded.definition.max_steps,4);assert.equal(g.max_steps,10);
 assert.deepEqual(loaded.compatibility,['expanded-public-instruction-text','closed-implicit-invocation-schema','host-step-ceiling']);
 const bytes=new TextEncoder().encode(JSON.stringify(g));const pin=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 assert.equal(loaded.artifactDigests.definition,pin);
});
test('current peer metadata projects only inert or deny-only declarations',async()=>{
 const g=structuredClone(graph);
 g.cruse={version:1};
 g.link_labels={'https://nested.example/agents/helper':'Nested helper'};
 g.max_execution_seconds=120;
 g.sly_data={allow_to_peer:[],internal_allow:['reading_level','ui_language'],comment:'No private field may leave this publication.'};
 g.llm_config={model_name:'publisher-hint',temperature:0.4};
 g.max_steps=12;
 g.tools[0].allow={to_downstream:{sly_data:[]},to_upstream:{sly_data:[]}};
 g.tools[0].tools=[...g.tools[0].tools,'https://nested.example/agents/helper'];
 const peerManifest={...manifest(),actions:{version:1,module:'./site-actions.js',agentTools:['read_workspace']}};
 const inspector=createConsentInspector({decide:()=> 'allow'});
 const loaded=await loadPeerNetwork({peerUrl,inspector,fetchImpl:async url=>response(url.endsWith('agent-manifest.json')?peerManifest:g)});
 assert.equal(loaded.publishedActions.bridge,undefined);
 assert.deepEqual(loaded.publishedActions.agentTools,['read_workspace']);
 assert.equal(Object.hasOwn(loaded.definition,'cruse'),false);assert.equal(Object.hasOwn(loaded.definition,'link_labels'),false);
 assert.equal(Object.hasOwn(loaded.definition,'max_execution_seconds'),false);assert.equal(Object.hasOwn(loaded.definition,'sly_data'),false);
 assert.equal(Object.hasOwn(loaded.definition.tools[0],'allow'),false);assert.equal(loaded.definition.llm_config.temperature,undefined);
 assert.equal(loaded.definition.max_steps,4);assert.ok(loaded.definition.tools[0].tools.includes('https://nested.example/agents/helper'));
 for(const label of ['ignored-peer-presentation','validated-peer-link-labels','host-time-ceiling','private-context-deny-only','ignored-peer-model-tuning','host-step-ceiling'])assert.ok(loaded.compatibility.includes(label),label);
});

test('peer compatibility rejects grants, executable metadata, unsafe schemas and malformed inert declarations',async()=>{
 for(const change of [
  g=>{g.commondefs={replacement_values:{a:'b'}};},
  g=>{g.commondefs={replacement_strings:{a:'x'.repeat(9000)}};g.tools[0].instructions='{a}{a}';},
  g=>{g.tools[0].function.parameters.additionalProperties=true;},
  g=>{g.tools[0].tools=[{url:'https://other.example/mcp'}];},
  g=>{g.tools[0].allow={to_downstream:{sly_data:['secret']}};},
  g=>{g.sly_data={allow_to_peer:['secret']};},
  g=>{g.cruse={version:2};},
  g=>{g.link_labels={'https://bad.example/agents/helper?x=1':'bad'};},
  g=>{g.llm_config={model_name:'hint',temperature:9};}
 ]){
  const g=structuredClone(graph);change(g);const inspector=createConsentInspector({decide:()=> 'allow'});
  await assert.rejects(loadPeerNetwork({peerUrl,inspector,fetchImpl:async url=>response(url.endsWith('agent-manifest.json')?manifest():g)}));
 }
});
