// Proves generic third-party interoperability on the exact built UI.
// Brief Desk is entered as a raw network URL: no curated shortcut or per-site adapter.
// Its live manifest + graph are fetched with consent and digest-pinned. Model transport is
// intercepted to isolate protocol compatibility from provider availability/factual truth.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {preview} from 'vite';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';

const root=fileURLToPath(new URL('../',import.meta.url)),origin='http://127.0.0.1:4188';
const peer={origin:'https://agenticsystemcore.com',url:'https://agenticsystemcore.com/desk/brief_desk',manifest:'https://agenticsystemcore.com/desk/agent-manifest.json',graph:'https://agenticsystemcore.com/desk/brief_desk.network.json'};
const server=await preview({root,configFile:root+'vite.config.mjs',preview:{host:'127.0.0.1',port:4188,strictPort:true}});
let browser;
try{
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:1024,height:900},serviceWorkers:'block'});page.setDefaultTimeout(20000);
 const liveGets=[],unexpected=[],errors=[];let modelCalls=0,approvals=0;
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.url().startsWith(peer.origin)&&r.request().method()==='GET')liveGets.push({url:r.url(),status:r.status(),cors:r.headers()['access-control-allow-origin']??null});});
 await page.route('https://api.openai.com/v1/chat/completions',async route=>{
  const req=route.request(),body=req.postDataJSON();modelCalls++;
  assert.equal(req.headers().authorization,'Bearer GENERIC_THIRD_PARTY_FIXTURE_KEY');assert.equal(body.model,'fixture-generic-third-party');
  const system=String(body.messages?.[0]?.content??''),all=JSON.stringify(body.messages??[]);
  const content=/Brief Desk|desk_assistant|published knowledge node/i.test(system)
    ?'Brief Desk contribution: a published knowledge passage should be checked against its digest before use.'
    :(assert.match(all,/HOST-REQUIRED EXTERNAL SPECIALIST CONTRIBUTIONS/),'Host synthesis: the independently published Brief Desk specialist completed through the generic SUTRA peer path.');
  await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':origin},body:JSON.stringify({model:body.model,choices:[{message:{role:'assistant',content},finish_reason:'stop'}]})});
 });
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin===origin)return route.continue();
  if(u.href==='https://api.openai.com/v1/chat/completions'){
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST,OPTIONS','Access-Control-Allow-Headers':'authorization,content-type'}});
   return route.fallback();
  }
  if(u.origin===peer.origin&&['GET','HEAD'].includes(req.method()))return route.continue();
  unexpected.push({url:u.href,method:req.method()});return route.abort();
 });
 const approve=async()=>{await page.locator('#contact-approval').waitFor({state:'visible'});approvals++;await page.locator('#approval-allow').click();};

 await page.goto(origin);
 await page.locator('#peer-panel summary').click();
 // Critical proof: raw URL entry only. No data-peer-example shortcut is used.
 await page.locator('#peer-url').fill(peer.url);
 await page.locator('#peer-inspect').click();
 await approve();await approve();
 await page.waitForFunction(()=>document.getElementById('peer-status')?.textContent.includes('Inspected public graph'));
 assert.equal(modelCalls,0,'generic inspection must not invoke inference');
 assert.match(await page.locator('#peer-identity').textContent(),/brief_desk @ https:\/\/agenticsystemcore\.com/);
 assert.match(await page.locator('#peer-identity').textContent(),/Manifest SHA-256: [a-f0-9]{64}/);
 assert.match(await page.locator('#peer-identity').textContent(),/Graph SHA-256: [a-f0-9]{64}/);
 await page.locator('#peer-use').check();await page.locator('#show-peer-contributions').check();

 await page.locator('input[name=mode][value=byok]').check();
 await page.locator('#provider').selectOption('openai');await page.locator('#model').fill('fixture-generic-third-party');await page.locator('#key').fill('GENERIC_THIRD_PARTY_FIXTURE_KEY');await page.locator('#add-account').click();
 await page.waitForFunction(()=>document.getElementById('account-status')?.textContent.includes('Account added locally'));
 await page.locator('#question').fill('Use the selected independent specialist to explain why digest verification matters.');
 await page.locator('#submit').click();
 await approve();await approve();
 await page.waitForFunction(()=>document.getElementById('status')?.textContent.startsWith('Completed · external agent participated'));
 assert.equal(modelCalls,2,'one generic peer execution plus one host synthesis expected');
 assert.equal(await page.locator('#peer-contribution-list article').count(),1);
 assert.match(await page.locator('#grounded-result').textContent(),/desk_assistant @ https:\/\/agenticsystemcore\.com \/ brief_desk/);

 const wait=page.waitForEvent('download');await page.locator('#export-execution').click();const dl=await wait;const receipt=JSON.parse(await readFile(await dl.path(),'utf8'));
 assert.equal(receipt.completedSpecialists.length,1);assert.equal(receipt.completedSpecialists[0].origin,peer.origin);
 assert.match(receipt.completedSpecialists[0].digests.manifest,/^[a-f0-9]{64}$/);assert.match(receipt.completedSpecialists[0].digests.definition,/^[a-f0-9]{64}$/);
 assert.ok(liveGets.some(x=>x.url===peer.manifest&&x.status===200),'live third-party manifest was not fetched');
 assert.ok(liveGets.some(x=>x.url===peer.graph&&x.status===200),'live third-party graph was not fetched');
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
 assert.doesNotMatch(await page.locator('body').textContent(),/GENERIC_THIRD_PARTY_FIXTURE_KEY/);
 console.log(JSON.stringify({schema:'sutra-live-generic-third-party/v1',inputMode:'raw-network-url',publisher:peer.origin,network:receipt.completedSpecialists[0].name,front:receipt.completedSpecialists[0].front,manifestDigest:receipt.completedSpecialists[0].digests.manifest,definitionDigest:receipt.completedSpecialists[0].digests.definition,modelTransport:'intercepted-fixture',qualification:'Current live third-party publication loaded and executed through generic SUTRA peer path without curated shortcut or per-site adapter; no claim of factual truth or live provider quality.'}));
}finally{try{await browser?.close();}finally{await new Promise((resolve,reject)=>server.httpServer.close(err=>err?reject(err):resolve()));}}
