// Actual candidate UI and direct browser transport protocol fixture, not live inference.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const dist=path.resolve(__dirname,'../dist'),endpoint='https://model.example/v1/chat/completions',mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.wasm':'application/wasm'};
(async()=>{
 const server=http.createServer((req,res)=>{try{const p=new URL(req.url,'http://localhost').pathname,file=path.resolve(dist,p==='/'?'index.html':'.'+decodeURIComponent(p));if(!file.startsWith(dist+path.sep)||!fs.statSync(file).isFile())throw Error();res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(file));}catch{res.writeHead(404);res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({headless:true}),context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage();let mode='ok',posts=[],outside=[],errors=[];
 try{
  await page.route('**/*',async route=>{const req=route.request(),url=req.url();if(new URL(url).origin===origin)return route.continue();if(url!==endpoint||req.method()!=='POST'){outside.push(url);return route.abort();}
   const body=req.postDataJSON(),headers=await req.allHeaders();posts.push({body,authorized:headers.authorization==='Bearer TEST_ONLY_CANARY',cookie:headers.cookie??null});
   if(mode==='quota')return route.fulfill({status:429,contentType:'application/json',body:'{"error":"fixture quota"}'});
   if(mode==='network')return route.abort('failed');
   if(mode==='slow'){await new Promise(r=>setTimeout(r,1200));try{return await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({choices:[{message:{content:'LATE_CANARY'},finish_reason:'stop'}]})});}catch{return;}}
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({choices:[{message:{content:mode==='ok'?'OK':'Synthetic candidate'},finish_reason:'stop'}]})});
  });page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);const labs=page.locator('#engineering-labs');if(await labs.count()&&!(await labs.getAttribute('open')))await labs.locator(':scope > summary').click();
  const field=id=>page.locator('#bac-'+id),click=id=>field(id).click(),state=s=>page.waitForFunction(v=>document.querySelector('#bac-status').dataset.state===v,s);
  await field('provider').selectOption('custom');await field('base').fill('https://model.example/v1');await field('model').fill('fixture/model');
  const key=()=>field('key').fill('TEST_ONLY_CANARY');
  await key();await click('test-prepare');await state('ready');assert.equal(posts.length,0);assert.equal(await field('key').inputValue(),'');assert.match(await field('preview').textContent(),/Synthetic connectivity check/);assert.doesNotMatch(await field('preview').textContent(),/TEST_ONLY_CANARY/);
  await click('test-run');await state('completed');assert.equal(posts.length,1);assert.deepEqual(posts[0].body.messages,[{role:'user',content:'Reply with OK only.'}]);assert.equal(posts[0].body.max_tokens,32);assert.equal(await field('test-run').isDisabled(),true);
  await key();await click('test-prepare');await state('ready');await field('base').evaluate(el=>el.value='https://different.example/v1');await click('test-run');await state('refused');assert.equal(posts.length,1);assert.deepEqual(outside,[]);
  await field('base').fill('https://model.example/v1');
  mode='quota';await key();await click('test-prepare');await state('ready');await click('test-run');await state('refused');assert.match(await field('status').textContent(),/QUOTA/);assert.equal(posts.length,2);
  mode='network';await key();await click('test-prepare');await state('ready');await click('test-run');await state('refused');assert.match(await field('status').textContent(),/TRANSPORT/);assert.equal(posts.length,3);
  mode='slow';await key();await click('test-prepare');await state('ready');const dispatch=page.waitForRequest(r=>r.url()===endpoint);await click('test-run');await dispatch;await click('cancel');await state('refused');await page.waitForTimeout(1400);assert.doesNotMatch(await field('result').textContent(),/LATE_CANARY/);assert.equal(posts.length,4);
  mode='candidate';await key();await field('profile').selectOption('ordinary');await field('objective').fill('Explain a synthetic claim');await field('output-cap').fill('128');await click('prepare');await state('ready');assert.equal(posts.length,4);await click('run');await state('completed');assert.equal(posts.length,5);assert.equal(posts[4].body.max_tokens,128);assert.match(await field('result').textContent(),/ordinary/);
  // Provider refusal cannot contaminate the separate deterministic SDK.
  const core=await page.evaluate(async()=>{const api=await import('/knowledge-runtime.js'),graphText=JSON.stringify({schemaVersion:1,nodes:[{id:'a',kind:'input',value:'2',dimension:[0,0,0],basis:'Synthetic declaration'},{id:'b',kind:'input',value:'3',dimension:[0,0,0],basis:'Synthetic declaration'},{id:'c',kind:'derive',op:'add',args:['a','b']}]});return api.executeCore(JSON.stringify({profile:api.coreContract.profile,operation:'evaluate_graph',input:{graphText}}));});
  assert.equal(core.status,'completed');assert.equal(core.result.report.receipts.find(r=>r.id==='c').outcome.value,'5/1');assert.ok(posts.every(p=>p.authorized&&p.cookie===null));assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
  assert.doesNotMatch(await page.locator('body').innerText(),/TEST_ONLY_CANARY/);
  console.log('MODEL_CONNECTION_FIXTURE '+JSON.stringify({schema:'sutra-model-connection-fixture/v1',revision:JSON.parse(fs.readFileSync(path.join(dist,'build-info.json'))).sourceCommit,posts:posts.length,verified:['explicit test approval','synthetic payload only','stale approval refusal','quota refusal','network failure refusal','late cancellation fence','ordinary one-call result','deterministic core independent'],authority:'NONE',qualification:'Intercepted HTTP responses, no provider calls or external billing.'}));
 }finally{await context.close();await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
