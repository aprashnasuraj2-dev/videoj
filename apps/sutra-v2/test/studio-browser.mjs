// Built V3 starter export; independent data-loader consumption of actual
// downloaded bytes using a controlled transport. No actual publication or inference.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {preview} from 'vite';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {loadPeerNetwork} from '../../../packages/sutra-runtime/index.js';
import {createConsentInspector} from '../../../packages/sutra-consent/index.js';
const root=fileURLToPath(new URL('../',import.meta.url)),origin='http://127.0.0.1:4179';
const server=await preview({root,configFile:root+'vite.config.mjs',preview:{host:'127.0.0.1',port:4179,strictPort:true}});let browser;
try{
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(12000);
 const errors=[],external=[],localInference=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin!==origin){external.push(u.origin);return route.abort();}if(u.pathname.startsWith('/api/')){localInference.push(u.pathname);return route.abort();}return route.continue();});
 await page.goto(origin);await page.locator('input[name=mode][value=local]').check();await page.locator('#studio-panel summary').click();
 await page.locator('#studio-name').fill('reading_club');await page.locator('#studio-scope').fill('Explain how a reading club can help new members learn.');await page.locator('#studio-focus').selectOption('explanation');
 await page.locator('#studio-specialist-brief').fill('Offer accessible meeting formats.');await page.locator('#studio-critic').uncheck();await page.locator('#studio-form button[type=submit]').click();
 await page.waitForFunction(()=>document.getElementById('studio-status').textContent.startsWith('Validated locally.'));
 assert.equal(await page.locator('#studio-topology [data-role]').count(),2);assert.match(await page.locator('#studio-topology [data-role=specialist]').textContent(),/accessible meeting formats/);
 const files=new Map();for(let i=0;i<3;i++){const promise=page.waitForEvent('download');await page.locator('[data-studio-file="'+i+'"]').click();const d=await promise;try{files.set(d.suggestedFilename(),await readFile(await d.path(),'utf8'));}finally{await d.delete();}}
 assert.deepEqual([...files.keys()],['agent-manifest.json','reading_club.network.json','links.json']);
 const previewText=await page.locator('#studio-preview').textContent();for(const bytes of files.values())assert.ok(previewText.includes(createHash('sha256').update(bytes).digest('hex')));
 const calls=[],inspector=createConsentInspector({decide:()=> 'allow'});
 const peer=await loadPeerNetwork({peerUrl:'https://publisher.example/agents/reading_club',inspector,fetchImpl:async(url,init)=>{calls.push(url);assert.equal(init.credentials,'omit');const bytes=files.get(new URL(url).pathname.split('/').pop());assert.ok(bytes);return new Response(bytes,{headers:{'Content-Type':'application/json'}});}});
 assert.equal(peer.name,'reading_club');assert.deepEqual(peer.definition.tools.map(a=>a.name),['planner','specialist']);assert.equal(calls.length,2);
 const uploads=[...files].map(([name,content])=>({name,mimeType:'application/json',buffer:Buffer.from(content)}));
 await page.locator('#studio-import-files').setInputFiles(uploads);await page.locator('#studio-import-inspect').click();await page.waitForFunction(()=>document.getElementById('studio-import-status').textContent.startsWith('Compatible closed starter'));
 assert.equal(await page.locator('#studio-import-topology [data-role]').count(),2);assert.match(await page.locator('#studio-import-topology [data-role=specialist]').textContent(),/accessible meeting formats/);
 const imported=await page.locator('#studio-import-preview').textContent();assert.match(imported,/Public instructions: Public scope:/);assert.match(imported,/Delegates: specialist/);assert.match(previewText,/Public instructions:/);for(const bytes of files.values())assert.ok(imported.includes(createHash('sha256').update(bytes).digest('hex')));
 await page.locator('#studio-import-files').setInputFiles(uploads.slice(0,2));await page.locator('#studio-import-inspect').click();await page.waitForFunction(()=>document.getElementById('studio-import-status').textContent.startsWith('Files refused'));assert.equal(await page.locator('#studio-import-preview').textContent(),'');
 await page.locator('#studio-name').fill('changed');assert.equal(await page.locator('[data-studio-file="0"]').isDisabled(),true);assert.equal(await page.locator('#studio-preview').textContent(),'');assert.equal(await page.locator('#studio-topology [data-role]').count(),0);assert.equal(await page.locator('#studio-import-topology [data-role]').count(),0);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(localInference,[]);
 console.log(JSON.stringify({fixture:'portable-studio-browser',downloadedFiles:3,exactByteDigests:true,separateLoaderAccepted:true,localImportExactDigests:true,missingFileRefused:true,editedExportInvalidated:true,actualProviderRequests:0,unexpectedRequests:0,pageErrors:0}));
}finally{try{await browser?.close();}finally{await new Promise((ok,reject)=>server.httpServer.close(e=>e?reject(e):ok()));}}
