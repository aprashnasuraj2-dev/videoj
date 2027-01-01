import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseWorkflow,serializeWorkflow} from '../../public/agents/workflow-kit.mjs';
import {reviewSourceDetails,compareSpecialistDetails} from './fact-preservation.mjs';
import {searchCatalog} from './open-web.mjs';
import {peerSelections,linkPeer} from './peer.mjs';
import {compileNetwork,runNetwork} from '../../../../packages/sutra-runtime/index.js';
import {createConsentInspector} from '../../../../packages/sutra-consent/index.js';
const digest='a'.repeat(64),definition='b'.repeat(64);
const team=[1,2,3].map(i=>({peerUrl:'https://site'+i+'.example/agents/leaf'+i,digests:{manifest:digest,definition},question:'PRIVATE',key:'SECRET'}));
const root=JSON.parse(fs.readFileSync(new URL('../../public/agents/consumer.network.json',import.meta.url)));
test('export and import only exact public team coordinates; reject extra fields and invalid pins',()=>{
 const text=serializeWorkflow(team),recipe=parseWorkflow(text);
 assert.equal(recipe.peers.length,3);assert.doesNotMatch(text,/PRIVATE|SECRET|question|key/);
 assert.throws(()=>parseWorkflow(JSON.stringify({...recipe,permission:'allow'})),/WORKFLOW_SCHEMA/);
 assert.throws(()=>parseWorkflow(JSON.stringify({...recipe,peers:[{...recipe.peers[0],manifest:'x'}]})),/WORKFLOW_PIN/);
 assert.throws(()=>parseWorkflow(JSON.stringify({...recipe,peers:[recipe.peers[0],recipe.peers[0]]})),/WORKFLOW_URL/);
 assert.throws(()=>peerSelections([...team,{...team[0],peerUrl:'https://four.example/agents/leaf'}]),/PEER_REQUIRED/);
});
test('ranking uses declared capabilities with inspect-state filter; empty and no match are safe',()=>{
 const rows=[{title:'Deadline Desk',tags:['research'],status:'graph-checked',networks:[{name:'deadlines',description:'Grants and deadline tracking'}]},{title:'Travel',tags:['travel'],status:'manifest-checked',networks:[]}];
 assert.deepEqual(searchCatalog(rows,'grant','all'),[rows[0]]);assert.deepEqual(searchCatalog(rows,'travel','graph-checked'),[]);assert.deepEqual(searchCatalog(rows,'','all'),rows);
});
test('explicit percentage conflict and differing specialist date are review signals, never truth',()=>{
 const r=reviewSourceDetails('Rewrite: keep 15% margin','The margin is 20%.');assert.ok(r.conflicts.some(x=>x.category==='unitValue'&&x.value==='15 %'));
 const c=compareSpecialistDetails([{origin:'https://a.example',name:'a',text:'Deadline 2026-12-20.'},{origin:'https://b.example',name:'b',text:'Deadline 2026-12-21.'}]);
 assert.ok(c.differences.some(x=>x.kind==='date'));assert.match(c.qualification,/not source verification/);
});
test('all three optional public graphs compile and have only explicitly declared external contacts',()=>{
 for(const [file,name,front] of [['sutra-verify','sutra_verify','verifier'],['sutra-compute','sutra_compute','calculator'],['sutra-opportunities','sutra_opportunities','opportunity_planner']]){
  const g=JSON.parse(fs.readFileSync(new URL('../../public/agents/'+file+'.network.json',import.meta.url)));
  assert.equal(compileNetwork(g,{name,frontMan:front,allowPeers:name==='sutra_opportunities'}).frontMan,front);
  if(name==='sutra_opportunities')assert.throws(()=>compileNetwork(g,{name,frontMan:front}));else assert.equal(g.tools[0].tools.length,0);
 }
});
test('three required peers complete before root; fourth or unapproved contact fails closed',async()=>{
 const manifest=i=>({networks:[{name:'leaf'+i,front_man:'leaf',hocon:'./leaf.network.json'}]}),leaf={metadata:{description:'Synthetic peer'},tools:[{name:'leaf',function:{description:'Synthetic check',parameters:{type:'object',properties:{},additionalProperties:false}},instructions:'Return a synthetic check.',tools:[]}]};
 const realHash=async v=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))).toString('hex');
 const selected=await Promise.all(team.map(async(x,i)=>({...x,digests:{manifest:await realHash(manifest(i+1)),definition:await realHash(leaf)}})));
 const contacts=[];let modelCalls=0;
 const context={definition:linkPeer(root,selected),name:'consumer',frontMan:'planner',request:'synthetic',model:{mode:'scripted-test',async chat(a){modelCalls++;if(a.origin==='sutra-local')assert.ok(a.messages.some(m=>typeof m.content==='string'&&m.content.includes('EXTERNAL_DATA_3=')));return {content:'scripted',toolCalls:[],finishReason:'stop'};}},requiredPeerUrls:selected.map(x=>x.peerUrl),peerRuntime:{peerPins:selected.map(x=>({peerUrl:x.peerUrl,...x.digests})),inspector:createConsentInspector({decide:async c=>{contacts.push(c.origin);return 'allow';}}),fetchImpl:async url=>Response.json(url.endsWith('agent-manifest.json')?manifest(Number(new URL(url).hostname.match(/\d+/)[0])):leaf)}};
 const result=await runNetwork(context);assert.equal(result.completedPeerInvocations.length,3);assert.equal(result.modelCalls,4);assert.equal(modelCalls,4);assert.equal(contacts.length,6);
 await assert.rejects(runNetwork({...context,requiredPeerUrls:[...context.requiredPeerUrls,'https://four.example/agents/leaf']}),e=>e.code==='REQUIRED_PEER_CONFIG');
});
