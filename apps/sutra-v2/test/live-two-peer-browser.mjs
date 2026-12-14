// Exact built UI + current independent publisher manifests/graphs. Provider calls are
// intercepted with a deterministic fixture: this proves live publication interoperability,
// digest pinning, consent and two-peer completion, not third-party factual truth or live LLM quality.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {preview} from 'vite';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
const root=fileURLToPath(new URL('../',import.meta.url)),origin='http://127.0.0.1:4187';
const server=await preview({root,configFile:root+'vite.config.mjs',preview:{host:'127.0.0.1',port:4187,strictPort:true}});
const peers=[
 {label:'BacaJelas',origin:'https://bacajelas-agentic.web.app',manifest:'/agent-manifest.json',graph:'/bacajelas.network.json'},
 {label:'VoiceLoom',origin:'https://linhnguyen-gt.github.io',manifest:'/voiceloom/agent-manifest.json',graph:'/voiceloom/voiceloom.network.json'}
];
let browser;
try{
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1080,height:900},serviceWorkers:'block'});page.setDefaultTimeout(20000);
 const liveGets=[],errors=[],unexpected=[];let modelCalls=0,approvals=0;
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{const u=new URL(r.url()),p=peers.find(x=>x.origin===u.origin);if(p&&r.request().method()==='GET')liveGets.push({url:r.url(),status:r.status(),cors:r.headers()['access-control-allow-origin']??null});});
 await page.route('https://api.openai.com/v1/chat/completions',async route=>{
  const req=route.request(),body=req.postDataJSON();modelCalls++;assert.equal(req.headers().authorization,'Bearer LIVE_TWO_PEER_FIXTURE_KEY');assert.equal(body.model,'fixture-live-two-peer');
  const system=String(body.messages?.[0]?.content??''),all=JSON.stringify(body.messages??[]);
  let content;
  if(/BacaJelas|Rani|reading companion/i.test(system))content='BacaJelas contribution: The deadline is December 20, 2026. Keep the CORS and MCP terms unchanged while explaining the notice in clear English.';
  else if(/VoiceLoom|voice-readiness|speech/i.test(system))content='VoiceLoom contribution: For speech, use short sentences. Deadline: December 20, 2026. CORS blocked the agent manifest. Required MCP headers were missing.';
  else{assert.match(all,/HOST-REQUIRED EXTERNAL SPECIALIST CONTRIBUTIONS/);assert.match(all,/BacaJelas contribution/);assert.match(all,/VoiceLoom contribution/);content='Combined answer: The submission deadline is December 20, 2026. The technical issue is that CORS blocked the agent manifest because required MCP headers were missing. Use short sentences when reading this aloud.';}
  await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':origin},body:JSON.stringify({model:body.model,choices:[{message:{role:'assistant',content},finish_reason:'stop'}]})});
 });
 // No third-party POST is allowed; the independent sites are publication sources only.
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin===origin)return route.continue();
  if(u.href==='https://api.openai.com/v1/chat/completions'){
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST,OPTIONS','Access-Control-Allow-Headers':'authorization,content-type'}});
   return route.fallback();
  }
  const p=peers.find(x=>x.origin===u.origin);
  if(p&&['GET','HEAD'].includes(req.method()))return route.continue();
  unexpected.push({url:u.href,method:req.method()});return route.abort();
 });
 const approve=async()=>{await page.locator('#contact-approval').waitFor({state:'visible'});approvals++;await page.locator('#approval-allow').click();};
 await page.goto(origin);
 const start=page.locator('[data-start-action=openweb]');await start.waitFor({state:'visible'});await start.click();
 // Each independent publication requires separate manifest + graph approval.
 for(let i=0;i<4;i++)await approve();
 await page.waitForFunction(()=>document.getElementById('peer-team-preview')?.children.length===2);
 assert.match(await page.locator('#peer-team-preview').textContent(),/rani @ https:\/\/bacajelas-agentic\.web\.app/);
 assert.match(await page.locator('#peer-team-preview').textContent(),/voiceloom_conductor @ https:\/\/linhnguyen-gt\.github\.io/);
 assert.equal(await page.locator('#show-peer-contributions').isChecked(),true);
 assert.equal(modelCalls,0,'inspection must not invoke inference');
 // Use a deterministic caller-owned route only so the test isolates live peer interoperability.
 await page.locator('input[name=mode][value=byok]').check();
 await page.locator('#provider').selectOption('openai');await page.locator('#model').fill('fixture-live-two-peer');await page.locator('#key').fill('LIVE_TWO_PEER_FIXTURE_KEY');await page.locator('#add-account').click();
 await page.waitForFunction(()=>document.getElementById('account-status')?.textContent.includes('Account added locally'));
 await page.locator('#submit').click();
 // Revalidation before execution again requires two approvals per independent site.
 for(let i=0;i<4;i++)await approve();
 await page.waitForFunction(()=>document.getElementById('status')?.textContent.startsWith('Completed · external agent participated'));
 assert.equal(modelCalls,3,'two peer executions plus one host synthesis expected');
 assert.equal(await page.locator('#peer-contribution-list article').count(),2);
 const grounded=await page.locator('#grounded-result').textContent();
 assert.match(grounded,/rani @ https:\/\/bacajelas-agentic\.web\.app \/ bacajelas/);
 assert.match(grounded,/voiceloom_conductor @ https:\/\/linhnguyen-gt\.github\.io \/ voiceloom/);
 assert.match(await page.locator('#answer').textContent(),/December 20, 2026/);
 const receiptWait=page.waitForEvent('download');await page.locator('#export-execution').click();const dl=await receiptWait;const receipt=JSON.parse(await readFile(await dl.path(),'utf8'));
 assert.equal(receipt.completedSpecialists.length,2);assert.deepEqual(receipt.completedSpecialists.map(x=>x.origin),peers.map(x=>x.origin));
 for(const row of receipt.completedSpecialists){assert.match(row.digests.manifest,/^[a-f0-9]{64}$/);assert.match(row.digests.definition,/^[a-f0-9]{64}$/);}
 for(const p of peers){assert.ok(liveGets.some(x=>x.url===p.origin+p.manifest&&x.status===200),p.label+' live manifest missing');assert.ok(liveGets.some(x=>x.url===p.origin+p.graph&&x.status===200),p.label+' live graph missing');}
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.doesNotMatch(await page.locator('body').textContent(),/LIVE_TWO_PEER_FIXTURE_KEY/);
 console.log(JSON.stringify({schema:'sutra-live-independent-two-peer/v1',publishers:peers.map(p=>p.origin),liveGetCount:liveGets.length,completedSpecialists:receipt.completedSpecialists.map(x=>({origin:x.origin,name:x.name,front:x.front,manifest:x.digests.manifest,definition:x.digests.definition})),modelTransport:'intercepted-fixture',qualification:'Live independent manifests/graphs, consent, digest pinning and two-peer completion on exact candidate; no claim of live provider quality or peer factual truth.'}));
}finally{try{await browser?.close();}finally{await new Promise((resolve,reject)=>server.httpServer.close(err=>err?reject(err):resolve()));}}
