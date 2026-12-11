// Exact built artifact, local browser only. No provider credentials or live calls.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {preview} from 'vite';
import {readFile} from 'node:fs/promises';
import {executeCore} from '../../../packages/sutra-knowledge/public-core.js';
import {chromium} from 'playwright';

const root=fileURLToPath(new URL('../',import.meta.url));
const server=await preview({root,configFile:root+'vite.config.mjs',preview:{host:'127.0.0.1',port:4173,strictPort:true}});
const origin='http://127.0.0.1:4173';
let browser;
try{
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844}});
 page.setDefaultTimeout(10000);
 const errors=[],external=[],localRequests=[];
 let local=false;
 page.on('pageerror',err=>errors.push(err.message));
 page.on('request',req=>{if(local)localRequests.push(req.url());});
 await page.route('**/*',route=>{
  if(new URL(route.request().url()).origin!==origin){external.push(route.request().url());return route.abort();}
  return route.continue();
 });
 await page.goto(origin,{waitUntil:'networkidle'});
 const status=async expected=>{await page.waitForFunction(s=>document.getElementById('status').textContent===s,expected);};
 const submit=async question=>{
  await page.locator('#question').fill(question);
  await page.locator('#submit').click();
 };
 await page.locator('input[name=mode][value=local]').check();
 local=true;
 await submit('125 * 8');
 await status('Completed locally.');
 assert.equal(await page.locator('#answer').textContent(),'1000.00');
 assert.equal(await page.locator('#model-count').textContent(),'0');
 await submit('5 / 0');
 await status('Local calculation could not complete.');
 assert.equal(await page.locator('#answer').textContent(),'Division by zero is undefined.');
 assert.equal(await page.locator('#nodes .node').getAttribute('data-state'),'error');
 await submit('Tell me a story');
 await status('Unsupported local request.');
 assert.match(await page.locator('#answer').textContent(),/supports bounded arithmetic/);
 await submit('Compare two internet plans');
 await status('Local comparison ready.');
 await page.locator('#plans button').click();
 await status('Comparison completed locally.');
 assert.match(await page.locator('#comparison').textContent(),/A total: 26000\.00\nB total: 24000\.00\nPlan B saves 2000\.00/);
 const originalDownload=page.waitForEvent('download');
 await page.locator('#export-decision').click();
 const original=JSON.parse(await readFile(await (await originalDownload).path(),'utf8'));
 await page.locator('#plans [name=months]').fill('36');
 await page.locator('#plans button').click();
 await status('Comparison completed locally.');
 assert.match(await page.locator('#comparison').textContent(),/A total: 38000\.00\nB total: 38400\.00\nPlan A saves 400\.00/);
 assert.match(await page.locator('#comparison-revision').textContent(),/Previous: A 26000\.00, B 24000\.00/);
 const revisedDownload=page.waitForEvent('download');
 await page.locator('#export-decision').click();
 const revised=JSON.parse(await readFile(await (await revisedDownload).path(),'utf8'));
 assert.notEqual(original.graphDigest,revised.graphDigest);
 for(const record of [original,revised]){
  const replay=await executeCore(JSON.stringify({profile:'sutra-core/v1',operation:'replay_graph',input:{graphText:record.graphText,reportText:record.reportText}}));
  assert.equal(replay.status,'completed');assert.equal(replay.result,true);
 }
 await page.locator('#plans [name=a]').fill('');
 await page.locator('#plans [name=a]').fill('invalid');
 await page.locator('#plans button').click();
 await status('Check the comparison inputs.');
 assert.equal(await page.locator('#export-decision').isDisabled(),true);
 local=false;
 assert.deepEqual(localRequests,[],'Local mode must not issue any requests after initial page load');
 await page.locator('input[name=mode][value=byok]').check();
 assert.equal(await page.locator('#compare').isVisible(),false);
 await submit('A simple question');
 await status('Unable to complete: KEY_REQUIRED');
 await page.locator('input[name=mode][value=public]').check();
 await submit('A simple question');
 await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('Unable to complete:'));
 assert.match(await page.locator('#answer').textContent(),/No simulated answer was generated/);
 assert.equal(await page.locator('#submit').isEnabled(),true);
 assert.deepEqual(external,[],'No external contact is authorized in this fixture');
 assert.deepEqual(errors,[],'No unhandled browser errors');
 console.log(JSON.stringify({fixture:'built-consumer-static-no-credentials',localArithmetic:true,localInvalid:true,localUnsupported:true,comparisonReversal:true,independentCoreReplay:true,localRequests:localRequests.length,byokMissingKey:true,publicUnavailable:true,externalRequests:external.length,pageErrors:errors.length}));
}finally{
 try{await browser?.close();}finally{await new Promise((resolve,reject)=>server.httpServer.close(err=>err?reject(err):resolve()));}
}
