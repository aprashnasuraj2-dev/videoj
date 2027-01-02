import test from 'node:test';
import {assertV2StaticHeaders,guideCandidateHeaders,rootStaticPolicy,V2_STATIC_CSP,V2_BRIDGE_CSP,GUIDE_ORIGIN} from '../static-headers.mjs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {readFile,access,readdir,stat} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {assertNoSecret} from '../../../deploy/sutra-pages/candidate-fingerprint.mjs';
const here=dirname(fileURLToPath(import.meta.url)),app=resolve(here,'..');
const sha=b=>createHash('sha256').update(b).digest('hex');
test('canonical built entry is the isolated SUTRA consumer workspace',async()=>{const html=await readFile(resolve(app,'dist/index.html'),'utf8');assert.match(html,/SUTRA \| The Open Intelligence Web/);assert.match(html,/id="consumer-workspace"/);for(const mode of ['public','byok','local'])assert.match(html,new RegExp('name="mode" value="'+mode+'"'));for(const id of ['ask','question','answer','status','cancel','nodes','events'])assert.match(html,new RegExp('id="'+id+'"'));assert.doesNotMatch(html,/KNOWLEDGE COMPILER|Explore, challenge and solve what matters|orbit-sw\.js|orbit\.webmanifest/);});
test('V3 build metadata pins exact source identity without claiming runtime health',async()=>{
 const info=JSON.parse(await readFile(resolve(app,'dist/build-info.json'),'utf8'));
 assert.equal(info.schema,'sutra-build-info/v1');assert.equal(info.releaseTrack,'v3-consumer');
 assert.match(info.releaseId,/^v3-[a-f0-9]{12}$/);assert.match(info.sourceCommit,/^[a-f0-9]{40}$/);
 assert.match(info.buildTimestamp,/^\d{4}-\d{2}-\d{2}T/);assert.ok(['SOURCE_DATE_EPOCH','source-commit-time-fallback'].includes(info.timestampSource));
 assert.equal(info.runtime.package,'@sutra/runtime');assert.match(info.runtime.version,/^\d+\.\d+\.\d+$/);
 assert.equal(info.capabilities.liveInference,'requires-admitted-route');assert.equal(info.capabilities.generalWebResearch,'not-publicly-verified');assert.equal(info.capabilities.recall,'not-enabled');
 assert.match(info.qualification,/does not prove/i);
 const html=await readFile(resolve(app,'dist/index.html'),'utf8');assert.match(html,/id="build-info"/);assert.match(html,/Build information/);
});
test('V2 does not publish retired lesson or media fixtures',async()=>{for(const rel of ['content/content-profile.json','content/source-catalog.json','transcripts/synthetic-timing.txt','media/timing-fixture.mp4'])await assert.rejects(access(resolve(app,'dist',rel)),{code:'ENOENT'});});
test('support wasm matches generated pin and browser egress is explicit HTTPS or loopback only',async()=>{const pin=(await readFile(resolve(app,'src/generated-support-pin.js'),'utf8')).match(/[a-f0-9]{64}/)?.[0];assert.ok(pin);assert.equal(sha(await readFile(resolve(app,'dist/support-lattice.wasm'))),pin);const headers=await readFile(resolve(app,'dist/_headers'),'utf8');assert.equal(rootStaticPolicy(assertV2StaticHeaders(headers)),V2_STATIC_CSP);assert.match(headers,/connect-src 'self' https: http:\/\/localhost:\* http:\/\/127\.0\.0\.1:\*;/);assert.doesNotMatch(headers,/Access-Control-Allow-Credentials/);});

test('V2 requires scoped WASM permission; packaged drift fails closed',async()=>{
 const [built,source]=await Promise.all([readFile(resolve(app,'dist/_headers'),'utf8'),readFile(resolve(app,'_headers'),'utf8')]);
 const withoutWasm=source.replace(" 'wasm-unsafe-eval'",'');
 assert.equal(built,source);
 assert.equal(built,withoutWasm.replace("script-src 'self';","script-src 'self' 'wasm-unsafe-eval';"));
 assert.doesNotMatch(withoutWasm,/wasm-unsafe-eval/);
 for(const mutant of [withoutWasm,built.replace("'wasm-unsafe-eval'","'unsafe-eval'"),built.replace("connect-src 'self' https: http://localhost:* http://127.0.0.1:*;","connect-src *;"),built.replace("frame-ancestors 'none'","frame-ancestors *"),built.replace("object-src 'none'","object-src *")]){
  assert.throws(()=>assertV2StaticHeaders(mutant));assert.throws(()=>guideCandidateHeaders(mutant));
 }
 const candidate=guideCandidateHeaders(built);
 assert.equal(candidate,built);
 assert.equal(rootStaticPolicy(candidate),V2_STATIC_CSP);
});

