// Actual built browser and runtime, with intercepted synthetic paid providers.
// No live provider requests or charges. Real UI controls and runtime delegation.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {preview} from 'vite';
import {chromium} from 'playwright';
const root=fileURLToPath(new URL('../',import.meta.url)),origin='http://127.0.0.1:4175';
const server=await preview({root,configFile:root+'vite.config.mjs',preview:{host:'127.0.0.1',port:4175,strictPort:true}});
let browser;
try{
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(12000);
 const keys={openai:'SYNTHETIC_PRIMARY_ROUTING_KEY',groq:'SYNTHETIC_SPECIALIST_ROUTING_KEY'};
 const endpoints={'https://api.openai.com/v1/chat/completions':'openai','https://api.groq.com/openai/v1/chat/completions':'groq'};
 const calls=[],errors=[],unexpected=[],dialogs=[];let phase='roles',rejectApproval=false,primaryTurns=0;
 const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,content-type,accept','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
 page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',async d=>{await d.dismiss();throw Error('Unexpected blocking confirmation');});
 const approveRoute=async()=>{await page.locator('#contact-approval').waitFor({state:'visible'});dialogs.push(await page.locator('#approval-details').textContent());await page.locator(rejectApproval?'#approval-deny':'#approval-allow').click();};
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());if(u.origin===origin)return route.continue();
  const provider=endpoints[u.origin+u.pathname];if(!provider){unexpected.push(u.origin+u.pathname);return route.abort();}
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors,body:''});
  assert.equal(req.method(),'POST');assert.equal(req.headers().authorization,'Bearer '+keys[provider]);
  const body=req.postDataJSON();assert.equal(body.model,provider==='openai'?'primary-model':'specialist-model');assert.equal(body.stream,false);assert.ok(!Object.values(keys).some(k=>JSON.stringify(body).includes(k)));assert.doesNotMatch(JSON.stringify(body),/sutra\/byok-pool/);
  calls.push({phase,provider,model:body.model});if(phase==='cap')assert.equal(body.max_tokens,96);
  if(phase==='fallback'&&provider==='openai')return route.fulfill({status:429,headers:{...cors,'Retry-After':'180'},body:''});
  let message,finish_reason='stop';
  if(phase==='roles'&&provider==='openai'&&primaryTurns++===0){
   assert.ok(body.tools.some(t=>t.function.name==='analyst'));message={content:null,tool_calls:[{id:'delegate-1',type:'function',function:{name:'analyst',arguments:JSON.stringify({request:'Review spaced practice for language learning'})}}]};finish_reason='tool_calls';
  }else if(phase==='roles'&&provider==='groq'){
   assert.equal((body.tools??[]).length,0);assert.match(JSON.stringify(body.messages),/spaced practice/);message={content:'Specialist observed: use spaced practice and active recall.'};
  }else if(phase==='roles'){
   assert.ok(body.messages.some(m=>m.role==='tool'&&String(m.content).includes('Specialist observed')));message={content:'Combined answer: use spaced practice and active recall.'};
  }else message={content:'Alternate provider completed the learning explanation.'};
  return route.fulfill({status:200,headers:cors,json:{model:body.model,choices:[{message,finish_reason}],usage:{prompt_tokens:6,completion_tokens:5,total_tokens:11}}});
 });
 await page.goto(origin);await page.locator('input[name=mode][value=byok]').check();
 async function add(provider,model){await page.locator('#provider').selectOption(provider);await page.locator('#model').fill(model);await page.locator('#key').fill(keys[provider]);await page.locator('#add-account').click();await page.waitForFunction(()=>document.getElementById('account-status').textContent.includes('Account added locally'));}
 await add('openai','primary-model');await add('groq','specialist-model');
 await page.locator('#account-select').selectOption('account-1');
 await page.locator('#model-settings>summary').click();await page.locator('#analyst-route').selectOption(JSON.stringify({id:'account-2',model:'specialist-model'}));
 await page.locator('#question').fill('How should I learn a language? Ask an analyst to review.');await page.locator('#submit').click();await approveRoute();
 await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('Completed'));
 assert.deepEqual(calls.map(c=>c.provider),['openai','groq','openai']);assert.equal(await page.locator('#agent-count').textContent(),'2');assert.equal(await page.locator('#model-count').textContent(),'3');
 assert.match(await page.locator('#answer').textContent(),/active recall/);assert.match(await page.locator('#run-mode').textContent(),/your approved models/);assert.match(await page.locator('#events').textContent(),/analyst · Selected route groq \/ specialist-model/);
 assert.equal(dialogs.length,1);assert.match(dialogs[0],/analyst: groq \/ specialist-model/);assert.match(dialogs[0],/Destination: https:\/\/api\.openai\.com\/v1\/chat\/completions/);assert.match(dialogs[0],/Destination: https:\/\/api\.groq\.com\/openai\/v1\/chat\/completions/);
 // Deny the same multi-provider disclosure. No further model requests.
 rejectApproval=true;await page.locator('#submit').click();await approveRoute();await page.waitForFunction(()=>document.getElementById('error-code').textContent==='ROUTE_APPROVAL_DENIED');assert.equal(calls.length,3);assert.equal(dialogs.length,2);
 rejectApproval=false;phase='fallback';
 await page.locator('#analyst-route').selectOption('');await page.locator('#quality-preference').selectOption('1');await page.locator('#set-quality').click();
 await page.locator('#route-strategy').selectOption('quality');await page.locator('#allow-fallback').check();
 await page.locator('#submit').click();await approveRoute();await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('Completed'));
 assert.deepEqual(calls.slice(3).map(c=>c.provider),['openai','groq']);
 assert.equal(await page.locator('#model-count').textContent(),'1');assert.match(await page.locator('#route-observation').textContent(),/Model attempt reservations: 2/);
 assert.match(await page.locator('#events').textContent(),/Initial quota rejection; switching to approved groq/);
 assert.equal(dialogs.length,3);assert.match(dialogs[2],/Initial quota fallback: groq \/ specialist-model/);
 phase='cap';await page.locator('#account-select').selectOption('account-2');await page.locator('#route-strategy').selectOption('manual');await page.locator('#allow-fallback').uncheck();await page.locator('#run-max-calls').fill('1');await page.locator('#run-max-output').fill('96');
 await page.locator('#submit').click();await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('Completed'));assert.equal(calls.length,6);
 await page.locator('#local-rpm').fill('1');await page.locator('#set-local-rpm').click();await page.waitForFunction(()=>document.getElementById('account-status').textContent.includes('Local request limit saved'));
 await page.locator('#submit').click();await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('Unable to complete'));assert.equal(calls.length,6);assert.match(await page.locator('#route-observation').textContent(),/LOCAL_REQUEST_LIMIT/);
 assert.match(await page.locator('#account-usage').textContent(),/account transport attempts 3/);assert.match(await page.locator('#account-usage').textContent(),/reported tokens 33 across 3 calls/);
 // A manually entered custom endpoint requires separate task consent.
 await page.locator('#provider').selectOption('custom');await page.locator('#base').fill('https://custom.example/v1');await page.locator('#model').fill('custom-fixture');await page.locator('#key').fill('SYNTHETIC_CUSTOM_ROUTE_KEY');await page.locator('#add-account').click();await page.waitForFunction(()=>document.getElementById('account-status').textContent.includes('Account added locally'));
 rejectApproval=true;await page.locator('#submit').click();await approveRoute();await page.waitForFunction(()=>document.getElementById('error-code').textContent==='ROUTE_APPROVAL_DENIED');assert.match(dialogs.at(-1),/Destination: https:\/\/custom\.example\/v1\/chat\/completions/);assert.equal(calls.length,6);
 const pageText=await page.locator('body').textContent();assert.doesNotMatch(pageText,/SYNTHETIC_CUSTOM_ROUTE_KEY/);assert.ok(!Object.values(keys).some(k=>pageText.includes(k)));
 assert.equal(await page.evaluate(()=>Object.keys(localStorage).length+Object.keys(sessionStorage).length),0);
 assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
 console.log(JSON.stringify({fixture:'caller-model-routing-browser',roleRequests:3,roleAssignment:true,deniedRouteApproval:true,fallbackRequests:2,logicalFallbackModelCalls:1,providerAttemptCounter:true,explicitOutputCap:true,localAccountCapRefused:true,unexpectedRequests:unexpected.length,pageErrors:errors.length}));
}finally{try{await browser?.close();}finally{await new Promise((resolve,reject)=>server.httpServer.close(err=>err?reject(err):resolve()));}}
