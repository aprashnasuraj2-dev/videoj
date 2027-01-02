import {readFile,readdir,lstat} from 'node:fs/promises';
import {resolve,relative,dirname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {assertNoSecret} from './candidate-fingerprint.mjs';
import {securityHeaders} from '../../services/sutra-api/worker.js';
import {guideCandidateHeaders,assertV2StaticHeaders,rootStaticPolicy,V2_STATIC_CSP,GUIDE_ORIGIN} from '../../apps/sutra-v2/static-headers.mjs';
const root=dirname(fileURLToPath(import.meta.url)),original=resolve(root,'../../apps/sutra-v2/dist'),candidate=resolve(root,'dist'),guide=resolve(root,'../../apps/sutra-peer/dist');
const read=(dir,name)=>readFile(resolve(dir,name));
const digest=b=>createHash('sha256').update(b).digest('hex');
const OCR_PREFIX='ocr-assets/v1/';
const OCR_FILES=Object.freeze([
 ['worker.min.js','tesseract.js/dist/worker.min.js'],
 ...['tesseract-core-lstm','tesseract-core-simd-lstm'].flatMap(n=>['.wasm','.wasm.js'].map(ext=>['core/'+n+ext,'tesseract.js-core/'+n+ext])),
 ['lang/eng.traineddata.gz','@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz']
].map(([file,dependency])=>({file:OCR_PREFIX+file,dependency})));
const OCR_NAMES=new Set(OCR_FILES.map(x=>x.file));
async function inventory(dir,allowOcr=false){
 const paths=[];let total=0,ocrBytes=0,ocrCount=0;
 const base=await lstat(dir);assert.ok(base.isDirectory()&&!base.isSymbolicLink(),'Artifact root must be a real directory');
 async function walk(d){for(const entry of await readdir(d)){const p=resolve(d,entry),stat=await lstat(p);if(stat.isSymbolicLink())throw Error('Unexpected symbolic link');if(stat.isDirectory())await walk(p);else if(stat.isFile()){const name=relative(dir,p).split(sep).join('/');
  if(name.startsWith(OCR_PREFIX)){assert.ok(allowOcr&&OCR_NAMES.has(name),'Unexpected OCR asset path');ocrBytes+=stat.size;ocrCount++;assert.ok(stat.size>0&&stat.size<=24*1024*1024&&ocrBytes<=80*1024*1024&&ocrCount<=OCR_FILES.length,'OCR artifact size/count bound exceeded');}
  else {total+=stat.size;assert.ok(total<=32*1024*1024,'Static artifact size/count bound exceeded');}
  assert.ok(paths.length<160,'Static artifact count bound exceeded');paths.push(name);
 }else throw Error('Unexpected build entry');}}
 await walk(dir);return paths.sort();
}
const src=await inventory(original,true),dst=await inventory(candidate,true),peer=await inventory(guide);
const index=(await read(original,'index.html')).toString();
const {compileNetwork,resolveSymbolicPeerLinks}=await import('../../packages/sutra-runtime/index.js');
const {parseUniqueJson}=await import('../../packages/sutra-consent/strict-json.js');
const json=async(dir,name)=>parseUniqueJson((await read(dir,name)).toString('utf8'));
const callerNetworks=[
 ['consumer','planner','./consumer.network.json'],
 ['consumer_decision','planner','./consumer-decision.network.json'],
 ['sutra_verify','verifier','./sutra-verify.network.json'],
 ['sutra_compute','calculator','./sutra-compute.network.json'],
 ['sutra_opportunities','opportunity_planner','./sutra-opportunities.network.json']
];
const opportunityTools=Object.freeze(['https://deadline-desk-agent.pages.dev/deadline_desk','https://grantmesh-hub.pages.dev/grantmesh_hub','https://agenticsystemcore.com/desk/brief_desk']);
const opportunityOrigins=opportunityTools.map(url=>new URL(url).origin);
const guideNetworks=[['checklist','checklist','./checklist.network.json']];
function requirePublication(files,manifest,expected,html,caller){
 const required=['index.html','_headers','agents/agent-manifest.json','agents/links.json',...expected.map(e=>'agents/'+e[2].slice(2))];
 if(caller)required.push('runtime.js','support-lattice.wasm','sutra-proof-verifier.pyz','sutra-proof-verifier.pyz.sha256','_routes.json');
 for(const name of required)assert.ok(files.includes(name),'Missing public artifact: '+name);
 assert.deepEqual(manifest.networks.map(n=>[n.name,n.front_man,n.hocon]),expected,'Publication identity drift');
 assert.deepEqual(manifest.allowed_peers,caller?opportunityOrigins:[]);
 if(caller){
  assert.equal(manifest.brand,'SUTRA');
  assert.equal(manifest.peer_policy?.mode,'closed');
  assert.deepEqual(manifest.deployment,{mode:'static',self_contained_runtime:true,browser_mock:false,direct_byok:true,direct_mcp_requires_cors:true,public_mcp_facade:false,runtime:'/runtime.js'});
  assert.deepEqual(manifest.actions,{version:1,module:'./site-actions.js',bridge:'./bridge/action-bridge.html',agentTools:['get_sutra_capabilities','list_knowledge_links','inspect_knowledge_link','challenge_knowledge_link','preview_knowledge_revision','get_core_contract','execute_core','review_source_details']});
  assert.deepEqual(manifest.core,{profile:'sutra-core/v1',contract:'/sutra-core-contract.json',entry:'/knowledge-runtime.js',action:'execute_core',authority:'NONE'});
  assert.deepEqual(manifest.knowledge,{profile:'sutra-knowledge-link/v1',index:'/.well-known/sutra-knowledge.json',operations:['replay','challenge','fork','propose_revision'],authority:'NONE'});
  assert.deepEqual(manifest.agent_mcp,{protocol:'nsdeploy-agent-mcp/v1',network:'consumer',front_man:'planner',available:false,reason:manifest.agent_mcp.reason});
  assert.equal(manifest.linking?.protocol,'nsdeploy-link/v1');
 }else{
  assert.deepEqual(manifest.peer_policy,{mode:'closed'});
  assert.deepEqual(manifest.deployment,{mode:'static'});
 }
 if(caller){
  const entries=[...html.matchAll(/<script\b[^>]*\btype=["']module["'][^>]*\bsrc=["']([^"']+)["'][^>]*>/g)].map(m=>m[1]);
  assert.equal(entries.length,1,'Expected a single Vite runtime entry');
  assert.match(entries[0],/^(?:\.\/|\/)?assets\/[A-Za-z0-9_-]+\.js$/);
  assert.ok(files.includes(entries[0].replace(/^(?:\.\/|\/)/,'')),'Missing browser runtime entry');
 }
 for(const name of files){
  assert.doesNotMatch(name,/(^|\/)(?:\.env(?:\.[^/]*)?|\.git|node_modules|functions|\.wrangler|dhago|detour|afterimage|transcripts|media|content)(?:\/|$)|\.(?:pem|key|p12|map)$/i,'Forbidden publication path: '+name);
 }
}
// Static publication is deliberately closed to an exact inventory plus the
// exact Vite asset set produced by the source build. Unknown matching JS/CSS
// cannot ride along merely because it has a plausible hashed asset filename.
const knowledgeFixed=[
 '.well-known/sutra-knowledge.json',
 'knowledge/cash-flow-sales.source.json',
 'knowledge/cash-flow-income.source.json',
 'knowledge/cash-flow.investigation.json',
 'knowledge/cash-flow.revision.json',
 'knowledge/cash-flow.knowledge.json',
 'knowledge/route-resilience-planned.source.json',
 'knowledge/route-resilience-observed.source.json',
 'knowledge/route-resilience-threshold.source.json',
 'knowledge/route-resilience.investigation.json',
 'knowledge/route-resilience.revision.json',
 'knowledge/route-resilience.knowledge.json'
]
// Exact paths observed from the pinned installed runtime closure and native notice pins.
// A dependency change requires deliberate review, not a broad directory exception.
const noticeFixed=[
  "manifest.json",
  "npm/bmp-js/LICENSE.txt",
  "npm/idb-keyval/LICENCE.txt",
  "npm/idb/LICENSE.txt",
  "npm/is-electron/LICENSE.txt",
  "npm/is-url/LICENSE-MIT.txt",
  "npm/node-fetch/LICENSE.md.txt",
  "npm/opencollective-postinstall/LICENSE.txt",
  "npm/regenerator-runtime/LICENSE.txt",
  "npm/tesseract.js-core/LICENSE.txt",
  "npm/tesseract.js/LICENSE.md.txt",
  "npm/wasm-feature-detect/LICENSE.txt",
  "npm/webidl-conversions/LICENSE.md.txt",
  "npm/whatwg-url/LICENSE.txt.txt",
  "npm/zlibjs/LICENSE.txt",
  "ocr-native/giflib/COPYING.txt",
  "ocr-native/leptonica/leptonica-license.txt.txt",
  "ocr-native/libjpeg/README.txt",
  "ocr-native/libpng/LICENSE.txt",
  "ocr-native/libtiff/COPYRIGHT.txt",
  "ocr-native/libwebp/COPYING.txt",
  "ocr-native/libwebp/PATENTS.txt",
  "ocr-native/openlibm/LICENSE.md.txt",
  "ocr-native/tesseract/LICENSE.txt",
  "ocr-native/zlib/README.txt",
  "ocr-model/naptha-tessdata-LICENSE.txt",
  "ocr-model/tessdata-best-LICENSE.txt"
].map(p=>'third-party-notices/'+p);
const callerFixed=[...noticeFixed,'index.html','404.html','robots.txt','sitemap.xml','verify/index.html','verify/verify.js','_headers','_routes.json','runtime.js','knowledge-runtime.js','knowledge-runtime.d.ts','sutra-core-contract.json','conformance/open-agentic-web-upstream.json','conformance/release-baseline.json','build-info.json','agents/agent-manifest.json','agents/links.json','agents/agent-mcp.json','agents/site-actions.js','agents/knowledge-actions.js','agents/.well-known/nsdeploy-agent.json','agents/.well-known/nsdeploy.json','agents/bridge/action-bridge.html','agents/bridge/agent-manifest.json','agents/bridge/bridge-actions.js','agents/bridge/action-bridge.js','agents/opportunity-team.json','agents/sutra-directory-qualification.json','agents/sutra-directory.json','agents/verification-kit.mjs','agents/workflow-kit.mjs',...callerNetworks.map(n=>'agents/'+n[2].slice(2)),'support-lattice.wasm','sutra-proof-verifier.pyz','sutra-proof-verifier.pyz.sha256','LICENSE.txt','NOTICE.txt','nsdeploy-LICENSE.txt','nsdeploy-NOTICE.txt','release-inventory.json',...OCR_FILES.map(x=>x.file),...knowledgeFixed];
const guideFixed=['index.html','_headers','agents/agent-manifest.json','agents/checklist.network.json','agents/links.json','.well-known/sutra-knowledge.json','knowledge/route-capacity.knowledge.json','knowledge/route-capacity.investigation.json','knowledge/route-capacity.source.json','sutra-core-contract.json','knowledge/grouped-breakdown.capsule.json','peer.config.json','src/main.js','src/style.css','LICENSE.txt','NOTICE.txt'];
const sourceAssets=src.filter(p=>/^assets\/[A-Za-z0-9_-]+\.(?:js|css)$/.test(p));
function exactInventory(files,fixed,caller){
 const assets=files.filter(p=>/^assets\/[A-Za-z0-9_-]+\.(?:js|css)$/.test(p));
 if(caller){
  assert.ok(sourceAssets.some(p=>p.endsWith('.css')),'Missing generated CSS asset');
  assert.ok(sourceAssets.some(p=>p.endsWith('.js')),'Missing generated application JS asset');
  assert.deepEqual([...assets].sort(),[...sourceAssets].sort(),'Generated runtime asset inventory drift');
 }else assert.equal(assets.length,0);
 assert.deepEqual([...files].sort(),[...fixed,...(caller?sourceAssets:[])].sort(),'Unexpected or missing static artifact');
}
exactInventory(dst,callerFixed,true);exactInventory(peer,guideFixed,false);
const noticeManifest=await json(original,'third-party-notices/manifest.json');
assert.equal(noticeManifest.schema,'sutra-third-party-notices/v1');assert.equal(noticeManifest.authority,'NONE');
const noticeEntries=[...noticeManifest.packages.flatMap(p=>p.notices),...noticeManifest.native.notices,...noticeManifest.model.notices];
assert.deepEqual(noticeEntries.map(n=>n.path).sort(),noticeFixed.filter(p=>!p.endsWith('/manifest.json')).sort());
for(const n of noticeEntries)for(const dir of [original,candidate]){
 const bytes=await read(dir,n.path);assert.equal(bytes.length,n.bytes);assert.equal('sha256:'+digest(bytes),n.sha256);
}
for(const name of noticeFixed)assert.throws(()=>exactInventory(dst.filter(p=>p!==name),callerFixed,true));
assert.throws(()=>exactInventory([...dst,'third-party-notices/extra.txt'],callerFixed,true));

for(const {file,dependency} of OCR_FILES){
 const installed=await read(resolve(root,'../../apps/sutra-v2/node_modules'),dependency);
 assert.equal(digest(await read(original,file)),digest(installed),'OCR source asset mismatch: '+file);
 assert.equal(digest(await read(candidate,file)),digest(installed),'OCR candidate asset mismatch: '+file);
}
assert.throws(()=>exactInventory([...dst,'ocr-assets/v1/extra.wasm'],callerFixed,true));
assert.throws(()=>exactInventory(dst.filter(p=>p!==OCR_FILES[0].file),callerFixed,true));
const licenseSources=[["LICENSE.txt","LICENSE"],["NOTICE.txt","NOTICE"],["nsdeploy-LICENSE.txt","packages/sutra-runtime/vendor/nsdeploy/LICENSE.txt"],["nsdeploy-NOTICE.txt","packages/sutra-runtime/vendor/nsdeploy/NOTICE.md"]];
for(const [dir,entries] of [[candidate,licenseSources],[guide,licenseSources.slice(0,2)]])for(const [name,source] of entries){assert.deepEqual(await read(dir,name),await read(resolve(root,'../..'),source),name+' license/notice mismatch');}
for(const [files,fixed,caller] of [[dst,callerFixed,true],[peer,guideFixed,false]])for(const name of fixed.filter(x=>/LICENSE|NOTICE/.test(x)))assert.throws(()=>exactInventory(files.filter(x=>x!==name),fixed,caller));
for(const path of ['extra.json','assets/secret.txt','assets/another.js','agents/extra.network.json','retired/index.html'])assert.throws(()=>exactInventory([...dst,path],callerFixed,true));
for(const path of ["offline.html","orbit-sw.js","orbit.webmanifest","sutra-orbit.svg","agents/sutra.network.json","agents/investigation.network.json","agents/reviewed-investigation.network.json","agents/peer-investigation.network.json"]){assert.ok(!dst.includes(path),'Retired public artifact: '+path);assert.throws(()=>exactInventory([...dst,path],callerFixed,true));}
assert.throws(()=>exactInventory(dst.filter(p=>p!=='agents/consumer.network.json'),callerFixed,true));
// Bounded, value-redacting defense against accidental embedded credentials.
// This does not read actual secrets or claim to detect arbitrary encodings.
for(const token of ['-----BEGIN PRIVATE KEY-----','sk-'+'a'.repeat(32),'gsk_'+'a'.repeat(40),'AIza'+'a'.repeat(35),'ghp_'+'a'.repeat(36),'AKIA'+'A'.repeat(16),'Bearer '+'A'.repeat(32),'SUTRA_PROVIDER_KEY="'+'A'.repeat(32)+'"','SUTRA_BUILD_SECRET_CANARY_'+'A'.repeat(32)]){
 assert.throws(()=>assertNoSecret(Buffer.from('prefix '+token+' suffix'),'synthetic.txt'),e=>e.message.includes('Refused potential embedded credential')&&!e.message.includes(token));
}
for(const [dir,files] of [[candidate,dst],[guide,peer]])for(const path of files)assertNoSecret(await read(dir,path),path);
assert.match((await read(guide,'index.html')).toString(),/Engineering fixture\./);
const peerConfig=await json(guide,'peer.config.json');
assert.equal(peerConfig.production_status,'public_https_browser_verified');
assert.equal(peerConfig.production_origin,GUIDE_ORIGIN);
assert.equal(peerConfig.caller_production_origin,'https://sutra-agentic-web.pages.dev');
assert.match(peerConfig.production_evidence,/Cloudflare Browser Run/);
assert.equal(peerConfig.ownership,'same_project_owner_not_independent_adoption');
console.log('PASS: closed public file inventory, bounded file/byte count, nine redacted credential-canary controls, and explicit fixture qualification.');
const buildInfo=await json(candidate,'build-info.json');
assert.equal(buildInfo.schema,'sutra-build-info/v1');
assert.equal(buildInfo.releaseTrack,'v3-consumer');
assert.match(buildInfo.sourceCommit,/^[a-f0-9]{40}$/);
assert.equal(buildInfo.capabilities.generalWebResearch,'not-publicly-verified');
assert.equal(buildInfo.capabilities.recall,'not-enabled');
assert.match(buildInfo.qualification,/does not prove/i);
const callerManifest=await json(candidate,'agents/agent-manifest.json'),guideManifest=await json(guide,'agents/agent-manifest.json');
requirePublication(dst,callerManifest,callerNetworks,index,true);
requirePublication(peer,guideManifest,guideNetworks,(await read(guide,'index.html')).toString(),false);
const {coreObservationFiles}=await import('../../tools/sutra-knowledge-publisher/core-observation.mjs');
const observationFiles=await coreObservationFiles();
assert.deepEqual(guideManifest.core,JSON.parse(observationFiles['/agents/agent-manifest.json']).core);
for(const name of ['/sutra-core-contract.json','/knowledge/grouped-breakdown.capsule.json'])assert.equal((await read(guide,name.slice(1))).toString(),observationFiles[name]);
// The Core contract has its own 256 KiB admission envelope; preserve strict
// duplicate-member rejection and keep the smaller defaults for other artifacts.
const coreContractJson=async dir=>{const bytes=await read(dir,'sutra-core-contract.json');assert.ok(bytes.length<=262144,'Core contract size');return parseUniqueJson(bytes.toString('utf8'),{maxChars:262144,maxDepth:32});};
assert.deepEqual(await coreContractJson(guide),await coreContractJson(candidate));

const callerLinks=await json(candidate,'agents/links.json');
assert.deepEqual(callerLinks,{version:1,networks:{}});
for(const [name,frontMan,hocon] of callerNetworks){
 const graph=await json(candidate,'agents/'+hocon.slice(2));
 const base=name==='consumer'||name==='consumer_decision';
 const decision=name==='consumer_decision',opportunities=name==='sutra_opportunities';
 assert.deepEqual(graph.tools.map(a=>a.name),base?['planner','analyst','critic']:[frontMan]);
 assert.deepEqual(graph.tools[0].tools,base?(decision?['analyst','critic',{url:'/local/sutra-site'}]:['analyst','critic']):(opportunities?opportunityTools:[]));
 if(decision||opportunities)assert.throws(()=>compileNetwork(graph,{name,frontMan}));
 assert.equal(compileNetwork(graph,{name,frontMan,allowSiteTools:decision,allowPeers:opportunities}).frontMan,frontMan);
}
const guideGraph=await json(guide,'agents/checklist.network.json');
assert.ok(guideGraph.tools.length>=2);
assert.equal(compileNetwork(guideGraph,{name:'checklist',frontMan:'checklist'}).frontMan,'checklist');
assert.match(guideGraph.metadata.description,/synthetic|provenance is pending/i,'Guide fixture must remain labelled');
for(const absent of ['agents/agent-manifest.json','agents/links.json','agents/consumer.network.json','support-lattice.wasm','sutra-proof-verifier.pyz']){
 assert.throws(()=>requirePublication(dst.filter(p=>p!==absent),callerManifest,callerNetworks,index,true),/Missing public artifact/);
}
for(const extra of ['.env.local','assets/private.key','detour/index.html','media/fixture.mp4','assets/index.js.map']){
 assert.throws(()=>requirePublication([...dst,extra],callerManifest,callerNetworks,index,true),/Forbidden publication path/);
}
assert.throws(()=>requirePublication(dst,{...callerManifest,networks:callerManifest.networks.slice(1)},callerNetworks,index,true),/Publication identity drift/);
assert.throws(()=>requirePublication(dst,{...callerManifest,allowed_peers:opportunityOrigins.slice(1)},callerNetworks,index,true));
assert.throws(()=>requirePublication(dst,{...callerManifest,allowed_peers:[...opportunityOrigins,'https://unknown.example']},callerNetworks,index,true));
assert.throws(()=>requirePublication(dst,callerManifest,callerNetworks,index.replace(/<script\b[^>]*\btype=["']module["'][^>]*>/g,''),true),/runtime entry/);
console.log('Verified exact V3 caller/guide publication contracts, five caller networks, closed peer allow-list and negative artifact cases.');
for(const file of ['sutra-proof-verifier.pyz','sutra-proof-verifier.pyz.sha256'])assert.ok(src.includes(file)&&dst.includes(file),file);
const verifier=await read(candidate,'sutra-proof-verifier.pyz');assert.equal((await read(candidate,'sutra-proof-verifier.pyz.sha256')).toString(),'sha256:'+digest(verifier)+'\n');assert.match(index,/The Open Intelligence Web/);assert.match(index,/consumer-workspace/);assert.doesNotMatch(index,/KNOWLEDGE COMPILER/);
assert.deepEqual(dst, [...src.filter(p=>p!=='_routes.json'),'_routes.json'].sort());
for(const file of src.filter(p=>!['_headers','_routes.json'].includes(p)))assert.equal(digest(await read(original,file)),digest(await read(candidate,file)),file);
const routes=JSON.parse(await read(candidate,'_routes.json'));
assert.deepEqual(routes,{version:1,include:['/api/*'],exclude:[]});
const cfg=JSON.parse(await read(resolve(root,'../../services/sutra-api'),'wrangler.private.jsonc'));
const expected=securityHeaders(cfg.vars);
const learnerHeaders=(await read(candidate,'_headers')).toString();
for(const [key,value] of Object.entries(expected))if(key!=='Content-Security-Policy')assert.ok(learnerHeaders.includes('  '+key+': '+value+'\n'),key);
const originalHeaders=(await read(original,'_headers')).toString();
assertV2StaticHeaders(originalHeaders);
assert.equal(learnerHeaders,guideCandidateHeaders(originalHeaders));
assert.equal(rootStaticPolicy(learnerHeaders),V2_STATIC_CSP);
assert.doesNotMatch(expected['Content-Security-Policy'],/wasm-unsafe-eval|unsafe-eval/);
assert.throws(()=>guideCandidateHeaders(originalHeaders.replace(" 'wasm-unsafe-eval'",'')));
assert.ok((await read(original,'_headers')).toString().includes("connect-src 'self' https: http://localhost:* http://127.0.0.1:*;"));
assert.ok(learnerHeaders.includes("connect-src 'self' https: http://localhost:* http://127.0.0.1:*;"));
assert.equal(cfg.vars.SUTRA_ENABLE_INFERENCE,'false');
assert.ok(!cfg.routes&&!cfg.assets&&!cfg.workers_dev&&!cfg.preview_urls);
const guideHeaders=(await read(guide,'_headers')).toString();
assert.match(guideHeaders,/\/agents\/\*\n  Access-Control-Allow-Origin: \*/);
assert.match(guideHeaders,/\/\.well-known\/sutra-knowledge\.json\n  Access-Control-Allow-Origin: \*/);
assert.match(guideHeaders,/\/knowledge\/\*\n  Access-Control-Allow-Origin: \*/);
assert.match(guideHeaders,/\/sutra-core-contract\.json\n  Access-Control-Allow-Origin: \*/);
assert.equal((guideHeaders.match(/Access-Control-Allow-Origin/g)||[]).length,4);
assert.doesNotMatch(guideHeaders,/Access-Control-Allow-Credentials/);
for(const name of ['index.html','agents/agent-manifest.json','agents/checklist.network.json','agents/links.json'])assert.ok(peer.includes(name),name);
for(const files of [dst,peer])for(const f of files){assert.ok(!/(^|\/)(\.env(?:\.|$)|node_modules|\.git|functions|\.wrangler)(\/|$)/.test(f));assert.ok(!/\.(pem|key|p12)$/i.test(f));}
assert.ok(!peer.includes('_routes.json'));
console.log(JSON.stringify({learnerFiles:dst.length,guideFiles:peer.length,unchangedLearnerAssets:src.filter(p=>!['_headers','_routes.json'].includes(p)).length,apiOnly:true,guideCors:'public artifacts only',inference:'disabled',deployment:'not performed'}));
