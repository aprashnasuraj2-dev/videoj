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
 await page.route(origin+'/api/status',route=>{assert.equal(route.request().method(),'GET');assert.equal(route.request().postData(),null);return route.fulfill({json:{inference:'disabled'}});},{times:1});
 await page.goto(origin);assert.equal(await page.locator('input[name=mode][value=public]').isChecked(),true);assert.deepEqual(localInference,[],'landing must not contact inference');await page.locator('#public-check').click();await page.waitForFunction(()=>document.getElementById('public-availability').textContent.includes('disabled on this deployment'));await page.locator('input[name=mode][value=local]').check();assert.equal(await page.locator('input[name=mode][value=local]').isChecked(),true);await page.locator('#studio-panel summary').click();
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
 await page.locator('#task-brief-panel summary').click();
 await page.locator('#brief-goal').fill('Plan a reading club');await page.locator('#brief-facts').fill('Three volunteers');await page.locator('#brief-constraints').fill('No venue budget');await page.locator('#brief-outcome').fill('A four-week schedule');
 await page.locator('#task-brief-form button[type=submit]').click();assert.match(await page.locator('#brief-preview').textContent(),/No venue budget/);
 const briefDownload=page.waitForEvent('download');await page.locator('#brief-export').click();const bd=await briefDownload;let briefBytes;try{briefBytes=await readFile(await bd.path());}finally{await bd.delete();}
 assert.equal(JSON.parse(briefBytes.toString()).goal,'Plan a reading club');
 await page.locator('#brief-retain').click();assert.match(await page.locator('#outcome-preview').textContent(),/Plan a reading club/);assert.match(await page.locator('#outcome-preview').textContent(),/No model execution/);
 const parentDownload=page.waitForEvent('download');await page.locator('#outcome-download').click();const pd=await parentDownload;let parentBytes;try{parentBytes=await readFile(await pd.path());}finally{await pd.delete();}
 await page.locator('#outcome-notes').fill('Review volunteer availability.');await page.locator('#outcome-revise').click();await page.waitForFunction(()=>document.getElementById('outcome-status').textContent.startsWith('Revision 2'));
 await page.locator('#outcome-parent-file').setInputFiles({name:'parent.json',mimeType:'application/json',buffer:parentBytes});await page.locator('#outcome-compare').click();await page.waitForFunction(()=>document.getElementById('outcome-comparison').textContent.startsWith('Matching adjacent notes revision.'));
 await page.locator('#outcome-edit-brief').click();assert.equal(await page.locator('#brief-goal').inputValue(),'Plan a reading club');assert.equal(await page.locator('#brief-export').isDisabled(),true);assert.match(await page.locator('#outcome-preview').textContent(),/Revision 2/);
 await page.locator('#task-brief-form button[type=submit]').click();
 await page.locator('#brief-use').click();assert.match(await page.locator('#question').inputValue(),/A four-week schedule/);
 assert.equal(await page.locator('input[name=mode][value=local]').isChecked(),true);
 await page.locator('#brief-goal').fill('Changed');assert.equal(await page.locator('#brief-export').isDisabled(),true);
 await page.locator('#brief-clear').click();await page.locator('#brief-import').setInputFiles({name:'brief.json',mimeType:'application/json',buffer:briefBytes});await page.locator('#brief-open').click();
 await page.waitForFunction(()=>document.getElementById('brief-status').textContent.startsWith('Loaded locally.'));assert.equal(await page.locator('#brief-goal').inputValue(),'Plan a reading club');
 await page.locator('#brief-import').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"profile":"other"}')});await page.locator('#brief-open').click();await page.waitForFunction(()=>document.getElementById('brief-status').textContent.startsWith('File refused.'));assert.equal(await page.locator('#brief-export').isDisabled(),true);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(localInference,[]);
 console.log(JSON.stringify({fixture:'portable-studio-browser',downloadedFiles:3,exactByteDigests:true,separateLoaderAccepted:true,localImportExactDigests:true,missingFileRefused:true,editedExportInvalidated:true,actualProviderRequests:0,unexpectedRequests:0,pageErrors:0}));
}finally{try{await browser?.close();}finally{await new Promise((ok,reject)=>server.httpServer.close(e=>e?reject(e):ok()));}}
