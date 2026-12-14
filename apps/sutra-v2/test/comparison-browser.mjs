// Controlled built-browser comparison fixture. No live provider, partner, credential or charge.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {preview} from 'vite';
import {chromium} from 'playwright';
import {mkdir,readFile,writeFile} from 'node:fs/promises';

const root=fileURLToPath(new URL('../',import.meta.url)),origin='http://127.0.0.1:4180';
const peerOrigin='https://deadline-desk-agent.pages.dev',endpoint=peerOrigin+'/api/mcp',peerUrl=peerOrigin+'/deadline_desk';
const contract='a'.repeat(64),physicalModel='nvidia/nemotron-3.5-lightning-30b-a3b',providers=[{provider:'nvidia',model:physicalModel}],peerManifest={networks:[{name:'deadline_desk',front_man:'deadline_reader',hocon:'./deadline_desk.network.json'}]};
const peerGraph={metadata:{description:'Synthetic Deadline Desk browser fixture.'},max_steps:4,tools:[{name:'deadline_reader',function:{description:'Read public open calls.',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},instructions:'Use mcp_find_open_calls once and report the current public result with date and source URL.',tools:[{url:endpoint,tools:['find_open_calls']}]}]};
const findSchema={type:'object',properties:{withinDays:{type:'integer',minimum:1,maximum:366}},additionalProperties:false};
const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'content-type,accept,mcp-protocol-version,mcp-method,mcp-name','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
const sse=(delta,finish,usage=null)=>'data: '+JSON.stringify({model:physicalModel,choices:[{index:0,delta,finish_reason:finish}],...(usage?{usage}:{})})+'\n\ndata: [DONE]\n\n';
const tool=(id,name,args)=>sse({tool_calls:[{index:0,id,type:'function',function:{name,arguments:JSON.stringify(args)}}]},'tool_calls');
const server=await preview({root,configFile:root+'vite.config.mjs',preview:{host:'127.0.0.1',port:4180,strictPort:true}});
let browser;
try{
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:360,height:850}});page.setDefaultTimeout(15000);
 const errors=[],unexpected=[],peerContacts=[],mcpMethods=[];let modelCalls=0,approvals=0;
 page.on('pageerror',e=>errors.push(e.message));
 await page.exposeFunction('comparisonFixtureApprove',()=>{approvals++;return true;});
 await page.addInitScript(()=>{
  const observer=new MutationObserver(records=>{for(const r of records){const d=r.target;if(d.id==='contact-approval'&&d.open&&r.attributeName==='open'){const snapshot=document.getElementById('approval-details').textContent;window.comparisonFixtureApprove().then(()=>{if(d.open&&document.getElementById('approval-details').textContent===snapshot)document.getElementById('approval-allow').click();});}}});
  observer.observe(document,{subtree:true,attributes:true,attributeFilter:['open']});
 });
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin===origin){
   if(u.pathname==='/api/status')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({inference:'configured',routerBase:'/api/v1',publisherFunded:true,byok:false,backend:'hosted_pool',provider:'publisher_pool',model:'sutra/public-pool',inferenceContractId:contract,providers,publicIntegrated:{profile:'sutra-public-integrated/v1',qualification:'operator-attested-free-pool',routingPolicy:'nvidia-first-bounded-free/v3',providers,admissions:[{profile:'sutra-public-free/v1',provider:'nvidia',model:physicalModel,checkedAt:Date.now()-1000,expiresAt:Date.now()+60000,capabilities:['chat','tools','sse','usage'],qualification:'operator-attested',evidenceDigest:'f'.repeat(64)}],operationalHealth:[{provider:'nvidia',circuit:'closed',cooldownUntil:0,score:100}],comparisonRoute:{provider:'nvidia',model:physicalModel,requestHeader:'X-Sutra-Publisher-Route',requestValue:'nvidia',fallback:false}}})});
   if(u.pathname==='/api/v1/chat/completions'){
    modelCalls++;const body=req.postDataJSON();assert.equal(body.model,'sutra/public-pool');assert.equal(body.stream,true);assert.equal(req.headers()['x-sutra-inference-contract'],contract);assert.equal(req.headers()['x-sutra-publisher-route'],'nvidia');assert.equal(req.headers()['x-sutra-public-free'],'v1');assert.equal(req.headers().authorization,undefined);
    const names=(body.tools??[]).map(t=>t.function.name),last=[...body.messages].reverse().find(m=>m.role==='tool');
    let reply;
    if(names.includes('mcp_find_open_calls')){
     reply=last?sse({content:'QNX Global Hackathon closes December 20, 2026 — https://qnx.devpost.com/'},'stop',{prompt_tokens:20,completion_tokens:20,total_tokens:40}):tool('board-1','mcp_find_open_calls',{withinDays:28});
    }else{
     const user=body.messages.find(m=>m.role==='user')?.content??'';
     reply=sse({content:user.includes('HOST-REQUIRED EXTERNAL SPECIALIST CONTRIBUTIONS')?'QNX Global Hackathon closes December 20, 2026 — https://qnx.devpost.com/':'I cannot verify a current deadline board without an approved source.'},'stop',{prompt_tokens:30,completion_tokens:20,total_tokens:50});
    }
    return route.fulfill({status:200,contentType:'text/event-stream',body:reply});
   }
   return route.continue();
  }
  if(u.origin===peerOrigin){
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors,body:''});
   assert.equal(req.headers().authorization,undefined);assert.equal(req.headers().cookie,undefined);assert.equal(req.headers().referer,undefined);
   if(req.method()==='GET'){
    peerContacts.push(u.pathname);
    if(u.pathname==='/agent-manifest.json')return route.fulfill({status:200,headers:cors,json:peerManifest});
    if(u.pathname==='/deadline_desk.network.json')return route.fulfill({status:200,headers:cors,json:peerGraph});
   }
   if(req.method()==='POST'&&u.pathname==='/api/mcp'){
    const rpc=req.postDataJSON();mcpMethods.push(rpc.method);
    let result;
    if(rpc.method==='tools/list')result={tools:[{name:'find_open_calls',description:'Read public open calls.',inputSchema:findSchema,annotations:{readOnlyHint:true,openWorldHint:false}}],nextCursor:null};
    else if(rpc.method==='tools/call'){
     assert.equal(rpc.params.name,'find_open_calls');assert.deepEqual(rpc.params.arguments,{withinDays:28});
     result={content:[{type:'text',text:'QNX Global Hackathon closes December 20, 2026.'}],structuredContent:{snapshotDate:'2026-12-13',site:'synthetic Deadline Desk',calls:[{id:'qnx-2026',title:'QNX Global Hackathon',deadline:'2026-12-20T04:00+09:00',url:'https://qnx.devpost.com/',aiPolicy:'allowed',checked:'2026-12-13T00:00:00Z',stale:false}]}};
    }else throw Error('Unexpected peer MCP method '+rpc.method);
    return route.fulfill({status:200,headers:{...cors,'Content-Type':'application/json'},json:{jsonrpc:'2.0',id:rpc.id,result}});
   }
  }
  unexpected.push(u.href);return route.abort();
 });
 await page.goto(origin,{waitUntil:'networkidle'});
 assert.equal(await page.locator('input[name=mode][value=local]').isChecked(),true);
 await page.locator('[data-start-action=deadlines]').click();
 await page.waitForFunction(()=>document.getElementById('public-availability').textContent.includes('Developer-provided AI is available'));
 assert.equal(await page.locator('#peer-url').inputValue(),peerUrl);
 await page.locator('#peer-inspect').click();
 await page.waitForFunction(()=>document.getElementById('peer-status').textContent.includes('Inspected public graph'));
 await page.locator('#peer-use').check();
 await page.locator('#submit').click();
 await page.waitForFunction(()=>document.getElementById('status').textContent.includes('Controlled comparison completed'));
 assert.equal(await page.locator('#controlled-comparison').isVisible(),true);
 assert.match(await page.locator('#controlled-comparison').textContent(),/1 additional record matched/);
 assert.match(await page.locator('#controlled-comparison').textContent(),/Direct model/);assert.match(await page.locator('#controlled-comparison').textContent(),/SUTRA alone/);
 assert.match(await page.locator('#controlled-comparison').textContent(),/With deadline_desk/);
 assert.match(await page.locator('#controlled-comparison').textContent(),/Source read: None expected/);
 assert.match(await page.locator('#controlled-comparison').textContent(),/1 observed/);
 assert.match(await page.locator('#controlled-comparison').textContent(),/QNX Global Hackathon/);
 assert.equal(mcpMethods.filter(x=>x==='tools/call').length,1);
 assert.deepEqual(mcpMethods,['tools/list','tools/call']);
 assert.ok(modelCalls<=12);
 assert.ok(approvals>=4);
 await mkdir(root+'test-output',{recursive:true});await page.screenshot({path:root+'test-output/comparison-360.png',fullPage:true});
 const at360=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,document:document.documentElement.scrollWidth,grid:getComputedStyle(document.querySelector('.comparison-grid')).gridTemplateColumns}));
 assert.ok(at360.document<=at360.viewport+1,JSON.stringify(at360));assert.equal(at360.grid.split(' ').length,1);
 await page.setViewportSize({width:1280,height:900});
 await page.screenshot({path:root+'test-output/comparison-1280.png',fullPage:true});
 const at1280=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,document:document.documentElement.scrollWidth,grid:getComputedStyle(document.querySelector('.comparison-grid')).gridTemplateColumns}));
 assert.ok(at1280.document<=at1280.viewport+1,JSON.stringify(at1280));assert.ok(at1280.grid.split(' ').length>=2);
 const meta=page.waitForEvent('download');await page.getByRole('button',{name:'Download comparison metadata'}).click();const metadata=JSON.parse(await readFile(await (await meta).path(),'utf8'));
 assert.equal(metadata.profile,'sutra-comparison-record/v2');assert.equal(metadata.comparable,true);assert.equal(metadata.arms.direct.route.provider,'nvidia');assert.equal(metadata.arms.baseline.route.provider,'nvidia');assert.equal(metadata.arms.peer.route.provider,'nvidia');assert.equal(metadata.arms.direct.route.model,physicalModel);assert.equal(metadata.arms.baseline.route.model,physicalModel);assert.equal(metadata.arms.peer.route.model,physicalModel);assert.doesNotMatch(JSON.stringify(metadata),/QNX Global Hackathon|qnx\.devpost\.com|SYNTHETIC/);
 const fixture=page.waitForEvent('download');await page.getByRole('button',{name:'Download public fixture pack'}).click();const pack=JSON.parse(await readFile(await (await fixture).path(),'utf8'));
 assert.equal(pack.profile,'sutra-comparison-fixture-pack/v1');assert.match(pack.digest,/^[a-f0-9]{64}$/);assert.equal(pack.fixture.referenceRecords[0].id,'qnx-2026');
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
 const evidence={fixture:'controlled-comparison-browser',viewport360:true,viewport1280:true,modelCalls,peerContacts:peerContacts.length,mcpReads:1,approvals,comparable:true,metadataRedacted:true,fixtureExport:true,unexpectedRequests:unexpected.length,pageErrors:errors.length};await writeFile(root+'test-output/controlled-comparison-browser.json',JSON.stringify(evidence,null,2)+'\n');console.log(JSON.stringify(evidence));
}finally{try{await browser?.close();}finally{await new Promise((resolve,reject)=>server.httpServer.close(err=>err?reject(err):resolve()));}}