test('standalone Python verifier is byte-reproducible, inspectable and bound to exact source',async()=>{
 const archive=resolve(app,'dist/sutra-proof-verifier.pyz'),pin=archive+'.sha256';
 const bytes=await readFile(archive),expected=await readFile(pin,'ascii');assert.equal(expected,'sha256:'+sha(bytes)+'\n');
 const html=await readFile(resolve(app,'dist/index.html'),'utf8');assert.match(html,/href="\.\/sutra-proof-verifier\.pyz" download/);assert.match(html,/href="\.\/sutra-proof-verifier\.pyz\.sha256" download/);
 const checked=spawnSync('python3',['-B',resolve(app,'../../packages/sutra-knowledge/reference/test_offline_verifier.py'),'--build-only',archive,pin],{encoding:'utf8'});
 assert.equal(checked.status,0,checked.stderr||String(checked.error));assert.match(checked.stdout,/exact source manifest and deterministic rebuild verified/);
});

test('canonical consumer publication advertises only supported networks and public actions',async()=>{const manifest=JSON.parse(await readFile(resolve(app,'dist/agents/agent-manifest.json'),'utf8'));assert.deepEqual(manifest.networks.map(x=>x.name),['consumer','consumer_decision','sutra_verify','sutra_compute','sutra_opportunities']);assert.equal(manifest.networks[0].front_man,'planner');assert.equal(manifest.deployment.direct_byok,true);assert.equal(manifest.deployment.runtime,'/runtime.js');assert.equal(manifest.actions.bridge,'./bridge/action-bridge.html');assert.deepEqual(manifest.actions.agentTools.slice().sort(),['challenge_knowledge_link','execute_core','get_core_contract','get_sutra_capabilities','inspect_knowledge_link','list_knowledge_links','preview_knowledge_revision','review_source_details']);assert.equal(manifest.llm_router.configured,true);assert.equal(manifest.llm_router.availability,'runtime');assert.equal(manifest.llm_router.status_url,'/api/status');assert.equal(Object.hasOwn(manifest.llm_router,'available'),false);assert.equal(manifest.llm_router.base_url,'/api/v1');assert.equal(manifest.llm_router.mock,false);assert.equal(Object.hasOwn(manifest.llm_router,'model'),false);assert.deepEqual(manifest.allowed_peers,['https://deadline-desk-agent.pages.dev','https://grantmesh-hub.pages.dev','https://agenticsystemcore.com']);assert.deepEqual(JSON.parse(await readFile(resolve(app,'dist/agents/links.json'),'utf8')),{version:1,networks:{}});for(const rel of ['agent-mcp.json','.well-known/nsdeploy-agent.json'])assert.deepEqual(JSON.parse(await readFile(resolve(app,'dist/agents',rel),'utf8')),manifest.agent_mcp);assert.deepEqual(JSON.parse(await readFile(resolve(app,'dist/agents/.well-known/nsdeploy.json'),'utf8')),manifest.linking);const bridge=JSON.parse(await readFile(resolve(app,'dist/agents/bridge/agent-manifest.json'),'utf8'));assert.equal(bridge.networks[0].name,'consumer');const runtime=await readFile(resolve(app,'dist/runtime.js'),'utf8');assert.ok(runtime.length>40);assert.match(runtime,/\.\/assets\//);});

test('consumer publication contains a compilable data-only three-role graph',async()=>{
 const {compileNetwork}=await import('../../../packages/sutra-runtime/index.js');
 const manifest=JSON.parse(await readFile(resolve(app,'dist/agents/agent-manifest.json'),'utf8'));
 const entry=manifest.networks.find(x=>x.name==='consumer');assert.equal(entry.front_man,'planner');assert.equal(entry.hocon,'./consumer.network.json');
 const graph=JSON.parse(await readFile(resolve(app,'dist/agents/consumer.network.json'),'utf8'));
 assert.deepEqual(graph.tools.map(x=>x.name),['planner','analyst','critic']);
 assert.deepEqual(graph.tools[0].tools,['analyst','critic']);assert.ok(graph.tools.every(x=>x.tools.every(t=>typeof t==='string')));
 assert.equal(compileNetwork(graph,{name:'consumer',frontMan:'planner'}).frontMan,'planner');
});

test('grounded consumer network requires explicit caller site capability',async()=>{
 const {compileNetwork}=await import('../../../packages/sutra-runtime/index.js');
 const manifest=JSON.parse(await readFile(resolve(app,'dist/agents/agent-manifest.json'),'utf8'));
 const entry=manifest.networks.find(x=>x.name==='consumer_decision');assert.equal(entry.front_man,'planner');assert.equal(entry.hocon,'./consumer-decision.network.json');
 const graph=JSON.parse(await readFile(resolve(app,'dist/agents/consumer-decision.network.json'),'utf8'));
 assert.deepEqual(graph.tools[0].tools,['analyst','critic',{url:'/local/sutra-site'}]);
 assert.throws(()=>compileNetwork(graph,{name:entry.name,frontMan:entry.front_man}));
 assert.equal(compileNetwork(graph,{name:entry.name,frontMan:entry.front_man,allowSiteTools:true}).frontMan,'planner');
});

test('CORS is limited to public agent artifacts and reusable runtime modules, never private API',async()=>{const headers=await readFile(resolve(app,'dist/_headers'),'utf8');assertV2StaticHeaders(headers);const blocks=new Map(headers.trim().split(/\r?\n\r?\n/).map(block=>{const [path,...lines]=block.split(/\r?\n/);return [path,lines];}));for(const path of ['/agents/agent-manifest.json','/agents/consumer-decision.network.json','/agents/consumer.network.json','/agents/agent-mcp.json','/agents/.well-known/nsdeploy-agent.json','/agents/.well-known/nsdeploy.json','/.well-known/sutra-knowledge.json','/knowledge/*','/runtime.js','/assets/*'])assert.ok(blocks.get(path)?.includes('  Access-Control-Allow-Origin: *'),path);for(const changed of [headers.replace('/agents/agent-manifest.json\n  Access-Control-Allow-Origin: *','/api/*\n  Access-Control-Allow-Origin: *'),headers.replace('/agents/consumer.network.json\n  Access-Control-Allow-Origin: *','/agents/*\n  Access-Control-Allow-Origin: *'),headers.replace('Access-Control-Allow-Origin: *','Access-Control-Allow-Credentials: true'),headers.replace('  Access-Control-Allow-Origin: *\n','')])assert.throws(()=>assertV2StaticHeaders(changed));});

test('build publishes two portable knowledge links with exact resource pins',async()=>{
 const {admitKnowledgeLinkText}=await import('../../../packages/sutra-knowledge/knowledge-link.js');
 const index=JSON.parse(await readFile(resolve(app,'dist/.well-known/sutra-knowledge.json'),'utf8'));
 assert.equal(index.profile,'sutra-knowledge-index/v1');assert.deepEqual(index.links.map(x=>x.domain).sort(),['engineering','finance']);
 for(const item of index.links){
  const linkPath=resolve(app,'dist',item.href.replace(/^\//,'')),raw=await readFile(linkPath,'utf8'),link=admitKnowledgeLinkText(raw);
  assert.equal(link.id,item.id);
  const base=dirname(linkPath);
  const investigation=await readFile(resolve(base,link.investigation.url.replace(/^\.\//,'')));
  assert.equal('sha256:'+sha(investigation),link.investigation.digest);
  if(link.revision){
   const revision=await readFile(resolve(base,link.revision.url.replace(/^\.\//,'')));
   assert.equal('sha256:'+sha(revision),link.revision.digest);
  }
  for(const dep of link.dependsOn){
   if(dep.url.startsWith('./'))assert.equal('sha256:'+sha(await readFile(resolve(base,dep.url.slice(2)))),dep.digest);
  }
 }
});

test('reviewed graph needs explicit owning-workspace capability',async()=>{const {compileNetwork}=await import('../../../packages/sutra-runtime/index.js');const graph=JSON.parse(await readFile(resolve(app,'public/agents/reviewed-investigation.network.json'),'utf8'));assert.throws(()=>compileNetwork(graph,{name:'reviewed_investigation',frontMan:'planner'}),/bounded local tool list/);assert.equal(compileNetwork(graph,{name:'reviewed_investigation',frontMan:'planner',allowWorkspaceEvidence:true}).frontMan,'planner');});

test('retained peer graph requires explicit caller binding, not active consumer publication',async()=>{const {compileNetwork,resolveSymbolicPeerLinks}=await import('../../../packages/sutra-runtime/index.js');const g=JSON.parse(await readFile(resolve(app,'public/agents/peer-investigation.network.json'),'utf8')),l=JSON.parse(await readFile(resolve(app,'dist/agents/links.json'),'utf8'));assert.throws(()=>resolveSymbolicPeerLinks(g,l,'peer_investigation'));const resolved=resolveSymbolicPeerLinks(g,l,'peer_investigation',{version:1,networks:{peer_investigation:{guide_peer:GUIDE_ORIGIN+'/agents/checklist'}}});assert.deepEqual(resolved.tools[0].tools,[GUIDE_ORIGIN+'/agents/checklist']);assert.throws(()=>compileNetwork(resolved,{name:'peer_investigation',frontMan:'planner'}));assert.equal(compileNetwork(resolved,{name:'peer_investigation',frontMan:'planner',allowPeers:true}).frontMan,'planner');});

test('canonical artifact cannot include historical product entrypoints, source maps or old media assets',async()=>{
 const root=resolve(app,'dist');
 async function walk(dir){const out=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=resolve(dir,e.name);if(e.isSymbolicLink())throw Error('Unexpected artifact symlink: '+p);if(e.isDirectory())out.push(...await walk(p));else out.push(p.slice(root.length+1));}return out;}
 const paths=await walk(root);assert.ok(paths.includes('index.html'));assert.ok(paths.includes('agents/agent-manifest.json'));
 for(const p of paths){assert.doesNotMatch(p,/(?:^|[/_.-])(?:dhago|detour|afterimage)(?:[/_.-]|$)/i);assert.doesNotMatch(p,/\.map$|^media\/|^transcripts\//i);}
 const html=await readFile(resolve(root,'index.html'),'utf8');assert.doesNotMatch(html,/https?:\/\/(?:dhago|detour|afterimage)\./i);
});


test('static distribution carries exact root and bundled-runtime license notices',async()=>{
 for(const [name,source] of [["LICENSE.txt","LICENSE"],["NOTICE.txt","NOTICE"],["nsdeploy-LICENSE.txt","packages/sutra-runtime/vendor/nsdeploy/LICENSE.txt"],["nsdeploy-NOTICE.txt","packages/sutra-runtime/vendor/nsdeploy/NOTICE.md"]])assert.deepEqual(await readFile(resolve(app,'dist',name)),await readFile(resolve(app,'../..',source)),name);
});

test('lazy local OCR assets are pinned to installed npm packages with self-only egress',async()=>{
 const assets=resolve(app,'dist/ocr-assets/v1'),installed=resolve(app,'node_modules');
 const files=[['worker.min.js','tesseract.js/dist/worker.min.js'],
  ...['tesseract-core-lstm.wasm','tesseract-core-lstm.wasm.js','tesseract-core-simd-lstm.wasm','tesseract-core-simd-lstm.wasm.js'].map(name=>['core/'+name,'tesseract.js-core/'+name]),
  ['lang/eng.traineddata.gz','@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz']];
 for(const [relative,npmRelative] of files)assert.equal(sha(await readFile(resolve(assets,relative))),sha(await readFile(resolve(installed,npmRelative))),relative);
 const headers=await readFile(resolve(app,'dist/_headers'),'utf8');
 assert.match(headers,/\/ocr-assets\/v1\/\*/);assert.equal(rootStaticPolicy(headers),V2_STATIC_CSP);
 await assert.rejects(access(resolve(app,'dist/orbit-sw.js')),{code:'ENOENT'});
});

test('action bridge is the only intentionally framable SUTRA surface',async()=>{
 const headers=await readFile(resolve(app,'dist/_headers'),'utf8');assertV2StaticHeaders(headers);
 const block=headers.trim().split(/\r?\n\r?\n/).find(x=>x.startsWith('/agents/bridge/*\n'));assert.ok(block);
 assert.match(block,/! Content-Security-Policy/);assert.match(block,/! X-Frame-Options/);assert.ok(block.includes('Content-Security-Policy: '+V2_BRIDGE_CSP));
 const bridge=await readFile(resolve(app,'dist/agents/bridge/action-bridge.js'),'utf8');assert.match(bridge,/nsdeploy-actions-v1/);assert.doesNotMatch(bridge,/propose_question_revision|review_living_version|read_workspace/);
});

test('public site actions no longer advertise retired workspace hooks',async()=>{
 const source=await readFile(resolve(app,'dist/agents/site-actions.js'),'utf8');
 assert.doesNotMatch(source,/proposeQuestion|readWorkspace|reviewLivingVersion|__SUTRA_AGENT_ACTIONS__/);assert.match(source,/executePublicCore/);
});

// The standalone Git-connected Pages build is not the private ingress dist.
// Enforce the free-plan asset envelope on the actual output, including dotfiles.
test('standalone Pages artifact fits free-plan limits and excludes build secret canaries',async()=>{
 const root=resolve(app,'dist'),files=[];
 async function walk(dir){
  for(const entry of await readdir(dir,{withFileTypes:true})){
   const path=resolve(dir,entry.name);
   if(entry.isDirectory())await walk(path);
   else if(entry.isFile())files.push(path);
   else assert.fail('Unexpected non-regular artifact: '+path);
  }
 }
 await walk(root);
 assert.ok(files.length>0&&files.length<=20000,'Pages Free maximum: 20,000 files');
 let totalBytes=0,maxBytes=0;
 for(const file of files){
  const {size}=await stat(file);
  assert.ok(size<=25*1024*1024,'Pages maximum 25 MiB per asset: '+file);
  totalBytes+=size;maxBytes=Math.max(maxBytes,size);
  const bytes=await readFile(file);
  assertNoSecret(bytes,file);
 }
 console.log(JSON.stringify({standalonePages:{fileCount:files.length,totalBytes,maxFileBytes:maxBytes}}));
});


test('release inventory pins every distributable byte and bundled license declaration',async()=>{
 const root=resolve(app,'dist'),inventory=JSON.parse(await readFile(resolve(root,'release-inventory.json'),'utf8'));
 assert.equal(inventory.schema,'sutra-release-inventory/v1');assert.equal(inventory.product,'sutra-v3-consumer');assert.equal(inventory.authority,'NONE');
 assert.match(inventory.packageLockSha256,/^sha256:[a-f0-9]{64}$/);
 assert.equal(inventory.packageLockSha256,'sha256:'+sha(await readFile(resolve(app,'package-lock.json'))));
 const actual=[];
 async function walk(dir){
  for(const entry of await readdir(dir,{withFileTypes:true})){
   const file=resolve(dir,entry.name);
   if(entry.isDirectory())await walk(file);
   else if(entry.isFile()){
    const rel=file.slice(root.length+1).split('\\').join('/');
    if(rel==='release-inventory.json')continue;
    const bytes=await readFile(file),meta=await stat(file);
    actual.push({path:rel,bytes:meta.size,sha256:'sha256:'+sha(bytes)});
   }else assert.fail('Unexpected inventory entry: '+file);
  }
 }
 await walk(root);actual.sort((a,b)=>a.path.localeCompare(b.path));
 assert.deepEqual(inventory.files,actual);
 assert.deepEqual(inventory.licenses.slice(0,2).map(x=>x.licenseFile),['LICENSE.txt','nsdeploy-LICENSE.txt']);
 const ocr=inventory.licenses.find(x=>x.scope==='Local OCR runtime/assets');
 assert.deepEqual(ocr.packages.map(x=>x.package).sort(),['@tesseract.js-data/eng','tesseract.js','tesseract.js-core'].sort());
 assert.ok(ocr.packages.every(x=>typeof x.version==='string'&&typeof x.license==='string'&&x.license.length>0));
 assert.match(inventory.qualification,/Byte inventory/);
});


test('release pins the observed Open Agentic Web MVP 0.3 basis and required public surfaces',async()=>{
 const pin=JSON.parse(await readFile(resolve(app,'dist/conformance/open-agentic-web-upstream.json'),'utf8'));
 assert.equal(pin.schema,'sutra-upstream-conformance-pin/v1');assert.equal(pin.upstream.specification.profile,'0.3');
 assert.equal(pin.upstream.commit,'90d561d6185d3b5625f9d8055da4d259074af745');assert.equal(pin.upstream.specification.blobSha,'b72fcdf433e323e30a6052e9e0c0718b835672c1');
 const manifest=JSON.parse(await readFile(resolve(app,'dist/agents/agent-manifest.json'),'utf8'));
 const network=manifest.networks.find(x=>x.name==='consumer');assert.equal(network.front_man,'planner');assert.equal(network.hocon,'./consumer.network.json');
 assert.equal(manifest.deployment.self_contained_runtime,true);assert.equal(manifest.deployment.browser_mock,false);assert.equal(manifest.deployment.direct_byok,true);
 assert.equal(manifest.peer_policy.mode,'closed');assert.deepEqual(manifest.allowed_peers,['https://deadline-desk-agent.pages.dev','https://grantmesh-hub.pages.dev','https://agenticsystemcore.com']);assert.ok(manifest.actions.agentTools.includes('challenge_knowledge_link'));assert.ok(manifest.actions.agentTools.includes('preview_knowledge_revision'));
 for(const rel of ['runtime.js','knowledge-runtime.js','agents/knowledge-actions.js','agents/links.json','agents/bridge/action-bridge.html'])await access(resolve(app,'dist',rel));
});


test('release carries current machine-readable production baseline',async()=>{
 const report=JSON.parse(await readFile(resolve(app,'dist/conformance/release-baseline.json'),'utf8'));
 assert.equal(report.schema,'sutra-release-baseline/v1');assert.equal(report.production.origin,'https://sutra-agentic-web.pages.dev');assert.equal(report.product.application,'apps/sutra-v2');assert.equal(report.interoperability.genericPeerLoader,true);assert.deepEqual(report.interoperability.twoPeerJourney,['BacaJelas','VoiceLoom']);assert.equal(report.interoperability.publishers.length,5);
});


test('public cross-site knowledge tools stay read-only, deterministic and backed by the stable knowledge runtime',async()=>{
 const manifest=JSON.parse(await readFile(resolve(app,'dist/agents/agent-manifest.json'),'utf8'));
 const bridge=await readFile(resolve(app,'dist/agents/bridge/bridge-actions.js'),'utf8');
 const shared=await readFile(resolve(app,'dist/agents/knowledge-actions.js'),'utf8');
 const runtimePath=resolve(app,'dist/knowledge-runtime.js'),runtime=await readFile(runtimePath,'utf8');
 const runtimeApi=await import(pathToFileURL(runtimePath).href);
 assert.equal(typeof runtimeApi.admitKnowledgeLinkText,'function');assert.equal(typeof runtimeApi.challengePortableKnowledge,'function');assert.equal(typeof runtimeApi.previewPortableRevision,'function');assert.equal(typeof runtimeApi.parseUniqueJson,'function');
 for(const name of ['challenge_knowledge_link','preview_knowledge_revision']){
  assert.ok(manifest.actions.agentTools.includes(name));assert.match(bridge,new RegExp("name:'"+name+"'"));
 }
 assert.match(bridge,/effect:'read'/);assert.match(bridge,/callerOrigins:\['\*'\]/);
 assert.match(shared,/challengePortableKnowledge/);assert.match(shared,/previewPortableRevision/);assert.match(shared,/PIN_MISMATCH/);
 assert.doesNotMatch(shared,/localStorage|sessionStorage|document\.|__SUTRA_AGENT_ACTIONS__/);
 assert.ok(runtime.length>50);
 // Rollup may group the portable operations with other shared modules; prove
 // the actual exported behavior and local generated assets, not a chunk label.
 const imports=[...runtime.matchAll(/from\s*["'](\.\/assets\/[A-Za-z0-9_-]+\.js)["']/g)];
 assert.ok(imports.length>0);
 for(const [,file] of imports)await access(resolve(app,'dist',file));
 const parent=JSON.parse(await readFile(resolve(app,'dist/knowledge/cash-flow.investigation.json'),'utf8'));
 const child=JSON.parse(await readFile(resolve(app,'dist/knowledge/cash-flow.revision.json'),'utf8'));
 const replay=await runtimeApi.replayPortableKnowledge(parent);
 assert.equal(replay.versionDigest,parent.versionDigest);
 const challenge=await runtimeApi.challengePortableKnowledge(parent,{maxScenarios:8});
 assert.equal(challenge.versionDigest,parent.versionDigest);
 assert.equal(challenge.decisionAuthority,'NONE');
 const preview=await runtimeApi.previewPortableRevision(parent,child);
 assert.equal(preview.parentDigest,parent.versionDigest);
 assert.equal(preview.childDigest,child.versionDigest);
 assert.equal(preview.decisionAuthority,'NONE');
});


test('built local Core contract matches the existing browser runtime and executes real exact computation',async()=>{
 const api=await import(pathToFileURL(resolve(app,'dist/knowledge-runtime.js')).href);
 const contract=JSON.parse(await readFile(resolve(app,'dist/sutra-core-contract.json'),'utf8'));
 assert.deepEqual(contract,api.coreContract);assert.equal(contract.profile,'sutra-core/v1');
 assert.equal(await readFile(resolve(app,'dist/knowledge-runtime.d.ts'),'utf8'),(await readFile(resolve(app,'../../packages/sutra-knowledge/public-core.d.ts'),'utf8'))+'\n'+(await readFile(resolve(app,'../../packages/sutra-knowledge/core-provider.d.ts'),'utf8')));
 assert.equal(typeof api.inspectCoreProvider,'function');
 // Invalid target and denied approval must never call the injected transport.
 let contacts=0;const fetchImpl=async()=>{contacts++;throw Error('unexpected transport');};
 await assert.rejects(api.inspectCoreProvider({manifestUrl:'https://example.invalid/private',decide:()=> 'allow',fetchImpl}),/CORE_PROVIDER_URL/);
 await assert.rejects(api.inspectCoreProvider({manifestUrl:'https://example.invalid/agents/agent-manifest.json',decide:()=> 'deny',fetchImpl}),e=>e.code==='CONSENT_DENIED');assert.equal(contacts,0);
 const graphText=JSON.stringify({schemaVersion:1,nodes:[{id:'x',kind:'input',value:'4',dimension:[0,0,0],basis:'synthetic declared input'}]});
 const result=await api.executeCore(JSON.stringify({profile:contract.profile,operation:'evaluate_graph',input:{graphText}}));
 assert.equal(result.status,'completed');assert.equal(result.result.report.receipts[0].outcome.value,'4/1');assert.equal(result.authority,'NONE');
 const capsule=await api.createComputationalCapsule(JSON.stringify({kind:'exact_graph',graphText})),replayed=await api.verifyComputationalCapsule(capsule.capsuleText,capsule.expectedDigest);
 assert.equal(replayed.status,'VERIFIED');assert.equal(replayed.state.result.reportText,result.result.reportText);
 const headers=await readFile(resolve(app,'dist/_headers'),'utf8');
 for(const route of ['/knowledge-runtime.js','/sutra-core-contract.json','/knowledge-runtime.d.ts']){
  const block=headers.trim().split(/\r?\n\r?\n/).find(x=>x.startsWith(route+'\n'));
  assert.ok(block?.includes('Access-Control-Allow-Origin: *'));
 }
});

test('standalone consumer executes actual generated Core SDK with no flagship UI',()=>{
 const script=resolve(app,'../../tools/sutra-neutral-consumer/core-sdk.mjs'),entry=resolve(app,'dist/knowledge-runtime.js');
 const p=spawnSync(process.execPath,[script,entry],{encoding:'utf8',timeout:30000,maxBuffer:1048576});assert.equal(p.status,0,p.stderr||String(p.error));
 const r=JSON.parse(p.stdout);assert.equal(r.operations,18);assert.equal(r.original,'constraint_refuted');assert.equal(r.revised,'constraint_satisfied');assert.deepEqual(r.unaffected,['threshold']);assert.equal(r.authority,'NONE');
});

test('consumer artifact excludes retired PWA shell and declares disabled offline cache',async()=>{
 const dist=resolve(app,'dist'),info=JSON.parse(await readFile(resolve(dist,'build-info.json'),'utf8')),inv=JSON.parse(await readFile(resolve(dist,'release-inventory.json'),'utf8'));
 assert.deepEqual(info.offlineCache,{profile:'disabled-consumer-clean-origin',authority:'NONE'});
 for(const path of ["offline.html","orbit-sw.js","orbit.webmanifest","sutra-orbit.svg","agents/sutra.network.json","agents/investigation.network.json","agents/reviewed-investigation.network.json","agents/peer-investigation.network.json"]){
  await assert.rejects(access(resolve(dist,path)),{code:'ENOENT'});
  assert.equal(inv.files.some(x=>x.path===path),false);
 }
 const html=await readFile(resolve(dist,'index.html'),'utf8');
 assert.doesNotMatch(html,/orbit-sw\.js|orbit\.webmanifest|offline\.html/);
 const headers=await readFile(resolve(dist,'_headers'),'utf8');assert.throws(()=>assertV2StaticHeaders(headers.replace('/orbit-sw.js\n  Cache-Control: no-store','/orbit-sw.js\n  Cache-Control: public, max-age=31536000, immutable')));
});

test('runtime notices retain exact installed notice bytes and native source blob pins without claiming legal clearance',async()=>{
 const dir=resolve(app,'dist'),manifest=JSON.parse(await readFile(resolve(dir,'third-party-notices/manifest.json'),'utf8'));
 const lock=JSON.parse(await readFile(resolve(app,'package-lock.json'),'utf8'));
 assert.equal(manifest.schema,'sutra-third-party-notices/v1');assert.equal(manifest.authority,'NONE');
 assert.deepEqual(manifest.packages.map(p=>[p.name,p.version]).sort(),Object.entries(lock.packages).filter(([k,v])=>k&&!v.dev).map(([k,v])=>[k.slice(13),v.version]).sort());
 for(const p of manifest.packages)for(const n of p.notices){
  const original=await readFile(resolve(app,'node_modules',p.name,n.sourceFile)),published=await readFile(resolve(dir,n.path));
  assert.deepEqual(published,original);assert.equal(n.sha256,'sha256:'+sha(published));
 }
 const pinned=JSON.parse(await readFile(resolve(app,'third-party-notices/ocr-native/manifest.json'),'utf8'));
 assert.equal(manifest.native.notices.length,pinned.notices.length);
 for(const n of manifest.native.notices){
  const bytes=await readFile(resolve(dir,n.path));
  assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),n.blobSha);
  assert.equal(n.sha256,'sha256:'+sha(bytes));
  assert.ok(pinned.notices.some(p=>p.file===n.file&&p.blobSha===n.blobSha));
 }
 assert.deepEqual(manifest.native.buildReferences,pinned.buildReferences);
 assert.equal(manifest.native.binaries.length,4);
 for(const b of manifest.native.binaries){
  assert.ok(pinned.binaryReferences.some(r=>JSON.stringify(r)===JSON.stringify(b.reference)));
  const bytes=await readFile(resolve(dir,'ocr-assets/v1/core',b.reference.path));
  assert.deepEqual(bytes,await readFile(resolve(app,'node_modules/tesseract.js-core',b.reference.path)));
  assert.equal(b.actual.bytes,bytes.length);assert.equal(b.actual.sha256,'sha256:'+sha(bytes));
  assert.equal(b.actual.gitBlob,createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'));
  assert.equal(b.referenceMatch,b.actual.gitBlob===b.reference.gitBlob&&b.actual.bytes===b.reference.bytes);
 }
 assert.equal(manifest.native.referenceMatch,manifest.native.binaries.every(b=>b.referenceMatch));
 assert.equal(manifest.reviewRequired.some(r=>r.reason==='NATIVE_REFERENCE_BYTES_MISMATCH'),!manifest.native.referenceMatch);
 const modelPinned=JSON.parse(await readFile(resolve(app,'third-party-notices/ocr-model/manifest.json'),'utf8'));
 const model=manifest.model,modelBytes=await readFile(resolve(dir,modelPinned.publishedPath));
 assert.deepEqual(modelBytes,await readFile(resolve(app,'node_modules',modelPinned.package,modelPinned.installedPath)));
 assert.deepEqual(model.reference,modelPinned.reference);assert.equal(model.actual.bytes,modelBytes.length);
 assert.equal(model.actual.sha256,'sha256:'+sha(modelBytes));
 assert.equal(model.actual.gitBlob,createHash('sha1').update('blob '+modelBytes.length+'\0').update(modelBytes).digest('hex'));
 assert.equal(model.referenceMatch,model.actual.gitBlob===model.reference.gitBlob&&model.actual.bytes===model.reference.bytes);
 assert.equal(model.notices.length,2);
 for(const n of model.notices){
  const bytes=await readFile(resolve(dir,n.path));assert.ok(modelPinned.notices.some(x=>x.file===n.file&&x.blobSha===n.blobSha));
  assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),n.blobSha);
  assert.equal(n.sha256,'sha256:'+sha(bytes));
 }
 assert.ok(manifest.reviewRequired.some(r=>r.reason===(model.referenceMatch?'TRAINEDDATA_UPSTREAM_AND_DISTRIBUTION_REVIEW':'TRAINEDDATA_REFERENCE_BYTES_MISMATCH')));
 assert.ok(manifest.reviewRequired.some(r=>r.reason==='BINARY_COMPOSITION_AND_CORRESPONDING_SOURCE_REVIEW'));
 assert.match(manifest.qualification,/not a complete SBOM/);
});


test('public navigation metadata and missing-route fallback are explicit',async()=>{
 const [notFound,robots,sitemap]=await Promise.all(['404.html','robots.txt','sitemap.xml'].map(name=>readFile(resolve(app,'dist',name),'utf8')));
 assert.match(notFound,/404 · Not found/);assert.match(notFound,/href="\.\/"/);
 assert.equal(robots.includes('\\n'),false);assert.deepEqual(robots.trim().split(/\r?\n/),['User-agent: *','Allow: /','','Sitemap: https://sutra-agentic-web.pages.dev/sitemap.xml']);
 assert.equal(sitemap.includes('\\n'),false);assert.equal(sitemap.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset'),true);assert.match(sitemap,/https:\/\/sutra-agentic-web\.pages\.dev\//);
});


test('declared opportunity connections have a closed exact origin allow-list; base graph stays local',async()=>{
 const base=resolve(app,'dist/agents');
 const manifest=JSON.parse(await readFile(resolve(base,'agent-manifest.json'),'utf8'));
 const network=JSON.parse(await readFile(resolve(base,'sutra-opportunities.network.json'),'utf8'));
 const targets=network.tools.flatMap(a=>a.tools.filter(t=>typeof t==='string'&&t.startsWith('https://')));
 assert.equal(targets.length,3);
 assert.deepEqual(targets.map(t=>new URL(t).origin),manifest.allowed_peers);
 assert.equal(manifest.peer_policy.mode,'closed');
 const consumer=JSON.parse(await readFile(resolve(base,'consumer.network.json'),'utf8'));
 assert.ok(consumer.tools.every(a=>a.tools.every(t=>typeof t==='string'&&!/^https?:/.test(t))));
 const html=await readFile(resolve(app,'dist/index.html'),'utf8');
 assert.match(html,/<link rel="agent-manifest" href="[^"]*agents\/agent-manifest\.json">/);
});

test('public source review is a bounded deterministic read and refuses unsupported input',async()=>{
 const {reviewPublicSource}=await import(pathToFileURL(resolve(app,'dist/agents/knowledge-actions.js')).href);
 const input={sourceText:'Deadline 20 December 2026; cost NPR 1000.',candidateText:'Deadline 20 December 2027; cost USD 1000.'};
 const changed=reviewPublicSource(input);
 assert.equal(changed.status,'reviewed');assert.equal(changed.authority,'NONE');
 assert.ok(changed.review.conflicts.some(x=>x.category==='date'));assert.ok(changed.review.conflicts.some(x=>x.category==='currencyAmount'));
 assert.deepEqual(reviewPublicSource(input),changed);
 assert.equal(reviewPublicSource({sourceText:'Deadline 20 December 2026.',candidateText:'Deadline 2026-12-20.'}).review.conflicts.length,0);
 assert.equal(reviewPublicSource({sourceText:'Hello',candidateText:'Bonjour'}).status,'not_applicable');
 for(const bad of [{...input,extra:true},{...input,sourceText:'x'.repeat(991)},{...input,candidateText:'😀'.repeat(6100)},{...input,sourceText:' '},Object.defineProperty({candidateText:'x'},'sourceText',{get(){throw Error('EXECUTED_GETTER')}})])assert.throws(()=>reviewPublicSource(bad),/PUBLIC_KNOWLEDGE_REVIEW_INPUT_LIMIT/);
});
