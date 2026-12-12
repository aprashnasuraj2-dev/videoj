import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createPortableStarter} from './studio.mjs';
import {loadPeerNetwork} from '../../../../packages/sutra-runtime/index.js';
import {createConsentInspector} from '../../../../packages/sutra-consent/index.js';
const sha=s=>createHash('sha256').update(s).digest('hex');
test('portable starter produces exact data-only files and a separately admitted peer graph',async()=>{
 const s=await createPortableStarter({name:'library',scope:'Plan volunteer training.',focus:'planning',includeCritic:true});
 assert.deepEqual(s.files.map(f=>f.filename),['agent-manifest.json','library.network.json','links.json']);
 for(const f of s.files)assert.equal(f.sha256,sha(f.content));
 const manifest=JSON.parse(s.files[0].content),graph=JSON.parse(s.files[1].content);
 assert.equal(manifest.llm_router.available,false);assert.deepEqual(manifest.allowed_peers,[]);assert.deepEqual(graph.tools[0].tools,['specialist','critic']);assert.deepEqual(graph.tools[1].tools,[]);
 assert.equal(Object.hasOwn(graph,'llm_config'),false);assert.equal(Object.hasOwn(manifest,'coded_tools'),false);
 const calls=[],inspector=createConsentInspector({decide:()=> 'allow'});
 const result=await loadPeerNetwork({peerUrl:'https://publisher.example/agents/library',inspector,fetchImpl:async(url,init)=>{
  calls.push(url);assert.equal(init.credentials,'omit');assert.equal(init.headers.Authorization,undefined);
  const f=s.files.find(x=>url.endsWith('/'+x.filename));assert.ok(f);return new Response(f.content,{headers:{'Content-Type':'application/json'}});
 }});
 assert.equal(result.name,'library');assert.equal(result.frontMan,'planner');assert.equal(result.artifactDigests.manifest,s.files[0].sha256);assert.equal(result.artifactDigests.definition,s.files[1].sha256);assert.equal(calls.length,2);
});
test('starter scope and role choices validate locally; never creates external tools or router credentials',async()=>{
 const base={name:'learning',scope:'Explain a concept.',focus:'explanation',includeCritic:false};
 const s=await createPortableStarter(base);assert.deepEqual(s.agents,['planner','specialist']);assert.deepEqual(JSON.parse(s.files[2].content),{version:1,networks:{}});
 for(const patch of [{name:'bad/name'},{name:'constructor'},{scope:''},{scope:'x'.repeat(601)},{focus:'other'},{includeCritic:'false'},{scope:'bad\x00text'}])await assert.rejects(createPortableStarter({...base,...patch}),/STUDIO_INPUT/);
});
