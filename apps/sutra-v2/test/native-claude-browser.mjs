// Built-browser fixtures: direct Claude SSE, real runtime delegation and
// keyboard-driven external approval denial. External requests intercepted.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {preview} from 'vite';
import {chromium} from 'playwright';
const root=fileURLToPath(new URL('../',import.meta.url)),origin='http://127.0.0.1:4176';
const server=await preview({root,configFile:root+'vite.config.mjs',preview:{host:'127.0.0.1',port:4176,strictPort:true}});
let browser;
const frame=(type,data={})=>'event: '+type+'\ndata: '+JSON.stringify({type,...data})+'\n\n';
const start=()=>frame('message_start',{message:{type:'message',role:'assistant',model:'claude-fixture',content:[],stop_reason:null,usage:{input_tokens:10,output_tokens:1}}});
const end=reason=>frame('message_delta',{delta:{stop_reason:reason},usage:{output_tokens:8}})+frame('message_stop');
const text=t=>start()+frame('content_block_start',{index:0,content_block:{type:'text',text:''}})+frame('content_block_delta',{index:0,delta:{type:'text_delta',text:t}})+frame('content_block_stop',{index:0})+end('end_turn');
const tool=()=>start()+frame('content_block_start',{index:0,content_block:{type:'tool_use',id:'toolu_fixture',name:'analyst',input:{}}})+frame('content_block_delta',{index:0,delta:{type:'input_json_delta',partial_json:'{"request":'}})+frame('content_block_delta',{index:0,delta:{type:'input_json_delta',partial_json:'"Explain active recall"}'}})+frame('content_block_stop',{index:0})+end('tool_use');
try{
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(12000);
 const key='SYNTHETIC_NATIVE_CLAUDE_BROWSER_KEY',errors=[],unexpected=[];let modelCalls=0,metadataCalls=0,truncated=false;
 const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'x-api-key,anthropic-version,anthropic-dangerous-direct-browser-access,content-type,accept','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());if(u.origin===origin)return route.continue();
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors,body:''});
  if(u.origin==='https://directory.example'){
   metadataCalls++;return route.fulfill({status:200,headers:cors,json:{networks:[{name:'specialist',front_man:'specialist',hocon:'./specialist.network.json'}]}});
  }
  if(u.href==='https://api.anthropic.com/v1/messages'){
   modelCalls++;assert.equal(req.headers()['x-api-key'],key);assert.equal(req.headers().authorization,undefined);assert.equal(req.headers()['anthropic-dangerous-direct-browser-access'],'true');assert.equal(req.headers()['anthropic-version'],'2023-06-01');
   const body=req.postDataJSON();assert.equal(body.stream,true);assert.equal(body.model,'claude-fixture');assert.ok(!JSON.stringify(body).includes(key));
   let result;
   if(truncated)result=text('Unfinished answer').replace(frame('message_stop'),'');
   else if(modelCalls===1){assert.ok(body.tools.some(t=>t.name==='analyst'));result=tool();}
   else if(modelCalls===2){assert.equal((body.tools??[]).length,0);assert.match(JSON.stringify(body.messages),/active recall/);result=text('Analyst contribution: active recall helps retention.');}
   else{assert.ok(body.messages.some(m=>m.content.some(b=>b.type==='tool_result'&&b.tool_use_id==='toolu_fixture'&&b.content.includes('active recall'))));result=text('Combined answer: practice active recall.');}
   return route.fulfill({status:200,headers:{...cors,'Content-Type':'text/event-stream'},body:result});
  }
  unexpected.push(u.origin+u.pathname);return route.abort();
 });
 await page.goto(origin);await page.locator('input[name=mode][value=local]').check();
 await page.locator('#peer-panel summary').click();await page.locator('#peer-directory-url').fill('https://directory.example/agents/agent-manifest.json');await page.locator('#peer-directory-list').click();
 await page.locator('#contact-approval').waitFor({state:'visible'});assert.equal(await page.locator('#approval-deny').evaluate(el=>el===document.activeElement),true);assert.match(await page.locator('#approval-details').textContent(),/Destination: https:\/\/directory.example\/agents\/agent-manifest.json/);
 await page.keyboard.press('Escape');await page.waitForFunction(()=>document.getElementById('peer-directory-result').textContent.includes('CONSENT_DENIED'));
 assert.equal(metadataCalls,0);assert.equal(await page.locator('#contact-approval').isVisible(),false);assert.equal(await page.locator('#approval-details').textContent(),'');
 await page.locator('#peer-directory-list').click();await page.locator('#approval-allow').click();await page.waitForFunction(()=>document.getElementById('peer-directory-result').textContent.includes('listed networks'));assert.equal(metadataCalls,1);
 await page.locator('input[name=mode][value=byok]').check();await page.locator('#provider').selectOption('anthropic');await page.locator('#model').fill('claude-fixture');await page.locator('#key').fill(key);await page.locator('#account-stream').check();await page.locator('#add-account').click();await page.waitForFunction(()=>document.getElementById('account-status').textContent.includes('Account added locally'));
 await page.locator('#question').fill('How do I learn more effectively?');await page.locator('#submit').click();await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('Completed'));
 assert.equal(modelCalls,3);assert.equal(await page.locator('#agent-count').textContent(),'2');assert.match(await page.locator('#answer').textContent(),/practice active recall/);assert.match(await page.locator('#stream-progress').textContent(),/SSE transport · 19 data events/);assert.match(await page.locator('#route-observation').textContent(),/18 reported tokens/);
 truncated=true;await page.locator('#submit').click();await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('Unable to complete'));
 assert.equal(modelCalls,4);assert.doesNotMatch(await page.locator('#answer').textContent(),/Unfinished answer/);
 assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);assert.doesNotMatch(await page.locator('body').textContent(),/SYNTHETIC_NATIVE_CLAUDE_BROWSER_KEY/);
 console.log(JSON.stringify({fixture:'native-claude-approval-browser',escapeDenied:true,focusOnDeny:true,denialContacts:0,approvedMetadataContacts:1,nativeSseDelegation:true,modelCalls,completeAnswer:true,truncatedRefused:true,unexpectedRequests:unexpected.length,pageErrors:errors.length}));
}finally{try{await browser?.close();}finally{await new Promise((resolve,reject)=>server.httpServer.close(err=>err?reject(err):resolve()));}}
