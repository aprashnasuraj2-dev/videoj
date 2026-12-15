// Release gate: five independently operated Open Agentic Web publications must
// load and complete through the same raw-URL SUTRA peer path. No curated buttons,
// per-site adapters or live provider calls are used. External manifests/graphs are live.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {preview} from 'vite';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';

const root=fileURLToPath(new URL('../',import.meta.url)),origin='http://127.0.0.1:4189';
const publishers=[
 {label:'Plainly',origin:'https://sainath998.github.io',url:'https://sainath998.github.io/plainly-agent/plainly_document_helper',manifest:'https://sainath998.github.io/plainly-agent/agent-manifest.json',graph:'https://sainath998.github.io/plainly-agent/plainly_document_helper.network.json'},
 {label:'BacaJelas',origin:'https://bacajelas-agentic.web.app',url:'https://bacajelas-agentic.web.app/bacajelas',manifest:'https://bacajelas-agentic.web.app/agent-manifest.json',graph:'https://bacajelas-agentic.web.app/bacajelas.network.json'},
 {label:'VoiceLoom',origin:'https://linhnguyen-gt.github.io',url:'https://linhnguyen-gt.github.io/voiceloom/voiceloom',manifest:'https://linhnguyen-gt.github.io/voiceloom/agent-manifest.json',graph:'https://linhnguyen-gt.github.io/voiceloom/voiceloom.network.json'},
 {label:'Brief Desk',origin:'https://agenticsystemcore.com',url:'https://agenticsystemcore.com/desk/brief_desk',manifest:'https://agenticsystemcore.com/desk/agent-manifest.json',graph:'https://agenticsystemcore.com/desk/brief_desk.network.json'},
 {label:'Deadline Desk',origin:'https://deadline-desk-agent.pages.dev',url:'https://deadline-desk-agent.pages.dev/deadline_desk',manifest:'https://deadline-desk-agent.pages.dev/agent-manifest.json',graph:'https://deadline-desk-agent.pages.dev/deadline_desk.network.json'}
];
const server=await preview({root,configFile:root+'vite.config.mjs',preview:{host:'127.0.0.1',port:4189,strictPort:true}});
let browser;
try{
 browser=await chromium.launch({headless:true});const rows=[];
 for(const pub of publishers){
  const page=await browser.newPage({viewport:{width:940,height:860},serviceWorkers:'block'});page.setDefaultTimeout(20000);
  const gets=[],unexpected=[],errors=[];let calls=0,approvals=0;
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.url().startsWith(pub.origin)&&r.request().method()==='GET')gets.push({url:r.url(),status:r.status()});});
  await page.route('https://api.openai.com/v1/chat/completions',async route=>{
   const req=route.request(),body=req.postDataJSON();calls++;assert.equal(req.headers().authorization,'Bearer FIVE_PUBLISHER_FIXTURE_KEY');assert.equal(body.model,'fixture-five-publisher');
   const all=JSON.stringify(body.messages??[]),hostTurn=all.includes('HOST-REQUIRED EXTERNAL SPECIALIST CONTRIBUTIONS');
   const content=hostTurn?'Host synthesis received the independent specialist contribution.':pub.label+' independent contribution completed.';
   if(hostTurn)assert.match(all,/independent contribution completed/i);
   await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':origin},body:JSON.stringify({model:body.model,choices:[{message:{role:'assistant',content},finish_reason:'stop'}]})});
  });
  await page.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.origin===origin)return route.continue();
   if(u.href==='https://api.openai.com/v1/chat/completions'){
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST,OPTIONS','Access-Control-Allow-Headers':'authorization,content-type'}});
    return route.fallback();
   }
   if(u.origin===pub.origin&&['GET','HEAD'].includes(req.method()))return route.continue();
   unexpected.push({url:u.href,method:req.method()});return route.abort();
  });
  const approve=async()=>{await page.locator('#contact-approval').waitFor({state:'visible'});approvals++;await page.locator('#approval-allow').click();};
  await page.goto(origin);await page.locator('#peer-panel summary').click();
  await page.locator('#peer-url').fill(pub.url);await page.locator('#peer-inspect').click();await approve();await approve();
  await page.waitForFunction(()=>document.getElementById('peer-status')?.textContent.includes('Inspected public graph'));
  assert.equal(calls,0);await page.locator('#peer-use').check();await page.locator('#show-peer-contributions').check();
  await page.locator('input[name=mode][value=byok]').check();await page.locator('#provider').selectOption('openai');await page.locator('#model').fill('fixture-five-publisher');await page.locator('#key').fill('FIVE_PUBLISHER_FIXTURE_KEY');await page.locator('#add-account').click();
  await page.waitForFunction(()=>document.getElementById('account-status')?.textContent.includes('Account added locally'));
  await page.locator('#question').fill('Use the selected independent specialist for a bounded compatibility check.');await page.locator('#submit').click();await approve();await approve();
  await page.waitForFunction(()=>document.getElementById('status')?.textContent.startsWith('Completed · external agent participated'));
  assert.equal(calls,2);assert.equal(await page.locator('#peer-contribution-list article').count(),1);
  const wait=page.waitForEvent('download');await page.locator('#export-execution').click();const dl=await wait,receipt=JSON.parse(await readFile(await dl.path(),'utf8'));
  assert.equal(receipt.completedSpecialists.length,1);assert.equal(receipt.completedSpecialists[0].origin,pub.origin);
  assert.ok(gets.some(x=>x.url===pub.manifest&&x.status===200),pub.label+' manifest missing');
  assert.ok(gets.some(x=>x.url===pub.graph&&x.status===200),pub.label+' graph missing');
  assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
  rows.push({publisher:pub.label,origin:pub.origin,network:receipt.completedSpecialists[0].name,front:receipt.completedSpecialists[0].front,manifestDigest:receipt.completedSpecialists[0].digests.manifest,definitionDigest:receipt.completedSpecialists[0].digests.definition,liveGets:gets.length,approvals,modelCalls:calls,status:'completed'});
  await page.close();
 }
 assert.equal(rows.length,5);assert.equal(new Set(rows.map(x=>x.origin)).size,5);
 console.log('SUTRA_FIVE_PUBLISHER_MATRIX '+JSON.stringify({schema:'sutra-five-publisher-compatibility/v1',inputMode:'raw-network-url',publishers:rows,modelTransport:'intercepted-fixture',qualification:'Five current independent publications loaded and completed through one generic SUTRA peer path. Live external manifests/graphs; no claim of external factual truth or live provider quality.'}));
}finally{try{await browser?.close();}finally{await new Promise((resolve,reject)=>server.httpServer.close(err=>err?reject(err):resolve()));}}
