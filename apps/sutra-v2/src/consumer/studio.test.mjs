import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createPortableStarter,inspectPortableStarter,loadComposedStarter} from './studio.mjs';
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

test('local starter inspector preserves byte identities and rejects external or mismatched declarations',async()=>{
 const s=await createPortableStarter({name:'library',scope:'Plan training.'});
 const r=await inspectPortableStarter(s.files);assert.equal(r.name,'library');assert.deepEqual(r.files.map(f=>f.sha256),s.files.map(f=>f.sha256));assert.equal(r.qualification,'local-closed-starter-inspection-only');
 const change=(filename,fn)=>s.files.map(f=>f.filename===filename?{...f,content:JSON.stringify(fn(JSON.parse(f.content)))}:f);
 for(const rows of [s.files.slice(0,2),change('agent-manifest.json',m=>({...m,allowed_peers:['https://elsewhere.example']})),change('library.network.json',g=>({...g,tools:[{...g.tools[0],tools:['https://elsewhere.example/agents/read']},...g.tools.slice(1)]})),change('links.json',l=>({...l,networks:{library:{}}})),change('agent-manifest.json',m=>({...m,llm_router:{...m.llm_router,available:true}})),change('agent-manifest.json',m=>({...m,networks:[{...m.networks[0],hocon:'../other.json'}]}))])await assert.rejects(inspectPortableStarter(rows));
});

test('starter review exposes exact public instructions and delegation without executing them',async()=>{
 const s=await createPortableStarter({name:'library',scope:'Review <example> as literal text.',includeCritic:true});
 const imported=await inspectPortableStarter(s.files);
 assert.deepEqual(imported.roles,s.roles);
 assert.deepEqual(imported.roles[0].delegates,['specialist','critic']);
 assert.match(imported.roles[0].instructions,/<example>/);
 assert.ok(Object.isFrozen(imported.roles[0].delegates));
 const mutate=fn=>s.files.map(f=>f.filename.endsWith('.network.json')?{...f,content:JSON.stringify(fn(JSON.parse(f.content)))}:f);
 for(const rows of [mutate(g=>({...g,tools:g.tools.map((a,i)=>i===0?{...a,function:{...a.function,parameters:{...a.function.parameters,additionalProperties:true}}}:a)})),mutate(g=>({...g,tools:g.tools.map((a,i)=>i===0?{...a,instructions:''}:a)}))])await assert.rejects(inspectPortableStarter(rows),/STUDIO_INPUT/);
});

test('custom public role briefs are bounded, preserved in exact exports and never create additional tools',async()=>{
 const input={name:'club',scope:'Plan a reading club.',specialistBrief:'Suggest accessible meeting formats.',criticBrief:'Check the assumptions about volunteer time.'};
 const s=await createPortableStarter(input),i=await inspectPortableStarter(s.files);
 assert.deepEqual(i.roles,s.roles);assert.match(i.roles[1].instructions,/accessible meeting formats/);assert.match(i.roles[2].instructions,/volunteer time/);
 assert.deepEqual(i.roles.map(r=>r.delegates),[['specialist','critic'],[],[]]);
 for(const patch of [{specialistBrief:'x'.repeat(801)},{criticBrief:'x\x00'},{includeCritic:false},{specialistBrief:123}])await assert.rejects(createPortableStarter({...input,...patch}),/STUDIO_INPUT/);
});
test('execution re-admits the exact reviewed closed graph and rejects modified bytes',async()=>{
 const s=await createPortableStarter({name:'club',scope:'Plan a club.',includeCritic:false,specialistBrief:'Prefer accessible activities.'});
 const selection={source:'generated',files:s.files,digests:{manifest:s.files[0].sha256,definition:s.files[1].sha256,links:s.files[2].sha256}};
 const g=await loadComposedStarter(selection);assert.equal(g.name,'club');assert.deepEqual(g.identity.roles,['planner','specialist']);assert.match(g.definition.tools[1].instructions,/accessible activities/);
 assert.equal(g.identity.digests.definition,s.files[1].sha256);
 await assert.rejects(loadComposedStarter({...selection,files:s.files.map((f,i)=>i===1?{...f,content:f.content+' '}:f)}),/STUDIO_SELECTION_STALE/);
 await assert.rejects(loadComposedStarter({...selection,source:'published'}));
});
