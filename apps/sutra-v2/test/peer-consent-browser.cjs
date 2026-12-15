const {createRequire}=require('node:module');
const path=require('node:path'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=createRequire(path.resolve(__dirname,'../package.json'))('playwright');
const dist=path.resolve(__dirname,'../dist'),peer=path.resolve(__dirname,'../../sutra-peer/public/agents');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.gz':'application/gzip','.pyz':'application/zip','.sha256':'text/plain','.txt':'text/plain'};
const json=(res,status=200)=>({status,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type,authorization'},body:JSON.stringify(res)});
let seq=0;
const publicProbe=process.env.SUTRA_READONLY_PUBLIC_PROBE==='1',production='https://sutra-agentic-web.pages.dev',expectedCommit=process.env.SUTRA_EXPECTED_DEPLOYED_SHA||'70f3d0ebe312bb1d8b22537722791bdc031d5ecb';
const crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const toolCall=(name,args={})=>({id:'ui-peer-'+(++seq),type:'function',function:{name,arguments:JSON.stringify(args)}});
function modelReply(body){
 const names=(body.tools||[]).map(t=>t.function.name),tools=body.messages.filter(m=>m.role==='tool'),done=new Set(tools.map(m=>m.name));
 if(names.includes('researcher')&&names.includes('coder')&&names.includes('analyst')&&names.includes('critic')&&names.includes('coordinator')){
  if(!done.has('researcher')||!done.has('coder'))return {content:null,tool_calls:[toolCall('researcher',{request:'Consult the guide peer and inspect current state.'}),toolCall('coder',{request:'Inspect runtime implications.'})]};
  if(!done.has('analyst')||!done.has('critic'))return {content:null,tool_calls:[toolCall('analyst',{request:'Analyze assumptions.'}),toolCall('critic',{request:'Challenge the conclusion.'})]};
  if(!done.has('coordinator'))return {content:null,tool_calls:[toolCall('coordinator',{request:'Coordinate completed findings.'})]};
  return {content:'Canonical peer UI fixture complete; peer guidance remains unverified.',tool_calls:[]};
 }
 if(names.includes('source_select')){
  if(!done.has('source_select'))return {content:null,tool_calls:[toolCall('source_select',{request:'Report the fixture limitation.'})]};
  return {content:'Guide fixture reports that rights-cleared lesson sources and factual reviewer evidence are pending.',tool_calls:[]};
 }
 const peerTool=names.find(n=>!n.startsWith('website_')&&!['researcher','coder','analyst','critic','coordinator','source_select'].includes(n));
 if(peerTool&&!done.has(peerTool))return {content:null,tool_calls:[toolCall(peerTool,{request:'Identify missing evidence.'})]};
 if(names.includes('website_read_workspace')&&!done.has('website_read_workspace'))return {content:null,tool_calls:[toolCall('website_read_workspace',{})]};
 return {content:'Local specialist fixture result.',tool_calls:[]};
}
(async()=>{
 const server=http.createServer((req,res)=>{try{
  const pathname=new URL(req.url,'http://localhost').pathname,file=pathname==='/'?path.join(dist,'index.html'):path.resolve(dist,'.'+decodeURIComponent(pathname));
  if(!file.startsWith(dist+path.sep)||!fs.statSync(file).isFile())throw Error('missing');
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(file));
 }catch{res.writeHead(404);res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin=publicProbe?production:'http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:900,height:900},serviceWorkers:'block'});
  const observations=[],siteReads=[],networkReads=[],disallowed=[];
  if(publicProbe){
   const get=async(p,kind)=>{const r=await fetch(origin+p,{method:'GET',redirect:'error',credentials:'omit',headers:{Origin:'https://neutral-check.invalid'},signal:AbortSignal.timeout(10000)});assert.equal(r.status,200);assert.equal(r.url,origin+p);const type=r.headers.get('content-type')||'';assert.match(type,kind);const bytes=Buffer.from(await r.arrayBuffer());assert.ok(bytes.length<=1024*1024);return {r,bytes,sha256:crypto.createHash('sha256').update(bytes).digest('hex')};};
   const info=await get('/build-info.json',/^application\/json/i);assert.equal(JSON.parse(info.bytes).sourceCommit,expectedCommit);
   for(const p of ['/agents/agent-manifest.json','/agents/sutra.network.json','/agents/links.json']){
    const a=await get(p,/^application\/json/i),expected=execFileSync('git',['show',expectedCommit+':apps/sutra-v2/public'+p],{maxBuffer:1048576});assert.deepEqual(JSON.parse(a.bytes),JSON.parse(expected));assert.equal(a.r.headers.get('access-control-allow-origin'),'*');assert.equal(a.r.headers.has('access-control-allow-credentials'),false);observations.push({path:p,sha256:a.sha256,contentType:a.r.headers.get('content-type'),cors:'*'});
   }
   const runtime=await get('/runtime.js',/(javascript|ecmascript)/i);assert.equal(runtime.r.headers.get('access-control-allow-origin'),'*');assert.equal(runtime.r.headers.has('access-control-allow-credentials'),false);observations.push({path:'/runtime.js',sha256:runtime.sha256,contentType:runtime.r.headers.get('content-type'),cors:'*'});
   // No actual provider POST, private ingress or third-party network request can escape.
   await page.route('**/*',route=>{const req=route.request(),u=new URL(req.url());if(['GET','HEAD'].includes(req.method())&&[origin,'https://sutra-guide-hul.pages.dev'].includes(u.origin)&&!u.pathname.startsWith('/api/'))return route.continue();disallowed.push({origin:u.origin,path:u.pathname,method:req.method()});return route.abort();});
   page.on('response',r=>{if(r.url()===origin+'/agents/sutra.network.json'&&r.ok())networkReads.push(r.url());});
  }
  const peerRequests=[],modelRequests=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.url().startsWith('https://sutra-guide-hul.pages.dev/'))peerRequests.push(r.url());if(r.url().startsWith('https://model.example/'))modelRequests.push(r.url());});
  await page.route('https://model.example/**',async route=>{
   const req=route.request();if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST,OPTIONS','Access-Control-Allow-Headers':'content-type,authorization'}});
   assert.equal(req.method(),'POST');const body=JSON.parse(req.postData()||'{}'),message=modelReply(body);if(publicProbe)for(const m of body.messages||[])if(m.role==='tool'&&m.name==='website_read_workspace')siteReads.push(m.content);
   return route.fulfill(json({choices:[{message}]}));
  });
  if(!publicProbe)await page.route('https://sutra-guide-hul.pages.dev/agents/**',async route=>{
   const u=new URL(route.request().url()),name=path.basename(u.pathname),file=name==='agent-manifest.json'?path.join(peer,'agent-manifest.json'):name==='checklist.network.json'?path.join(peer,'checklist.network.json'):null;
   if(!file)return route.abort();return route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:fs.readFileSync(file,'utf8')});
  });
  await page.goto(origin);const labs=page.locator('#engineering-labs');if(await labs.count()&&!(await labs.getAttribute('open')))await labs.locator(':scope > summary').click();
  await page.locator('#browser-agent-console').waitFor({state:'visible'});
  if(await page.locator('#bac-profile').count())await page.locator('#bac-profile').selectOption('conformance');await page.locator('#bac-provider').selectOption('custom');await page.locator('#bac-base').fill('https://model.example/v1');await page.locator('#bac-model').fill('fixture/model-v1');await page.locator('#bac-objective').fill('Use the guide peer to identify missing evidence.');await page.locator('#bac-peer').check();
  await page.locator('#bac-prepare').click();await page.waitForFunction(()=>document.querySelector('#bac-status')?.dataset.state==='ready');
  assert.equal(peerRequests.length,0,'preparation must not contact peer');
  await page.locator('#bac-run').click();
  const dialog=page.locator('#bac-peer-consent');await dialog.waitFor({state:'visible'});
  assert.match(await page.locator('#bac-peer-kind').innerText(),/manifest/i);assert.match(await page.locator('#bac-peer-resource').innerText(),/agent-manifest\.json$/);assert.equal(peerRequests.length,0,'manifest fetch must wait for its explicit approval');
  await page.locator('#bac-peer-allow').click();await page.waitForFunction(()=>window.performance.getEntriesByType('resource').some(e=>e.name.includes('sutra-guide.aafnaipatro.com/agents/agent-manifest.json'))||true);
  await page.locator('#bac-peer-consent').waitFor({state:'visible'});await page.waitForFunction(()=>document.querySelector('#bac-peer-kind')?.textContent.includes('graph'));
  assert.match(await page.locator('#bac-peer-resource').innerText(),/checklist\.network\.json$/);assert.equal(peerRequests.filter(x=>x.includes('agent-manifest.json')).length,1);assert.equal(peerRequests.filter(x=>x.includes('checklist.network.json')).length,0,'graph fetch must wait for a second approval');
  await page.locator('#bac-peer-allow').click();await page.waitForFunction(()=>document.querySelector('#bac-status')?.dataset.state==='completed');
  assert.equal(peerRequests.filter(x=>x.includes('agent-manifest.json')).length,1);assert.equal(peerRequests.filter(x=>x.includes('checklist.network.json')).length,1);assert.ok(modelRequests.length>=2);assert.deepEqual(errors,[]);
  const result=await page.locator('#bac-result').textContent();assert.match(result,/peer guidance remains unverified/i);assert.match(result,/peerArtifacts/);
  if(publicProbe){
   assert.ok(networkReads.length>0,'actual canonical published graph not fetched');assert.ok(siteReads.length>0,'actual website-state tool result not returned');
   assert.ok(siteReads.some(x=>String(x).includes('question')),'website-state result lacks question field');
   assert.ok(disallowed.every(x=>x.method==='GET'&&x.origin===origin&&x.path==='/api/status'),'unexpected attempted external/private traffic: '+JSON.stringify(disallowed));
   const report={schema:'sutra-public-pivot-readonly/v1',sourceCommit:expectedCommit,origin,observations,actualGraphGets:networkReads.length,websiteStateResults:siteReads.length,modelFixtureCalls:modelRequests.length,guideGets:peerRequests.length,providerRequests:0,authority:'NONE',qualification:'Actual production HTTPS static graph, CORS, browser-local website read and same-owner guide composition; all model calls intercepted by deterministic fixture, no provider invocation, no deployment.'};
   const out=path.resolve(__dirname,'../test-output');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'public-pivot-readonly.json'),JSON.stringify(report,null,2));console.log('PUBLIC_PIVOT_READONLY '+JSON.stringify(report));
  }
  console.log('PASS browser agent UI requires separate one-time approvals before peer manifest and graph GETs, then runs peer locally with caller-owned inference.');
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
