const {createRequire}=require('node:module');
const path=require('node:path'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=createRequire(path.resolve(__dirname,'../package.json'))('playwright');
const dist=path.resolve(__dirname,'../dist');
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.wasm':'application/wasm','.css':'text/css','.txt':'text/plain','.sha256':'text/plain'};
(async()=>{
 const server=http.createServer((req,res)=>{try{
  const pathname=new URL(req.url,'http://localhost').pathname,file=pathname==='/'?path.join(dist,'index.html'):path.resolve(dist,'.'+decodeURIComponent(pathname));
  if(!file.startsWith(dist+path.sep)||!fs.statSync(file).isFile())throw Error('missing');
  res.writeHead(200,{'Content-Type':types[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store','Access-Control-Allow-Origin':'*'});res.end(fs.readFileSync(file));
 }catch{res.writeHead(404);res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({headless:true});const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);
  const result=await page.evaluate(async()=>{
   const api=await import('./agents/knowledge-actions.js'),index=await (await fetch('./.well-known/sutra-knowledge.json')).json(),id=index.links.find(x=>x.domain==='finance')?.id;
   if(!id)throw Error('NO_FINANCE_LINK');
   const challenge=await api.challengePublicKnowledge({id}),revision=await api.previewPublicKnowledgeRevision({id});
   return {id,challenge,revision};
  });
  assert.equal(result.challenge.profile,'sutra-public-knowledge-challenge/v1');assert.equal(result.challenge.descriptorId,result.id);assert.equal(result.challenge.authority,'NONE');
  assert.ok(['DISTINGUISHING_SCENARIO_FOUND','NO_WITNESS_IN_SEARCHED_SCENARIOS','NO_ELIGIBLE_BINDING'].includes(result.challenge.result.status));
  assert.equal(result.revision.profile,'sutra-public-knowledge-revision-preview/v1');assert.equal(result.revision.authority,'NONE');
  assert.match(result.revision.result.parentDigest,/^sha256:[a-f0-9]{64}$/);assert.match(result.revision.result.childDigest,/^sha256:[a-f0-9]{64}$/);
  assert.notEqual(result.revision.result.parentDigest,result.revision.result.childDigest);
  await page.route('**/knowledge/*.investigation.json',async route=>{
   const file=path.join(dist,new URL(route.request().url()).pathname);const raw=fs.readFileSync(file,'utf8');await route.fulfill({contentType:'application/json',body:raw+' '});
  });
  const refusal=await page.evaluate(async id=>{try{const api=await import('./agents/knowledge-actions.js');await api.challengePublicKnowledge({id});return 'accepted';}catch(e){return String(e?.message||e);}},result.id);
  assert.match(refusal,/PUBLIC_KNOWLEDGE_PIN_MISMATCH/);
  // An isolated consumer origin imports the same built Core without the flagship.
  const consumer=http.createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><title>Neutral consumer fixture</title>');});
  await new Promise(r=>consumer.listen(0,'127.0.0.1',r));
  try{
   const other=await browser.newPage();await other.goto('http://127.0.0.1:'+consumer.address().port);
   const receipt=await other.evaluate(async origin=>{
    const {executeCore,coreContract}=await import(origin+'/knowledge-runtime.js');
    const graphText=JSON.stringify({schemaVersion:1,nodes:[{id:'a',kind:'input',value:'7',dimension:[0,0,0],basis:'consumer fixture'}]});
    const call=(operation,input)=>executeCore(JSON.stringify({profile:coreContract.profile,operation,input}));
    const a=await call('evaluate_graph',{graphText}),b=await call('replay_graph',{graphText,reportText:a.result.reportText});
    const api=await import(origin+'/agents/knowledge-actions.js'),requestText=JSON.stringify({profile:coreContract.profile,operation:'evaluate_graph',input:{graphText}});
    return {a,b,viaAction:await api.executePublicCore({requestText}),noWorkspace:!document.querySelector('#sutra-orbit')};
   },origin);
   assert.equal(receipt.a.status,'completed');assert.equal(receipt.b.result,true);assert.deepEqual(receipt.viaAction,receipt.a);assert.equal(receipt.noWorkspace,true);await other.close();
  }finally{await new Promise(r=>consumer.close(r));}
  await page.locator('#pivot-journey-start').click();
  await page.waitForFunction(()=>document.querySelector('#pivot-journey-result').textContent.includes('10.83'));
  await page.locator('#pivot-journey-adjust').click();
  await page.waitForFunction(()=>document.querySelector('#pivot-journey-result').textContent.includes('-4.50'));
  await page.locator('#pivot-journey-replay').click();
  await page.waitForFunction(()=>document.querySelector('#pivot-journey-status').textContent.includes('replay matched'));
  assert.deepEqual(errors,[]);
  console.log('PASS public knowledge bridge operations challenge exact pinned artifacts, preview exact-parent revision impact, and refuse digest drift without workspace state.');
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
