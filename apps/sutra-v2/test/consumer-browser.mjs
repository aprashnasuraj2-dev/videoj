// Exact built artifact, local browser only. No provider credentials or live calls.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {preview} from 'vite';
import {readFile} from 'node:fs/promises';
import {executeCore} from '../../../packages/sutra-knowledge/public-core.js';
import {chromium} from 'playwright';
import {coreObservationFiles} from '../../../tools/sutra-knowledge-publisher/core-observation.mjs';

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
 await page.route(origin+'/api/status',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({inference:'disabled'})}));
 await page.goto(origin,{waitUntil:'networkidle'});
 assert.equal(await page.locator('input[name=mode][value=local]').isChecked(),true);assert.equal(await page.locator('#public-route-panel').isVisible(),false);assert.match(await page.locator('#mode-note').textContent(),/No model inference/);
 await page.locator('#question').fill('Preserve this question');await page.locator('input[name=mode][value=public]').check();await page.waitForFunction(()=>document.getElementById('public-availability').textContent.includes('disabled on this deployment'));assert.equal(await page.locator('#question').inputValue(),'Preserve this question');
 await page.locator('[data-start-action=deadlines]').click();assert.match(await page.locator('#question').inputValue(),/next 28 days/);assert.equal(await page.locator('#peer-url').inputValue(),'https://deadline-desk-agent.pages.dev/deadline_desk');assert.equal(await page.locator('#peer-use').isDisabled(),true);assert.equal(await page.locator('#peer-panel').getAttribute('open'),'');
 await page.locator('input[name=mode][value=local]').check();assert.equal(await page.locator('#public-route-panel').isVisible(),false);
 const replayPath=fileURLToPath(new URL('../../../tools/sutra-open-kit/examples/deadline-fixture-pack.json',import.meta.url));await page.locator('#comparison-replay>summary').click();assert.equal(await page.locator('#comparison-replay').getAttribute('open'),'');await page.locator('#comparison-replay-file').setInputFiles(replayPath);await page.locator('#comparison-replay-answer').fill('sample-2026 closes Dec 20 2026 — https://example.com/opportunity');await page.locator('#comparison-replay-run').click();await page.waitForFunction(()=>document.getElementById('comparison-replay-result').textContent.includes('"integrity": "verified"'));assert.match(await page.locator('#comparison-replay-result').textContent(),/"networkCalls": 0/);
 await page.locator('input[name=mode][value=public]').check();await page.unroute(origin+'/api/status');
 await page.locator('#question').fill('Keep this draft');
 await page.locator('[data-start-action=local]').click();
 assert.equal(await page.locator('#question').inputValue(),'Keep this draft');
 assert.equal(await page.locator('.proof-demos').getAttribute('open'),'');
 assert.equal(await page.locator('input[name=mode][value=local]').isChecked(),true);
 await page.waitForFunction(()=>document.getElementById('demo-status').textContent.startsWith('Completed · real runtime'));
 assert.match(await page.locator('#demo-verdict').textContent(),/24 months · Plan B saves 2000\.00/);
 assert.match(await page.locator('#demo-handoffs').textContent(),/planner → analyst/);
 assert.match(await page.locator('#demo-proof').textContent(),/4 scripted adapter calls · 0 provider calls/);
 await page.locator('#demo-revise').click();
 await page.waitForFunction(()=>document.getElementById('demo-status').textContent.startsWith('Completed · real runtime'));
 assert.match(await page.locator('#demo-verdict').textContent(),/36 months · Plan A saves 400\.00/);
 assert.match(await page.locator('#demo-change').textContent(),/Plan B → Plan A/);
 const demoDownload=page.waitForEvent('download');await page.locator('#demo-export').click();
 const demoRecord=JSON.parse(await readFile(await (await demoDownload).path(),'utf8'));
 assert.equal(demoRecord.inputs.months,'36');assert.equal(demoRecord.profile,'sutra-consumer-decision/v1');
 await page.locator('#demo-edit').click();
 await page.waitForFunction(()=>document.getElementById('comparison').textContent.includes('Plan B saves 2000.00'));
 await page.locator('#plans [name=months]').fill('36');
 assert.equal(await page.locator('#export-decision').isDisabled(),true);
 assert.equal(await page.locator('#comparison').textContent(),'');
 await page.locator('#plans [name=months]').fill('24');
 console.log('GUIDED_DEMO: real runtime, exact local decision reversal, portable receipt, no inference.');
 // Controlled cross-origin publication bytes, no actual external request.
 const guide='https://sutra-guide-hul.pages.dev',core=await coreObservationFiles(),contacts=[];
 const guideManifest=JSON.parse(await readFile(new URL('../../sutra-peer/public/agents/agent-manifest.json',import.meta.url),'utf8'));
 const publication={...core,'/agents/agent-manifest.json':JSON.stringify({...guideManifest,core:JSON.parse(core['/agents/agent-manifest.json']).core}),'/agents/checklist.network.json':await readFile(new URL('../../sutra-peer/public/agents/checklist.network.json',import.meta.url),'utf8')};
 await page.route(guide+'/**',async route=>{const req=route.request(),path=new URL(req.url()).pathname;assert.equal(req.method(),'GET');assert.equal(req.headers().authorization,undefined);assert.equal(req.headers().cookie,undefined);contacts.push(path);assert.ok(Object.hasOwn(publication,path));await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:publication[path]});});
 assert.deepEqual(contacts,[],'No public data contact before visitor approval');
 await page.locator('[data-start-action=discovery]').click();
 assert.equal(await page.evaluate(()=>document.activeElement.id),'discovery-title');
 assert.deepEqual(contacts,[],'Opening the demo must not contact a peer');
 await page.locator('#discovery-run').click();
 await page.waitForFunction(()=>document.getElementById('discovery-status').textContent.startsWith('Completed · public data'));
 assert.deepEqual(contacts,['/agents/agent-manifest.json','/sutra-core-contract.json','/knowledge/grouped-breakdown.capsule.json','/agents/agent-manifest.json','/agents/checklist.network.json','/agents/agent-manifest.json','/agents/checklist.network.json']);
 assert.equal(await page.locator('#discovery-aggregate').textContent(),'+10.83 pp');
 assert.equal(await page.locator('#discovery-adjusted').textContent(),'-4.50 pp');
 assert.match(await page.locator('#discovery-verdict').textContent(),/conclusion reverses/);
 const discoveryDownload=page.waitForEvent('download');await page.locator('#discovery-export').click();
 const discoveryRecord=JSON.parse(await readFile(await (await discoveryDownload).path(),'utf8'));
 assert.equal(discoveryRecord.providerCalls,0);assert.equal(discoveryRecord.source.origin,guide);assert.equal(discoveryRecord.review.agentCalls,3);assert.equal(discoveryRecord.review.scriptedCalls,6);assert.equal(discoveryRecord.review.workspaceRead,true);assert.equal(discoveryRecord.review.peer.origin,guide);assert.match(await page.locator('#discovery-handoffs').textContent(),/planner.*checklist/);assert.match(await page.locator('#discovery-review').textContent(),/synthetic example/);
 const discoveryReplay=await executeCore(JSON.stringify({profile:'sutra-core/v1',operation:'replay_graph',input:{graphText:discoveryRecord.graphText,reportText:discoveryRecord.reportText}}));
 assert.equal(discoveryReplay.status,'completed');assert.equal(discoveryReplay.result,true);
 await page.unroute(guide+'/**');
 console.log('DISCOVERY_DEMO: seven intercepted public reads, exact replay, actual site tool and external agent handoffs through scripted policy, zero provider requests.');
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
 await page.locator('input[name=mode][value=byok]').check();await status('Ready to explore.');assert.equal(await page.locator('#answer').textContent(),'');assert.equal(await page.locator('#events li').count(),0);
 await page.locator('input[name=mode][value=local]').check();await submit('5 / 0');
 await status('Local calculation could not complete.');
 assert.equal(await page.locator('#answer').textContent(),'Division by zero is undefined.');
 assert.equal(await page.locator('#nodes .node').getAttribute('data-state'),'error');
 await submit('Tell me a story');
 await status('Unsupported local request.');
 assert.match(await page.locator('#answer').textContent(),/supports public agent directory and graph inspection.*bounded arithmetic/);
 await submit('Plan a community reading club');await status('Unsupported local request.');assert.equal(await page.locator('#compare').isVisible(),false);await page.locator('#brief-from-question').click();assert.equal(await page.locator('#brief-goal').inputValue(),'Plan a community reading club');await page.locator('#brief-outcome').fill('A four-week schedule');await page.locator('#task-brief-form button[type=submit]').click();await page.locator('#brief-use').click();await page.locator('#submit').click();await status('Task brief prepared locally.');assert.match(await page.locator('#outcome-preview').textContent(),/No model execution/);assert.equal(await page.locator('#model-count').textContent(),'0');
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
 assert.equal(await page.locator('[data-review-mode=public]').isDisabled(),true);
 await page.locator('#plans [name=a]').fill('1000');
 await page.locator('#plans button').click();
 await status('Comparison completed locally.');
 await page.locator('[data-review-mode=public]').click();
 assert.equal(await page.locator('#review-context').isVisible(),true);
 assert.match(await page.locator('#review-summary').textContent(),/Months 36/);
 assert.equal(await page.locator('input[name=mode][value=public]').isChecked(),true);
 local=false;
 assert.deepEqual(localRequests,[],'Local mode and preparing a review must not issue requests after initial page load');
 // Only this isolated browser fixture supplies a scripted same-origin SSE endpoint.
 // No live provider, external contact, keys or public availability are claimed.
 const contract='a'.repeat(64);
 let modelCalls=0,plannerCalls=0,skipTool=false,admission=true,directGrounded=false;
 await page.route(origin+'/api/status',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({inference:'configured',routerBase:'/api/v1',publisherFunded:true,byok:false,backend:'hosted',provider:'groq',model:'fixture-agent',inferenceContractId:contract,...(admission?{publicFree:{profile:'sutra-public-free/v1',provider:'groq',model:'fixture-agent',checkedAt:Date.now(),expiresAt:Date.now()+60000,capabilities:['chat','tools','sse','usage'],qualification:'operator-attested',evidenceDigest:'b'.repeat(64)}}:{})})}));
 const sse=(delta,finish)=>'data: '+JSON.stringify({choices:[{index:0,delta,finish_reason:finish}]})+'\n\ndata: [DONE]\n\n';
 const tool=(id,name,args)=>sse({tool_calls:[{index:0,id,type:'function',function:{name,arguments:JSON.stringify(args)}}]},'tool_calls');
 await page.route(origin+'/api/v1/chat/completions',async route=>{
  const req=route.request(),body=req.postDataJSON();
  assert.equal(req.headers()['x-sutra-inference-contract'],contract);assert.equal(req.headers()['x-sutra-public-free'],'v1');
  assert.equal(body.model,'fixture-agent');assert.equal(body.stream,true);
  assert.equal(req.headers().authorization,undefined);
  modelCalls++;
  const names=body.tools.map(t=>t.function.name);
  let reply;
  if(skipTool)reply=sse({content:'Unverified fixture response'},'stop');
  else if(!names.length){
   assert.ok(body.messages.some(m=>String(m.content).includes('38400.00')));
   reply=sse({content:'Fixture specialist: check the renewal cost.'},'stop');
  }else if(plannerCalls++===0){
   assert.ok(names.includes('website_read_workspace'));
   reply=tool('read-1','website_read_workspace',{});
  }else{
   const message=body.messages.find(m=>m.role==='tool'&&String(m.content).includes('sutra-grounded-decision/v1'));
   assert.ok(message,'The browser runtime must forward the actual local tool result');
   const r=JSON.parse(message.content);
   assert.equal(r.planA,'38000.00');assert.equal(r.planB,'38400.00');assert.equal(r.graphDigest,revised.graphDigest,'Local and agent calculation must be bound to the same exact graph');
   if(directGrounded)reply=sse({content:'Direct grounded review: Plan '+r.winner+' saves '+r.savings+'.'},'stop');
   else if(plannerCalls===2)reply=tool('delegate-1','analyst',{request:JSON.stringify(r)});
   else{assert.ok(body.messages.some(m=>m.role==='tool'&&String(m.content).includes('Fixture specialist')));reply=sse({content:'Fixture review: Plan '+r.winner+' saves '+r.savings+'.'},'stop');}
  }
  await route.fulfill({status:200,contentType:'text/event-stream',body:reply});
 });
 directGrounded=true;
 await submit('Review my approved plan comparison.');
 await status('Completed · agent review with exact local result; model interpretation is not independently verified.');
 assert.equal(modelCalls,2,'A grounded decision may complete directly after the mandatory local read');
 assert.equal(await page.locator('#agent-count').textContent(),'1');
 assert.match(await page.locator('#answer').textContent(),/Direct grounded review: Plan A saves 400\.00/);
 assert.match(await page.locator('#grounded-result').textContent(),/A 38000\.00 · B 38400\.00 · Plan A saves 400\.00/);
 directGrounded=false;modelCalls=0;plannerCalls=0;
 await submit('Review my approved plan comparison.');
 await status('Completed · agent review with exact local result; model interpretation is not independently verified.');
 assert.equal(modelCalls,4);
 assert.match(await page.locator('#grounded-result').textContent(),/A 38000\.00 · B 38400\.00 · Plan A saves 400\.00/);
 assert.match(await page.locator('#answer').textContent(),/Fixture review: Plan A saves 400\.00/);
 assert.equal(await page.locator('#agent-count').textContent(),'2');
 assert.ok(await page.locator('#events').locator('li').count()>0);
 skipTool=true;
 await submit('Review my approved plan comparison.');
 await status('Unable to complete: DECISION_TOOL_REQUIRED');
 assert.equal(await page.locator('#grounded-result').isVisible(),false);
 admission=false;
 const callsBeforeRefusal=modelCalls;
 await submit('Review my approved plan comparison.');
 await status('Unable to complete: PUBLIC_ROUTE_UNAVAILABLE');
 assert.equal(modelCalls,callsBeforeRefusal,'Configured legacy route without free admission must not receive a completion request');
 // Mode change during an actual pending fixture transport cancels it and
 // clears old answer/provenance/trace, even if a late response arrives.
 admission=true;
 let release;const pending=new Promise(r=>{release=r;});const started=page.waitForRequest(req=>req.url()===origin+'/api/v1/chat/completions'&&req.method()==='POST');
 await page.route(origin+'/api/v1/chat/completions',async route=>{await pending;try{await route.fulfill({status:200,contentType:'text/event-stream',body:sse({content:'LATE_OLD_MODE_RESULT'},'stop')});}catch{}},{times:1});
 await submit('Review my approved plan comparison.');await started;
 await page.locator('input[name=mode][value=byok]').check();release();await status('Ready to explore.');
 assert.equal(await page.locator('#answer').textContent(),'');assert.equal(await page.locator('#model-count').textContent(),'0');assert.equal(await page.locator('#events li').count(),0);assert.equal(await page.locator('#execution-record').isVisible(),false);
 await page.unroute(origin+'/api/status');
 await page.unroute(origin+'/api/v1/chat/completions');
 assert.equal(await page.locator('#review-context').isVisible(),false);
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
 console.log(JSON.stringify({fixture:'built-consumer-static-no-credentials',localArithmetic:true,localInvalid:true,localUnsupported:true,comparisonReversal:true,independentCoreReplay:true,scriptedGroundedBrowser:true,scriptedModelCalls:modelCalls,toolOmissionRefused:true,matchingLocalGraph:true,missingFreeAdmissionRefused:true,modeSwitchFencesLateResult:true,localRequests:localRequests.length,byokMissingKey:true,publicUnavailable:true,externalRequests:external.length,pageErrors:errors.length}));
}finally{
 try{await browser?.close();}finally{await new Promise((resolve,reject)=>server.httpServer.close(err=>err?reject(err):resolve()));}
}
