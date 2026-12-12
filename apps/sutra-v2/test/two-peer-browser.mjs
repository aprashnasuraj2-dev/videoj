// Actual built browser; synthetic providers and two independent fixture
// publication origins. No live external service, provider or credential.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {preview} from 'vite';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
const root=fileURLToPath(new URL('../',import.meta.url)),origin='http://127.0.0.1:4177';
const server=await preview({root,configFile:root+'vite.config.mjs',preview:{host:'127.0.0.1',port:4177,strictPort:true}});
const baseGraph=JSON.parse(await readFile(new URL('../public/agents/consumer.network.json',import.meta.url),'utf8'));
const targets=[{origin:'https://study.example',name:'study'},{origin:'https://review.example',name:'review'}];
let browser;
try{
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(12000);
 const key='SYNTHETIC_TWO_PEER_KEY',errors=[],unexpected=[],metadata=[];let calls=0,approvals=0,phase='both',planner=0,changed=false;
 const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,content-type,accept','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());if(u.origin===origin)return route.continue();
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors,body:''});
  const t=targets.find(t=>t.origin===u.origin);
  if(t){
   metadata.push(u.href);assert.equal(req.method(),'GET');assert.equal(req.headers().authorization,undefined);assert.equal(req.headers().cookie,undefined);assert.equal(req.headers().referer,undefined);
   if(u.pathname==='/agents/agent-manifest.json')return route.fulfill({status:200,headers:cors,json:{networks:[{name:t.name,front_man:t.name,hocon:'./'+t.name+'.network.json'}]}});
   if(u.pathname==='/agents/'+t.name+'.network.json')return route.fulfill({status:200,headers:cors,json:{metadata:{description:'Public '+t.name+' specialist'},max_steps:4,tools:[{...baseGraph.tools[1],name:t.name,instructions:'Contribute '+t.name+(changed&&t.name==='review'?' changed':''),tools:[]}]}}); 
  }
  if(u.href==='https://api.openai.com/v1/chat/completions'){
   calls++;assert.equal(req.headers().authorization,'Bearer '+key);const body=req.postDataJSON();assert.equal(body.model,'fixture-model');assert.ok(!JSON.stringify(body).includes(key));
   const tools=body.tools??[];let message,finish_reason='stop';
   if(!tools.length){const system=body.messages[0].content;message={content:system.includes('Contribute study')?'Study contribution: spaced learning.':'Review contribution: test retention.'};}
   else{
    const peers=tools.filter(t=>!['analyst','critic'].includes(t.function.name));assert.equal(peers.length,2);
    if(phase==='omit')message={content:'An answer without required external contributions.'};
    else if(planner<2){const chosen=peers[planner++];message={content:null,tool_calls:[{id:'peer-'+planner,type:'function',function:{name:chosen.function.name,arguments:JSON.stringify({request:'Review effective study methods'})}}]};finish_reason='tool_calls';}
    else{assert.match(JSON.stringify(body.messages),/Study contribution/);assert.match(JSON.stringify(body.messages),/Review contribution/);message={content:'Combined specialist answer: spaced learning and retention tests.'};}
   }
   return route.fulfill({status:200,headers:cors,json:{model:body.model,choices:[{message,finish_reason}]}});
  }
  unexpected.push(u.origin+u.pathname);return route.abort();
 });
 const approve=async()=>{await page.locator('#contact-approval').waitFor({state:'visible'});approvals++;await page.locator('#approval-allow').click();};
 await page.goto(origin);await page.locator('input[name=mode][value=local]').check();await page.locator('#peer-panel summary').click();
 await page.locator('#peer-url').fill(targets[0].origin+'/agents/study');await page.locator('#peer-inspect').click();await approve();await approve();await page.waitForFunction(()=>document.getElementById('peer-status').textContent.includes('Inspected public graph'));
 await page.locator('#peer-save').click();assert.equal(await page.locator('#peer-saved-use').isChecked(),true);
 await page.locator('#peer-url').fill(targets[1].origin+'/agents/review');await page.locator('#peer-inspect').click();await approve();await approve();await page.waitForFunction(()=>document.getElementById('peer-status').textContent.includes('Inspected public graph'));await page.locator('#peer-use').check();
 assert.equal(metadata.length,4);assert.equal(calls,0);
 assert.match(await page.locator('#peer-saved-identity').textContent(),/Public instructions: Contribute study/);assert.match(await page.locator('#peer-identity').textContent(),/Public instructions: Contribute review/);assert.equal(await page.locator('#peer-team-preview li').count(),2);await page.locator('#peer-use').uncheck();assert.equal(await page.locator('#peer-team-preview li').count(),1);await page.locator('#peer-use').check();assert.equal(await page.locator('#peer-team-preview li').count(),2);
 await page.locator('input[name=mode][value=byok]').check();await page.locator('#provider').selectOption('openai');await page.locator('#model').fill('fixture-model');await page.locator('#key').fill(key);await page.locator('#add-account').click();await page.waitForFunction(()=>document.getElementById('account-status').textContent.includes('Account added locally'));
 await page.locator('#show-peer-contributions').check();await page.locator('#question').fill('How should I study? Use both linked specialists.');await page.locator('#submit').click();for(let i=0;i<4;i++)await approve();await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('Completed · external agent participated'));
 assert.equal(calls,5);assert.equal(metadata.length,8);assert.equal(approvals,8);assert.equal(await page.locator('#agent-count').textContent(),'3');assert.match(await page.locator('#answer').textContent(),/Combined specialist answer/);
 const handoffs=await page.locator('#handoffs').textContent();assert.match(handoffs,/planner → study @ https:\/\/study.example/);assert.match(handoffs,/planner → review @ https:\/\/review.example/);
 const sources=await page.locator('#grounded-result').textContent();assert.match(sources,/study @ https:\/\/study.example/);assert.match(sources,/review @ https:\/\/review.example/);
 assert.equal(await page.locator('#peer-contribution-list article').count(),2);const contributions=await page.locator('#peer-contribution-list').textContent();assert.match(contributions,/Study contribution: spaced learning/);assert.match(contributions,/Review contribution: test retention/);assert.equal((contributions.match(/Graph SHA-256: [a-f0-9]{64}/g)||[]).length,2);
 const download=page.waitForEvent('download');await page.locator('#export-execution').click();const saved=await download;assert.equal(saved.suggestedFilename(),'sutra-execution-record.json');const receipt=JSON.parse(await readFile(await saved.path(),'utf8'));
 assert.equal(receipt.profile,'sutra-execution-record/v1');assert.equal(receipt.counts.logicalModelCalls,5);assert.equal(receipt.completedSpecialists.length,2);assert.deepEqual(receipt.completedSpecialists.map(x=>x.origin),targets.map(x=>x.origin));assert.match(receipt.publication.digests.definition,/^[a-f0-9]{64}$/);assert.match(receipt.boundRootGraphDigest,/^[a-f0-9]{64}$/);assert.notEqual(receipt.boundRootGraphDigest,receipt.publication.digests.definition);
 assert.doesNotMatch(JSON.stringify(receipt),/SYNTHETIC_TWO_PEER_KEY|How should I study|Study contribution|Combined specialist answer/);
 await page.locator('#living-outcome summary').click();await page.locator('#outcome-capture').click();
 assert.doesNotMatch(await page.locator('#outcome-preview').textContent(),/How should I study|Combined specialist answer/);
 await page.locator('#outcome-keep-question').check();await page.locator('#outcome-keep-answer').check();await page.locator('#outcome-capture').click();
 assert.match(await page.locator('#outcome-preview').textContent(),/Combined specialist answer/);
 const op=page.waitForEvent('download');await page.locator('#outcome-download').click();const od=await op;let ob;try{ob=await readFile(await od.path());}finally{await od.delete();}
 const savedOutcome=JSON.parse(ob.toString());assert.equal(savedOutcome.execution.counts.logicalModelCalls,5);assert.equal(savedOutcome.execution.boundRootGraphDigest,receipt.boundRootGraphDigest);assert.equal(savedOutcome.revision,1);assert.doesNotMatch(ob.toString(),/SYNTHETIC_TWO_PEER_KEY/);
 await page.locator('#outcome-notes').fill('Human review: test the schedule.');assert.equal(await page.locator('#outcome-download').isDisabled(),true);await page.locator('#outcome-revise').click();await page.waitForFunction(()=>document.getElementById('outcome-status').textContent.startsWith('Revision 2'));
 const rp=page.waitForEvent('download');await page.locator('#outcome-download').click();const rd=await rp;try{const revised=JSON.parse(await readFile(await rd.path(),'utf8'));assert.equal(revised.revision,2);assert.match(revised.parentDigest,/^[a-f0-9]{64}$/);assert.deepEqual(revised.execution,savedOutcome.execution);}finally{await rd.delete();}
 await page.locator('#outcome-clear').click();await page.locator('#outcome-file').setInputFiles({name:'outcome.json',mimeType:'application/json',buffer:ob});await page.locator('#outcome-open').click();await page.waitForFunction(()=>document.getElementById('outcome-status').textContent.startsWith('Imported locally'));assert.match(await page.locator('#outcome-preview').textContent(),/unverified imported history/);
 assert.equal(calls,5);assert.equal(metadata.length,8);
 phase='omit';await page.locator('#submit').click();await page.waitForFunction(()=>document.getElementById('status').textContent.includes('PEER_INVOCATION_REQUIRED'));assert.equal(calls,6);assert.equal(metadata.length,8);assert.doesNotMatch(await page.locator('#answer').textContent(),/An answer without required/);assert.equal(await page.locator('#peer-contributions').isVisible(),false);assert.equal(await page.locator('#peer-contribution-list article').count(),0);assert.equal(await page.locator('#execution-record').isVisible(),false);assert.equal(await page.locator('#export-execution').isDisabled(),true);
 phase='changed';planner=0;changed=true;await page.locator('#submit').click();for(let i=0;i<4;i++)await approve();await page.waitForFunction(()=>document.getElementById('status').textContent.includes('ARTIFACT_CHANGED'));
 assert.equal(calls,9);assert.equal(metadata.length,12);assert.equal(approvals,12);assert.doesNotMatch(await page.locator('#answer').textContent(),/Combined specialist answer/);assert.equal(await page.locator('#peer-contributions').isVisible(),false);assert.equal(await page.locator('#peer-contribution-list article').count(),0);
 assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);assert.doesNotMatch(await page.locator('body').textContent(),/SYNTHETIC_TWO_PEER_KEY/);
 console.log(JSON.stringify({fixture:'two-peer-composition-browser',independentFixtureOrigins:2,successfulModelCalls:5,successfulMetadataContacts:8,completedSpecialists:2,actualContributionExcerpts:true,failedRunExcerptsCleared:true,omissionRefused:true,changedPinRefused:true,metadataApprovals:approvals,unexpectedRequests:unexpected.length,pageErrors:errors.length}));
}finally{try{await browser?.close();}finally{await new Promise((resolve,reject)=>server.httpServer.close(err=>err?reject(err):resolve()));}}
