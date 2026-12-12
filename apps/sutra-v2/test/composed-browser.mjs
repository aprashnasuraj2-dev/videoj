// Actual built consumer with intercepted provider transport only. No credentials
// or live service. Verify the chosen graph rather than the canonical default.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {preview} from 'vite';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('../',import.meta.url)),origin='http://127.0.0.1:4180';
const server=await preview({root,configFile:root+'vite.config.mjs',preview:{host:'127.0.0.1',port:4180,strictPort:true}});let browser;
try{
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(12000);
 const errors=[],unexpected=[],publicationReads=[],key='SYNTHETIC_COMPOSED_KEY';let calls=0,turn=0,omit=false,expectedCritic=false,held=null,hybrid=false,peerReads=0;
 const peerOrigin='https://club-peer.example',peerName='club_adviser';const baseGraph=JSON.parse(await readFile(new URL('../public/agents/consumer.network.json',import.meta.url),'utf8'));
 const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,content-type,accept','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin===origin){if(u.pathname.startsWith('/agents/'))publicationReads.push(u.pathname);if(u.pathname.startsWith('/api/')){unexpected.push(u.pathname);return route.abort();}return route.continue();}
  if(u.origin===peerOrigin){assert.equal(req.method(),'GET');assert.equal(req.headers().authorization,undefined);assert.equal(req.headers().cookie,undefined);peerReads++;if(u.pathname==='/agents/agent-manifest.json')return route.fulfill({status:200,headers:cors,json:{networks:[{name:peerName,front_man:peerName,hocon:'./peer.network.json'}]}});if(u.pathname==='/agents/peer.network.json')return route.fulfill({status:200,headers:cors,json:{metadata:{description:'Public club adviser'},max_steps:4,tools:[{...baseGraph.tools[1],name:peerName,instructions:'Offer a community venue suggestion.',tools:[]}]}});}
  if(u.href==='https://api.openai.com/v1/chat/completions'){
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors,body:''});
   calls++;assert.equal(req.headers().authorization,'Bearer '+key);const b=req.postDataJSON();assert.equal(b.model,'fixture-model');assert.ok(!JSON.stringify(b).includes(key));const tools=b.tools??[],system=b.messages[0].content;
   if(held){const pending=held;held=null;pending.started();await pending.release;try{await route.fulfill({status:200,headers:cors,json:{model:b.model,choices:[{message:{content:'LATE_CANCELLED_COMPOSED_RESULT'},finish_reason:'stop'}]}});}catch{}finally{pending.finished();}return;}
   let message,finish_reason='stop';
   if(!tools.length){
    if(system.includes('Prefer accessible activities'))message={content:'Specialist: use accessible meeting formats.'};
    else if(hybrid&&system.includes('Offer a community venue suggestion'))message={content:'External adviser: ask the public library about meeting space.'};
    else {assert.ok(expectedCritic);assert.match(system,/Check volunteer workload/);message={content:'Critic: limit volunteer workload.'};}
   }else{
    const localNames=expectedCritic?['specialist','critic']:['specialist'];assert.deepEqual(tools.slice(0,localNames.length).map(t=>t.function.name),localNames);assert.equal(tools.length,localNames.length+(hybrid?1:0));
    if(omit)message={content:'Incomplete composition.'};
    else if(turn<tools.length){const name=tools[turn++].function.name;message={content:null,tool_calls:[{id:'local-'+turn,type:'function',function:{name,arguments:JSON.stringify({request:'Plan the reading club'})}}]};finish_reason='tool_calls';}
    else{assert.match(JSON.stringify(b.messages),/accessible meeting formats/);if(expectedCritic)assert.match(JSON.stringify(b.messages),/limit volunteer workload/);if(hybrid)assert.match(JSON.stringify(b.messages),/public library about meeting space/);message={content:'Synthesized club plan.'};}
   }
   return route.fulfill({status:200,headers:cors,json:{model:b.model,choices:[{message,finish_reason}]}});
  }
  unexpected.push(u.origin+u.pathname);return route.abort();
 });
 const status=async s=>page.waitForFunction(v=>document.getElementById('status').textContent===v,s);
 const submit=async()=>{turn=0;await page.locator('#submit').click();};
 const approve=async()=>{await page.locator('#contact-approval').waitFor({state:'visible'});assert.match(await page.locator('#approval-details').textContent(),/Local unpublished.*Exact graph SHA-256/s);await page.locator('#approval-allow').click();};
 const complete=async()=>status('Completed · selected local team participated; model output is unverified.');
 await page.goto(origin);await page.locator('#studio-panel summary').click();
 await page.locator('#studio-name').fill('reading_team');await page.locator('#studio-scope').fill('Plan a community reading club.');await page.locator('#studio-specialist-brief').fill('Prefer accessible activities');await page.locator('#studio-critic').uncheck();
 await page.locator('#studio-form button[type=submit]').click();await page.waitForFunction(()=>document.getElementById('studio-status').textContent.startsWith('Validated locally.'));
 assert.match(await page.locator('#studio-run-status').textContent(),/Default published/);
 const uploads=[];for(let i=0;i<3;i++){const p=page.waitForEvent('download');await page.locator('[data-studio-file="'+i+'"]').click();const d=await p;try{uploads.push({name:d.suggestedFilename(),mimeType:'application/json',buffer:await readFile(await d.path())});}finally{await d.delete();}}
 await page.locator('#studio-import-files').setInputFiles(uploads);await page.locator('#studio-import-inspect').click();await page.waitForFunction(()=>document.getElementById('studio-import-status').textContent.startsWith('Compatible closed starter'));
 assert.match(await page.locator('#studio-run-status').textContent(),/Default published/);assert.equal(calls,0);
 await page.locator('#studio-use-imported').click();await page.locator('input[name=mode][value=byok]').check();await page.locator('#provider').selectOption('openai');await page.locator('#model').fill('fixture-model');await page.locator('#key').fill(key);await page.locator('#add-account').click();await page.waitForFunction(()=>document.getElementById('account-status').textContent.includes('Account added locally'));
 await page.locator('#question').fill('Plan a community reading club.');await page.locator('#review-task-configuration').click();const review=await page.locator('#task-configuration-result').textContent();assert.match(review,/Local imported network: reading_team/);assert.match(review,/openai \/ fixture-model/);assert.match(review,/planner, specialist/);assert.doesNotMatch(review,/SYNTHETIC_COMPOSED_KEY/);assert.equal(calls,0);
 await page.locator('#workspace-tool').check();await submit();await status('Unable to complete: STUDIO_RUN_COMBINATION');assert.equal(calls,0);await page.locator('#workspace-tool').uncheck();
 await submit();await page.locator('#contact-approval').waitFor({state:'visible'});await page.locator('#approval-deny').click();await status('Unable to complete: ROUTE_APPROVAL_DENIED');assert.equal(calls,0);
 await submit();await page.locator('#contact-approval').waitFor({state:'visible'});await page.keyboard.press('Escape');await status('Unable to complete: ROUTE_APPROVAL_DENIED');assert.equal(calls,0);
 await page.locator('#show-local-contributions').check();await submit();await approve();await complete();assert.equal(calls,3);assert.match(await page.locator('#local-contribution-list').textContent(),/accessible meeting formats/);assert.match(await page.locator('#handoffs').textContent(),/planner → specialist/);assert.equal(await page.locator('#agent-count').textContent(),'2');
 const p=page.waitForEvent('download');await page.locator('#export-execution').click();const d=await p;let rec;try{rec=JSON.parse(await readFile(await d.path(),'utf8'));}finally{await d.delete();}
 assert.equal(rec.profile,'sutra-execution-record/v2');assert.equal(rec.publication,null);assert.equal(rec.localComposition.source,'imported');assert.deepEqual(rec.localComposition.completedRoles,['planner','specialist']);assert.match(rec.boundRootGraphDigest,/^[a-f0-9]{64}$/);const graphBytes=uploads.find(x=>x.name==='reading_team.network.json').buffer;assert.equal(rec.localComposition.digests.definition,createHash('sha256').update(graphBytes).digest('hex'));assert.equal(rec.boundRootGraphDigest,createHash('sha256').update(JSON.stringify(JSON.parse(graphBytes.toString()))).digest('hex'));
 await page.locator('#living-outcome summary').click();await page.locator('#outcome-capture').click();assert.match(await page.locator('#outcome-preview').textContent(),/sutra-execution-record\/v2/);
 await page.locator('#studio-import-files').setInputFiles([]);await submit();await status('Unable to complete: STUDIO_SELECTION_STALE');assert.equal(calls,3);
 await page.locator('#studio-critic').check();await page.locator('#studio-critic-brief').fill('Check volunteer workload');await page.locator('#studio-form button[type=submit]').click();await page.waitForFunction(()=>document.getElementById('studio-status').textContent.startsWith('Validated locally.'));
 await page.locator('#studio-use-generated').click();expectedCritic=true;await submit();await approve();await complete();assert.equal(calls,8);assert.match(await page.locator('#handoffs').textContent(),/planner → critic/);
 let started,release,finished;const began=new Promise(r=>started=r),gate=new Promise(r=>release=r),done=new Promise(r=>finished=r);held={started,release:gate,finished};await submit();await approve();await began;await page.locator('#cancel').click();await status('Cancelled.');release();await done;assert.equal(calls,9);assert.equal(await page.locator('#export-execution').isDisabled(),true);assert.doesNotMatch(await page.locator('#answer').textContent(),/LATE_CANCELLED_COMPOSED_RESULT/);
 omit=true;await submit();await approve();await status('Unable to complete: STUDIO_CONTRIBUTION_REQUIRED');assert.equal(calls,10);assert.equal(await page.locator('#export-execution').isDisabled(),true);assert.doesNotMatch(await page.locator('#answer').textContent(),/Incomplete composition/);assert.equal(await page.locator('#local-contributions').isVisible(),false);
 await page.locator('#studio-scope').fill('Changed scope');await submit();await status('Unable to complete: STUDIO_SELECTION_STALE');assert.equal(calls,10);
 hybrid=true;omit=false;expectedCritic=false;
 await page.locator('#studio-critic').uncheck();await page.locator('#studio-form button[type=submit]').click();await page.waitForFunction(()=>document.getElementById('studio-status').textContent.startsWith('Validated locally.'));await page.locator('#studio-use-generated').click();
 await page.locator('#peer-panel summary').click();await page.locator('#peer-url').fill(peerOrigin+'/agents/'+peerName);await page.locator('#peer-inspect').click();
 const allowContact=async()=>{await page.locator('#contact-approval').waitFor({state:'visible'});await page.locator('#approval-allow').click();};await allowContact();await allowContact();await page.waitForFunction(()=>document.getElementById('peer-status').textContent.includes('Inspected public graph'));await page.locator('#peer-use').check();await page.locator('#show-peer-contributions').check();assert.equal(peerReads,2);assert.equal(calls,10);
 await submit();await approve();await allowContact();await allowContact();await status('Completed · selected local team and external specialist participated; model output is unverified.');assert.equal(calls,15);assert.equal(peerReads,4);assert.match(await page.locator('#peer-contribution-list').textContent(),/public library about meeting space/);assert.match(await page.locator('#local-contribution-list').textContent(),/accessible meeting formats/);
 const hp=page.waitForEvent('download');await page.locator('#export-execution').click();const hd=await hp;try{const v=JSON.parse(await readFile(await hd.path(),'utf8'));assert.equal(v.profile,'sutra-execution-record/v3');assert.equal(v.publication,null);assert.equal(v.completedSpecialists[0].origin,peerOrigin);assert.equal(v.localComposition.completedRoles.length,2);}finally{await hd.delete();}
 await page.locator('#outcome-capture').click();assert.match(await page.locator('#outcome-preview').textContent(),/sutra-execution-record\/v3/);
 assert.deepEqual(publicationReads,[]);assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.doesNotMatch(await page.locator('body').textContent(),/SYNTHETIC_COMPOSED_KEY/);
 console.log(JSON.stringify({fixture:'composed-team-browser',generated:true,imported:true,hybridLeaf:true,peerReads,explicitSelection:true,requiredRoleOmissionRefused:true,cancelledLateResultFenced:true,exactBoundRootDigest:true,staleRefused:true,deniedBeforeInference:true,unsupportedCombinationRefused:true,localIdentity:true,outcomeCaptured:true,scriptedModelCalls:calls,actualProviderRequests:0,unexpectedRequests:0,pageErrors:0}));
}finally{try{await browser?.close();}finally{await new Promise((resolve,reject)=>server.httpServer.close(err=>err?reject(err):resolve()));}}
