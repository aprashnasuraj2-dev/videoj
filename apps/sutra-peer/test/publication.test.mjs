import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));const read=p=>JSON.parse(fs.readFileSync(path.join(root,p)));
test('manifest publishes exactly the checklist network and no executable metadata',()=>{
 const m=read('public/agents/agent-manifest.json');assert.equal(m.networks.length,1);assert.deepEqual(m.networks[0],{name:'checklist',front_man:'checklist',hocon:'./checklist.network.json',description:m.networks[0].description});assert.equal(m.coded_tools,undefined);assert.equal(m.actions,undefined);assert.deepEqual(m.knowledge,{profile:'sutra-knowledge-link/v1',index:'/.well-known/sutra-knowledge.json',authority:'NONE'});
});
test('resolved graph is declarative and exposes checklist plus narrow source helper',()=>{
 const g=read('public/agents/checklist.network.json');assert.deepEqual(g.tools.map(x=>x.name),['checklist','source_select']);assert.deepEqual(g.tools[0].tools,['source_select']);assert.deepEqual(g.tools[1].tools,[]);
 const text=JSON.stringify(g);for(const forbidden of ['class_name','toolbox','requests_get','api_key','Authorization'])assert.ok(!text.includes(forbidden));
});
test('links file is explicit and has no undeclared peer binding',()=>assert.deepEqual(read('public/agents/links.json'),{version:1,networks:{checklist:{}}}));
test('peer package has no caller UI dependency or private server dependency',()=>{
 const pkg=read('package.json');assert.deepEqual(pkg.dependencies,undefined);assert.deepEqual(pkg.devDependencies,undefined);
 const source=fs.readFileSync(path.join(root,'src/main.js'),'utf8');assert.ok(!source.includes('../sutra/'));assert.ok(!source.includes('services/sutra-api'));
});
test('build output is a self-contained static publication',()=>{
 for(const p of ['dist/index.html','dist/peer.config.json','dist/src/main.js','dist/src/style.css','dist/agents/agent-manifest.json','dist/agents/checklist.network.json','dist/agents/links.json','dist/.well-known/sutra-knowledge.json','dist/knowledge/route-capacity.knowledge.json','dist/knowledge/route-capacity.investigation.json','dist/knowledge/route-capacity.source.json'])assert.ok(fs.statSync(path.join(root,p)).isFile(),p);
 const built=read('dist/agents/agent-manifest.json');assert.equal(built.networks[0].name,'checklist');
});
test('origin configuration records observed public browser interoperability without claiming independent adoption',()=>{
 const c=read('peer.config.json');assert.equal(c.preview_origin,'http://127.0.0.1:4185');assert.equal(c.production_status,'public_https_browser_verified');assert.equal(c.production_origin,'https://sutra-guide-hul.pages.dev');assert.match(c.production_evidence,/Cloudflare Browser Run/i);assert.equal(c.caller_production_origin,'https://sutra-agentic-web.pages.dev');assert.equal(c.caller_pages_candidate,'https://sutra-agentic-web.pages.dev');assert.equal(c.ownership,'same_project_owner_not_independent_adoption');
});

test('Pages guide candidate has scoped public JSON CORS and no functions',()=>{
 const headers=fs.readFileSync(path.join(root,'dist/_headers'),'utf8');assert.match(headers,/\/agents\/\*\n  Access-Control-Allow-Origin: \*/);
 assert.match(headers,/\/\.well-known\/sutra-knowledge\.json\n  Access-Control-Allow-Origin: \*/);
 assert.match(headers,/\/knowledge\/\*\n  Access-Control-Allow-Origin: \*/);
 assert.match(headers,/\/sutra-core-contract\.json\n  Access-Control-Allow-Origin: \*/);assert.equal((headers.match(/Access-Control-Allow-Origin/g)||[]).length,4);
 assert.doesNotMatch(headers,/Access-Control-Allow-Credentials/);
 const cfg=read('wrangler.jsonc');assert.equal(cfg.name,'sutra-guide');assert.equal(cfg.pages_build_output_dir,'./dist');assert.equal(cfg.services,undefined);assert.equal(cfg.routes,undefined);
 assert.equal(fs.existsSync(path.join(root,'functions')),false);
});

test('peer publishes one bounded knowledge descriptor with exact local pins',async()=>{
 const {checkKnowledgePublication}=await import('../../../tools/sutra-knowledge-publisher/check.mjs');
 const report=await checkKnowledgePublication(path.join(root,'dist'));
 assert.equal(report.counts.links,1);assert.equal(report.counts.pinnedLocalResources,2);assert.equal(report.counts.externalResources,0);
 assert.equal(report.links[0].id,'peer_route_capacity');assert.deepEqual(report.links[0].operations,['fork']);
});

test('built guide composes the canonical input-only publisher without replacing normative artifacts',async()=>{
 const {coreObservationFiles}=await import('../../../tools/sutra-knowledge-publisher/core-observation.mjs');
 const expected=await coreObservationFiles(),source=read('public/agents/agent-manifest.json'),built=read('dist/agents/agent-manifest.json');
 assert.deepEqual(built,{...source,core:JSON.parse(expected['/agents/agent-manifest.json']).core});
 for(const p of ['/sutra-core-contract.json','/knowledge/grouped-breakdown.capsule.json'])assert.equal(fs.readFileSync(path.join(root,'dist',p.slice(1)),'utf8'),expected[p]);
 const html=fs.readFileSync(path.join(root,'dist/index.html'),'utf8');for(const link of ['./sutra-core-contract.json','./knowledge/grouped-breakdown.capsule.json','./LICENSE.txt','./NOTICE.txt'])assert.ok(html.includes('href="'+link+'"'));
});
