import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createExternalNetworkExplorer} from '../external-network-explorer.js';
import {createScriptedModel} from '../testing.js';
import {createConsentInspector,createDisclosureBudget} from '../../sutra-consent/index.js';

const peerGraph=JSON.parse(fs.readFileSync(new URL('../examples/learner.network.json',import.meta.url)));
const manifest=()=>({networks:[{name:'transit',front_man:'learner',hocon:'./transit.network.json'}]});
const local=()=>({
 metadata:{description:'Local explorer composition fixture.'},max_steps:4,
 tools:[{name:'front',function:{description:'Delegate the bounded task.',parameters:{type:'object',properties:{request:{type:'string',minLength:1,maxLength:2000}},required:['request'],additionalProperties:false}},instructions:'Use the inspected peer only. Do not invent a result.',tools:[]}]
});
const inspector=(events=[])=>createConsentInspector({decide:async intent=>{events.push({kind:intent.kind,network:intent.network,origin:intent.origin});return {decision:'allow',scope:'once'};}});
const budget=()=>createDisclosureBudget({maxBytes:1000,maxFields:20,perRecipientBytes:1000,perRecipientFields:20,maxClassBytes:{metadata:1000,source_text:1000,raw_binding:1000,derived_result:1000,private_field:1000}});

function fixture(){
 const contacts=[],decisions=[];let graph=structuredClone(peerGraph);
 const fetchImpl=async(url,opts)=>{
  contacts.push({url,credentials:opts.credentials,redirect:opts.redirect});
  return Response.json(url.endsWith('agent-manifest.json')?manifest():graph);
 };
 const explorer=createExternalNetworkExplorer({inspector:inspector(decisions),fetchImpl,disclosureBudget:budget(),model:createScriptedModel()});
 return {explorer,contacts,decisions,setGraph:value=>{graph=value;}};
}

test('discover lists bounded compatible networks but grants no execution authority',async()=>{
 const f=fixture(),catalog=await f.explorer.discover('https://peer.example/agents/');
 assert.equal(catalog.authority,'NONE');assert.equal(catalog.entries.length,1);
 assert.deepEqual(catalog.entries[0],{name:'transit',frontMan:'learner',peerUrl:'https://peer.example/agents/transit'});
 assert.deepEqual(f.contacts.map(x=>x.url),['https://peer.example/agents/agent-manifest.json']);
 assert.deepEqual(f.decisions.map(x=>x.kind),['peer_manifest']);
 assert.ok(f.contacts.every(x=>x.credentials==='omit'&&x.redirect==='error'));
});

test('inspect pins exact manifest and graph bytes; copied visible metadata is not a capability',async()=>{
 const f=fixture(),view=await f.explorer.inspect('https://peer.example/agents/transit');
 assert.equal(view.authority,'NONE');assert.match(view.digests.manifest,/^sha256:[a-f0-9]{64}$/);assert.match(view.digests.definition,/^sha256:[a-f0-9]{64}$/);
 assert.deepEqual(f.decisions.map(x=>x.kind),['peer_manifest','peer_graph']);
 const forged=structuredClone(view);
 assert.throws(()=>f.explorer.compose({definition:local(),name:'localnet',frontMan:'front',links:[{inspection:forged,attachTo:'front'}]}),e=>e.code==='INSPECTION_CAPABILITY');
});

test('compose is offline and invocation is one-shot, reconsented and bound to inspected bytes',async()=>{
 const f=fixture(),inspection=await f.explorer.inspect('https://peer.example/agents/transit');
 const before=f.contacts.length,plan=f.explorer.compose({definition:local(),name:'localnet',frontMan:'front',links:[{inspection,attachTo:'front'}]});
 assert.equal(plan.authority,'NONE');assert.equal(plan.oneShot,true);assert.equal(f.contacts.length,before,'composition must not contact publisher');
 assert.equal(plan.peers[0].peerUrl,'https://peer.example/agents/transit');
 const result=await f.explorer.invoke(plan,{request:'Inspect the bounded peer fixture.'});
 assert.match(result.text,/Scripted orchestration test complete/);assert.equal(result.peerArtifacts.length,1);
 assert.deepEqual(result.peerArtifacts[0].digests,inspection.digests);
 assert.equal(f.contacts.length,before+2,'invocation must freshly retrieve manifest and graph under the retained pins');
 await assert.rejects(f.explorer.invoke(plan,{request:'retry'}),e=>e.code==='PLAN_CAPABILITY');
});

test('publisher mutation after inspection refuses before changed graph can execute',async()=>{
 const f=fixture(),inspection=await f.explorer.inspect('https://peer.example/agents/transit');
 const plan=f.explorer.compose({definition:local(),name:'localnet',frontMan:'front',links:[{inspection,attachTo:'front'}]});
 const changed=structuredClone(peerGraph);changed.metadata.description='Changed after operator inspection.';f.setGraph(changed);
 await assert.rejects(f.explorer.invoke(plan,{request:'Do not execute changed bytes.'}),e=>e.code==='PEER_ARTIFACT_CHANGED');
});

test('uninspected or duplicate composition targets fail closed without contact',async()=>{
 const f=fixture(),inspection=await f.explorer.inspect('https://peer.example/agents/transit'),before=f.contacts.length;
 const copied=structuredClone(inspection);
 assert.throws(()=>f.explorer.compose({definition:local(),name:'localnet',frontMan:'front',links:[{inspection:copied,attachTo:'front'}]}),e=>e.code==='INSPECTION_CAPABILITY');
 assert.throws(()=>f.explorer.compose({definition:local(),name:'localnet',frontMan:'front',links:[{inspection,attachTo:'missing'}]}),e=>e.code==='ATTACH');
 assert.equal(f.contacts.length,before);
});
