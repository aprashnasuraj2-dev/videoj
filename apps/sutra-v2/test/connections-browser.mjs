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
const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,content-type,accept,mcp-protocol-version,mcp-method,mcp-name','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
const graph=JSON.parse(await readFile(new URL('../public/agents/consumer.network.json',import.meta.url),'utf8'));
const peerGraph={metadata:{description:'A public study-skills specialist'},max_steps:4,tools:[{...graph.tools[1],name:'specialist',instructions:'Suggest a study technique.',tools:[]}]};
const peerManifest={networks:[{name:'specialist',front_man:'specialist',hocon:'./specialist.network.json'}]};
try{
 browser=await chromium.launch({headless:true});
 for(const provider of ['otari','openrouter']){
  const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(12000);
  const modern=provider==='openrouter',discovery=modern?['tools/list']:['initialize','notifications/initialized','tools/list'];
  const errors=[],unexpected=[],peerContacts=[];let auth=0,exchange=0,catalog=0,modelCalls=0,plannerCalls=0,approvals=0,mcpRun=false,mcpSkip=false,denyRead=false,revocations=0,searchRun=false;const mcpContacts=[];
  const key=provider==='otari'?'otk_v1_eu_SYNTHETIC_BROWSER_KEY':'sk-or-SYNTHETIC_BROWSER_KEY';
  const endpoint=provider==='otari'?'https://eu.api.otari.ai/api/v1':'https://openrouter.ai/api/v1';
  const authUrl=provider==='otari'?'https://otari.ai/api/v1/oauth/apps/authorize':'https://openrouter.ai/auth';
  const tokenUrl=provider==='otari'?'https://otari.ai/api/v1/oauth/apps/token':'https://openrouter.ai/api/v1/auth/keys';
  let challenge=null;
  page.on('pageerror',e=>errors.push(e.message));page.on('dialog',async d=>{approvals++;await d.accept();});
  await page.exposeFunction('fixtureContactDecision',text=>{approvals++;return !(denyRead&&text.includes('Exact query:'));});
  await page.addInitScript(()=>{
   const observer=new MutationObserver(records=>{for(const r of records){const d=r.target;if(d.id==='contact-approval'&&d.open&&r.attributeName==='open'){
    const details=document.getElementById('approval-details').textContent;
    window.fixtureContactDecision(details).then(allowed=>{if(d.open&&document.getElementById('approval-details').textContent===details)document.getElementById(allowed?'approval-allow':'approval-deny').click();});
   }}});
   observer.observe(document,{subtree:true,attributes:true,attributeFilter:['open']});
  });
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
   if(url==='https://otari.ai/api/v1/oauth/apps/revoke'){
    revocations++;assert.equal(provider,'otari');assert.equal(req.method(),'POST');const body=new URLSearchParams(req.postData());assert.equal(body.get('token'),key);assert.equal(body.get('token_type_hint'),'access_token');assert.equal(req.headers().authorization,undefined);assert.equal(req.headers().cookie,undefined);return route.fulfill({status:200,headers:cors,body:''});
   }
   if(url===endpoint+(provider==='openrouter'?'/models/user':'/models')){
    if(provider==='openrouter'){assert.equal(u.searchParams.get('limit'),'50');assert.equal(u.searchParams.get('offset'),'0');}
    catalog++;assert.equal(req.headers().authorization,'Bearer '+key);
    return route.fulfill({status:200,headers:cors,json:{data:[{id:'paid-fixture',pricing:{prompt:'0.01',completion:'0.02'},supported_parameters:['tools']},{id:'free-fixture',pricing:{prompt:'0',completion:'0'},supported_parameters:['tools']}]}});
   }
   if(u.origin==='https://study-peer.example'){
    peerContacts.push(u.pathname);assert.equal(req.method(),'GET');assert.equal(req.headers().authorization,undefined);assert.equal(req.headers().cookie,undefined);assert.equal(req.headers().referer,undefined);
    if(u.pathname==='/agents/agent-manifest.json')return route.fulfill({status:200,headers:cors,json:peerManifest});
    if(u.pathname==='/agents/specialist.network.json')return route.fulfill({status:200,headers:cors,json:peerGraph});
   }
   if(url==='https://public-records.example/mcp'){
    const rpc=req.postDataJSON();mcpContacts.push(rpc.method);assert.equal(req.method(),'POST');assert.equal(req.headers().authorization,undefined);assert.equal(req.headers().cookie,undefined);assert.equal(req.headers().referer,undefined);assert.ok(!JSON.stringify(rpc).includes(key));
    assert.equal(req.headers()['mcp-protocol-version'],modern?'2026-07-28':'2025-06-18');
    if(modern){assert.equal(req.headers()['mcp-method'],rpc.method);assert.equal(rpc.params._meta['io.modelcontextprotocol/protocolVersion'],'2026-07-28');assert.deepEqual(rpc.params._meta['io.modelcontextprotocol/clientCapabilities'],{});delete rpc.params._meta;if(rpc.method==='tools/call')assert.equal(req.headers()['mcp-name'],searchRun?'search':'read_public');}
    let result;
    if(rpc.method==='initialize')result={protocolVersion:'2025-06-18',capabilities:{tools:{}}};
    else if(rpc.method==='notifications/initialized')return route.fulfill({status:202,headers:cors,body:''});
    else if(rpc.method==='tools/list'&&searchRun){result=rpc.params.cursor?{tools:[{name:'search',inputSchema:{type:'object',properties:{query:{type:'string'}},required:['query'],additionalProperties:false},annotations:{readOnlyHint:true,destructiveHint:false}}]}:{tools:[{name:'ignored',inputSchema:{type:'object'},annotations:{readOnlyHint:false}}],nextCursor:'page2'};}
    else if(rpc.method==='tools/list')result={tools:[{name:'read_public',description:'Public record fixture',inputSchema:{type:'object',properties:{query:{type:'string',minLength:1,maxLength:120}},required:['query'],additionalProperties:false},annotations:{readOnlyHint:true,destructiveHint:false}}]};
    else if(rpc.method==='tools/call'&&searchRun){assert.deepEqual(rpc.params,{name:'search',arguments:{query:'study methods'}});result={content:[{type:'text',text:'Practice recall in spaced sessions.'}]};}
    else if(rpc.method==='tools/call'){assert.deepEqual(rpc.params,{name:'read_public',arguments:{query:'study methods'}});result={structuredContent:{version:1,truthStatus:'unverified',items:[{id:'study-1',excerpt:'Practice recall in spaced sessions.'}]}};}
    else throw Error('Unexpected MCP RPC');
    if(modern)return route.fulfill({status:200,headers:{...cors,'Content-Type':'text/event-stream'},body:': public fixture\n\ndata: '+JSON.stringify({jsonrpc:'2.0',id:rpc.id,result})+'\n\n'});
    return route.fulfill({status:200,headers:cors,json:{jsonrpc:'2.0',id:rpc.id,result}});
   }
   if(url===endpoint+'/chat/completions'){
    modelCalls++;assert.equal(req.headers().authorization,'Bearer '+key);
    const body=req.postDataJSON();assert.equal(body.model,'paid-fixture');assert.equal(body.stream,true);assert.ok(!JSON.stringify(body).includes(key));
    const names=(body.tools??[]).map(t=>t.function.name);
    let reply;
    if(mcpRun){
     assert.ok(names.includes(searchRun?'mcp_search':'mcp_read_public'));if(searchRun)assert.ok(!names.includes('mcp_ignored')&&!names.includes('mcp_read_public'));
     const prior=body.messages.find(m=>m.role==='tool'&&String(m.content).includes('third_party_unverified'));
     if(mcpSkip)reply=sse({content:'No read performed.'},'stop');
     else if(prior){assert.match(prior.content,/Practice recall in spaced sessions/);reply=sse({content:'The unverified public record recommends spaced recall.'},'stop');}
     else reply=tool('mcp-read-1',searchRun?'mcp_search':'mcp_read_public',{query:'study methods'});
    }
    else if(!names.length)reply=sse({content:'Use spaced retrieval to reinforce learning.'},'stop');
    else if(plannerCalls++===0){assert.ok(names.includes('website_read_workspace'));assert.ok(!names.some(n=>n.startsWith('peer_')));reply=tool('read-1','website_read_workspace',{});}
    else{const actual=body.messages.find(m=>m.role==='tool'&&String(m.content).includes('sutra-public-workspace/v1'));assert.ok(actual);assert.deepEqual(JSON.parse(actual.content).agents,['planner','analyst','critic']);const user=body.messages.find(m=>m.role==='user'&&String(m.content).includes('HOST-REQUIRED EXTERNAL SPECIALIST CONTRIBUTIONS'));assert.ok(user);assert.match(user.content,/spaced retrieval/);assert.ok(!names.some(n=>n.startsWith('peer_')));reply=sse({content:'The workspace has three local agents; the specialist recommends spaced retrieval.'},'stop');}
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
  await page.locator('#model-settings>summary').click();await page.locator('#suggest-model-pool').click();await page.waitForFunction(()=>document.getElementById('account-status').textContent.startsWith('Suggested '));assert.equal(await page.locator('#model-pool option:checked').count(),2);assert.equal(modelCalls,0);
  await page.locator('#catalog-filter').selectOption('zero-price');assert.equal(await page.locator('#discovered-model option').count(),2);assert.match(await page.locator('#catalog-summary').textContent(),/1 of 2 models/);assert.equal(await page.locator('#model-pool option').count(),2);
  await page.locator('#catalog-filter').selectOption('all');await page.locator('#catalog-search').fill('PAID');assert.equal(await page.locator('#discovered-model option').count(),2);assert.equal(modelCalls,0);
  await page.locator('#discovered-model').selectOption('paid-fixture');assert.match(await page.locator('#catalog-selection').textContent(),/price unknown or nonzero/);await page.locator('#select-account-model').click();
  await page.locator('input[name=mode][value=local]').check();await page.locator('#peer-panel summary').click();
  await page.locator('#peer-directory-url').fill('https://study-peer.example/agents/agent-manifest.json');await page.locator('#peer-directory-list').click();
  await page.waitForFunction(()=>document.getElementById('peer-directory-result').textContent.includes('listed networks'));
  assert.equal(modelCalls,0);assert.equal(approvals,1);assert.deepEqual(peerContacts,['/agents/agent-manifest.json']);
  await page.locator('#peer-directory-select').selectOption('specialist');await page.locator('#peer-directory-pick').click();assert.equal(await page.locator('#peer-url').inputValue(),'https://study-peer.example/agents/specialist');
  await page.locator('#peer-inspect').click();
  await page.waitForFunction(()=>document.getElementById('peer-status').textContent.includes('Inspected public graph'));
  assert.equal(approvals,3);assert.equal(modelCalls,0);assert.match(await page.locator('#peer-identity').textContent(),/specialist · leaf/);
  await page.locator('input[name=mode][value=byok]').check();
  await page.locator('#peer-use').check();await page.locator('#team-settings>summary').click();await page.locator('#workspace-tool').check();
  await page.locator('#question').fill('How can I learn a new language using this agent workspace?');await page.locator('#submit').click();
  await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('An external specialist helped'));
  assert.equal(approvals,5);assert.equal(modelCalls,3);assert.deepEqual(peerContacts,['/agents/agent-manifest.json','/agents/agent-manifest.json','/agents/specialist.network.json','/agents/agent-manifest.json','/agents/specialist.network.json']);
  assert.match(await page.locator('#grounded-result').textContent(),/Workspace consulted/);assert.match(await page.locator('#grounded-result').textContent(),/specialist @ https:\/\/study-peer.example/);
  assert.match(await page.locator('#answer').textContent(),/spaced retrieval/);assert.equal(await page.locator('#agent-count').textContent(),'2');assert.match(await page.locator('#stream-progress').textContent(),/Received 3 SSE data events/);
  // A second general task uses an actual external MCP protocol sequence, not a local stand-in.
  mcpRun=true;await page.locator('#peer-use').uncheck();await page.locator('#workspace-tool').uncheck();
  await page.locator('#mcp-panel summary').click();await page.locator('#mcp-url').fill('https://public-records.example/mcp');if(modern)await page.locator('#mcp-protocol').selectOption('2026-07-28');await page.locator('#mcp-use').check();await page.locator('#show-mcp-observations').check();
  await page.locator('#question').fill('What public study methods are listed?');await page.locator('#submit').click();
  await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('The answer includes public records'));
  assert.deepEqual(mcpContacts,[...discovery,'tools/call']);assert.equal(approvals,7);assert.equal(modelCalls,5);
  assert.match(await page.locator('#grounded-result').textContent(),/https:\/\/public-records.example\/mcp · completed reads 1/);assert.match(await page.locator('#answer').textContent(),/spaced recall/);assert.match(await page.locator('#mcp-observation-list').textContent(),/Practice recall in spaced sessions/);assert.equal(await page.locator('#mcp-observations').isVisible(),true);
  mcpSkip=true;await page.locator('#submit').click();await page.waitForFunction(()=>document.getElementById('error-code').textContent==='MCP_INVOCATION_REQUIRED');
  assert.equal(mcpContacts.filter(x=>x==='tools/call').length,1);assert.equal(approvals,8);assert.equal(modelCalls,6);assert.equal(await page.locator('#mcp-observations').isVisible(),false);assert.equal(await page.locator('#mcp-observation-list').textContent(),'');
  mcpSkip=false;denyRead=true;await page.locator('#submit').click();await page.waitForFunction(()=>document.getElementById('error-code').textContent==='EXTERNAL_CONSENT_DENIED');
  assert.equal(mcpContacts.filter(x=>x==='tools/call').length,1);assert.equal(approvals,10);assert.equal(modelCalls,7);assert.equal(await page.locator('#mcp-observations').isVisible(),false);
  if(modern){denyRead=false;searchRun=true;const prior=mcpContacts.length;await page.locator('#mcp-profile').selectOption('public_search');assert.equal(await page.locator('#mcp-use').isChecked(),false);await page.locator('#mcp-use').check();await page.locator('#submit').click();await page.waitForFunction(()=>document.getElementById('status').textContent.startsWith('The answer includes public records'));assert.deepEqual(mcpContacts.slice(prior),['tools/list','tools/list','tools/call']);assert.match(await page.locator('#answer').textContent(),/spaced recall/);assert.equal(modelCalls,9);}
  if(provider==='otari'){await page.locator('#revoke-hosted').click();await page.waitForFunction(()=>document.getElementById('account-status').textContent.includes('Otari acknowledged revocation'));assert.equal(revocations,1);}else{assert.equal(await page.locator('#revoke-hosted').isVisible(),false);await page.locator('#disconnect-account').click();}
  assert.equal(await page.locator('#account-select').inputValue(),'');
  assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({fixture:'hosted-connection-general-agent-browser',provider,authorization:auth,exchange,catalog,modelCalls,peerContacts:peerContacts.length,approvals,paidModel:true,modelIndependentDirectory:true,workspaceAction:true,actualPeerContribution:true,mcpRead:true,actualRecordExcerpts:true,failedRunRecordsCleared:true,selectedPaginatedSearch:modern,mcpProtocol:modern?'2026-07-28':'2025-06-18',mcpTransport:modern?'finite-sse':'json',mcpOmissionRefused:true,mcpCallDenied:true,mcpRpcContacts:mcpContacts.length,providerRevocationFixture:revocations,localDisconnect:true,unexpectedRequests:unexpected.length,pageErrors:errors.length}));
  await page.close();
 }
}finally{try{await browser?.close();}finally{await new Promise((resolve,reject)=>server.httpServer.close(err=>err?reject(err):resolve()));}}
