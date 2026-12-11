// Controlled browser fixture only. Every external destination is intercepted;
// no real credentials, provider charges or outside adoption are claimed.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {preview} from 'vite';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
const root=fileURLToPath(new URL('../',import.meta.url)),origin='http://127.0.0.1:4174';
const server=await preview({root,configFile:root+'vite.config.mjs',preview:{host:'127.0.0.1',port:4174,strictPort:true}});
let browser;
const sse=(delta,finish,model='paid-fixture')=>'data: '+JSON.stringify({model,choices:[{index:0,delta,finish_reason:finish}]})+'\n\ndata: [DONE]\n\n';
const tool=(id,name,args)=>sse({tool_calls:[{index:0,id,type:'function',function:{name,arguments:JSON.stringify(args)}}]},'tool_calls');
const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,content-type,accept','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
const graph=JSON.parse(await readFile(new URL('../public/agents/consumer.network.json',import.meta.url),'utf8'));
const peerGraph={metadata:{description:'A public study-skills specialist'},max_steps:4,tools:[{...graph.tools[1],name:'specialist',instructions:'Suggest a study technique.',tools:[]}]};
const peerManifest={networks:[{name:'specialist',front_man:'specialist',hocon:'./specialist.network.json'}]};
try{
 browser=await chromium.launch({headless:true});
 for(const provider of ['otari','openrouter']){
  const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(12000);
  const errors=[],unexpected=[],peerContacts=[];let auth=0,exchange=0,catalog=0,modelCalls=0,plannerCalls=0,approvals=0;
  const key=provider==='otari'?'otk_v1_eu_SYNTHETIC_BROWSER_KEY':'sk-or-SYNTHETIC_BROWSER_KEY';
  const endpoint=provider==='otari'?'https://eu.api.otari.ai/api/v1':'https://openrouter.ai/api/v1';
  const authUrl=provider==='otari'?'https://otari.ai/api/v1/oauth/apps/authorize':'https://openrouter.ai/auth';
  const tokenUrl=provider==='otari'?'https://otari.ai/api/v1/oauth/apps/token':'https://openrouter.ai/api/v1/auth/keys';
  let challenge=null;
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',async d=>{approvals++;await d.accept();});
  await page.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url()),url=u.origin+u.pathname;
   if(u.origin===origin)return route.continue();
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors,body:''});
   if(url===authUrl){
    auth++;assert.equal(u.searchParams.get('code_challenge_method'),'S256');challenge=u.searchParams.get('code_challenge');
    const callback=new URL(u.searchParams.get(provider==='otari'?'redirect_uri':'callback_url'));assert.equal(callback.origin,origin);
    callback.searchParams.set('code','fixture_code');callback.searchParams.set('state',u.searchParams.get('state'));if(provider==='otari')callback.searchParams.set('iss','https://otari.ai');
    return route.fulfill({status:302,headers:{Location:callback.href}});
   }
   if(url===tokenUrl){
    exchange++;assert.equal(req.method(),'POST');
    const body=provider==='otari'?Object.fromEntries(new URLSearchParams(req.postData())):req.postDataJSON();assert.equal(body.code,'fixture_code');
    const {createHash}=await import('node:crypto');assert.equal(createHash('sha256').update(body.code_verifier).digest('base64url'),challenge);
    return route.fulfill({status:200,headers:cors,json:provider==='otari'?{access_token:key}:{key}});
   }
   if(url===endpoint+'/models'){
    catalog++;assert.equal(req.headers().authorization,'Bearer '+key);
    return route.fulfill({status:200,headers:cors,json:{data:[{id:'paid-fixture',pricing:{prompt:'0.01',completion:'0.02'},supported_parameters:['tools']},{id:'free-fixture',pricing:{prompt:'0',completion:'0'},supported_parameters:['tools']}]}});
   }
   if(u.origin==='https://study-peer.example'){
    peerContacts.push(u.pathname);assert.equal(req.method(),'GET');assert.equal(req.headers().authorization,undefined);assert.equal(req.headers().cookie,undefined);assert.equal(req.headers().referer,undefined);
    if(u.pathname==='/agents/agent-manifest.json')return route.fulfill({status:200,headers:cors,json:peerManifest});
    if(u.pathname==='/agents/specialist.network.json')return route.fulfill({status:200,headers:cors,json:peerGraph});
   }
   if(url===endpoint+'/chat/completions'){
    modelCalls++;assert.equal(req.headers().authorization,'Bearer '+key);
    const body=req.postDataJSON();assert.equal(body.model,'paid-fixture');assert.equal(body.stream,true);assert.ok(!JSON.stringify(body).includes(key));
    const names=(body.tools??[]).map(t=>t.function.name);
    let reply;
    if(!names.length)reply=sse({content:'Use spaced retrieval to reinforce learning.'},'stop');
    else if(plannerCalls++===0){assert.ok(names.includes('website_read_workspace'));reply=tool('read-1','website_read_workspace',{});}
    else if(plannerCalls===2){const actual=body.messages.find(m=>m.role==='tool'&&String(m.content).includes('sutra-public-workspace/v1'));assert.ok(actual);assert.deepEqual(JSON.parse(actual.content).agents,['planner','analyst','critic']);const peer=names.find(n=>!['planner','analyst','critic','website_read_workspace'].includes(n));assert.ok(peer);reply=tool('peer-1',peer,{request:'Suggest a study technique'});}
    else{assert.ok(body.messages.some(m=>m.role==='tool'&&String(m.content).includes('spaced retrieval')));reply=sse({content:'The workspace has three local agents; the specialist recommends spaced retrieval.'},'stop');}
    return route.fulfill({status:200,headers:{...cors,'Content-Type':'text/event-stream'},body:reply});
   }
   unexpected.push(u.origin+u.pathname);return route.abort();
  });
  await page.goto(origin);
  await page.locator('input[name=mode][value=byok]').check();
  await page.locator('#connect-'+provider).click();
  await page.waitForFunction(()=>document.getElementById('account-status').textContent.includes('Provider connection authorized'));
  assert.equal(auth,1);assert.equal(exchange,1);assert.equal(new URL(page.url()).search,'');
  assert.equal(await page.evaluate(()=>Object.keys(sessionStorage).length),0);assert.equal(await page.evaluate(()=>Object.keys(localStorage).length),0);
  assert.equal(await page.locator('#key').inputValue(),'');
  await page.locator('#discover-models').click();await page.waitForFunction(()=>document.getElementById('account-status').textContent.includes('models listed'));assert.equal(catalog,1);
  await page.locator('#discovered-model').selectOption('paid-fixture');await page.locator('#select-account-model').click();
  await page.locator('#peer-panel summary').click();await page.locator('#peer-url').fill('https://study-peer.example/agents/specialist');await page.locator('#peer-inspect').click();
  await page.waitForFunction(()=>document.getElementById('peer-status').textContent.includes('Inspected public graph'));
  assert.equal(approvals,2);assert.equal(modelCalls,0);
  await page.locator('#peer-use').check();await page.locator('#workspace-tool').check();
  await page.locator('#question').fill('How can I learn a new language using this agent workspace?');await page.locator('#submit').click();
  await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('Completed · external agent participated'));
  assert.equal(approvals,4);assert.equal(modelCalls,4);assert.deepEqual(peerContacts,['/agents/agent-manifest.json','/agents/specialist.network.json','/agents/agent-manifest.json','/agents/specialist.network.json']);
  assert.match(await page.locator('#grounded-result').textContent(),/Observed public workspace action/);assert.match(await page.locator('#grounded-result').textContent(),/specialist @ https:\/\/study-peer.example/);
  assert.match(await page.locator('#answer').textContent(),/spaced retrieval/);assert.equal(await page.locator('#agent-count').textContent(),'2');
  await page.locator('#disconnect-account').click();assert.equal(await page.locator('#account-select').inputValue(),'');
  assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({fixture:'hosted-connection-general-agent-browser',provider,authorization:auth,exchange,catalog,modelCalls,peerContacts:peerContacts.length,approvals,paidModel:true,workspaceAction:true,actualPeerContribution:true,localDisconnect:true,unexpectedRequests:unexpected.length,pageErrors:errors.length}));
  await page.close();
 }
}finally{try{await browser?.close();}finally{await new Promise((resolve,reject)=>server.httpServer.close(err=>err?reject(err):resolve()));}}
