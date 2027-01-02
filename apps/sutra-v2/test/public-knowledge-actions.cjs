const {createRequire}=require('node:module');
const path=require('node:path'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=createRequire(path.resolve(__dirname,'../package.json'))('playwright');
const dist=path.resolve(__dirname,'../dist');
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.css':'text/css','.txt':'text/plain','.sha256':'text/plain'};
(async()=>{
 const server=http.createServer((req,res)=>{try{
  const pathname=new URL(req.url,'http://localhost').pathname,file=pathname==='/'?path.join(dist,'index.html'):path.resolve(dist,'.'+decodeURIComponent(pathname));
  if(!file.startsWith(dist+path.sep)||!fs.statSync(file).isFile())throw Error('missing');
  const headers={'Content-Type':types[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store'};if(pathname.startsWith('/assets/')||pathname==='/knowledge-runtime.js'||pathname==='/sutra-core-contract.json')headers['Access-Control-Allow-Origin']='*';res.writeHead(200,headers);res.end(fs.readFileSync(file));
 }catch{res.writeHead(404);res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({headless:true});const page=await browser.newPage({acceptDownloads:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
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
  await page.locator('#pivot-journey-start').click();
  await page.waitForFunction(()=>document.querySelector('#pivot-journey-result').textContent.includes('10.83'));
  assert.match(await page.locator('#pivot-journey-observations').innerText(),/Exact frontier/);
  await page.locator('#pivot-journey-adjust').click();
  await page.waitForFunction(()=>document.querySelector('#pivot-journey-result').textContent.includes('-4.50'));
  await page.locator('#pivot-journey-replay').click();
  await page.waitForFunction(()=>document.querySelector('#pivot-journey-status').textContent.includes('replay matched'));
  // Compare actual computed alternative worlds and adjustable common weights.
  assert.match(await page.locator('#pivot-journey-comparison').innerText(),/10\.50/);
  const original=JSON.parse(await page.locator('#pivot-journey-artifact').inputValue());
  await page.locator('#pivot-journey-mix').fill('25');
  await page.locator('#pivot-journey-scenario').selectOption('improvement');
  await page.locator('#pivot-journey-adjust').click();
  await page.waitForFunction(()=>document.querySelector('#pivot-journey-result').textContent.includes('10.75'));
  assert.match(await page.locator('#pivot-journey-comparison').innerText(),/-4\.25/);
  assert.match(await page.locator('#pivot-journey-impact summary').innerText(),/Receipt dependencies/);
  const selected=await page.locator('#pivot-journey-artifact').inputValue();
  const downloadPromise=page.waitForEvent('download');await page.locator('#pivot-journey-download').click();
  const download=await downloadPromise;assert.deepEqual(JSON.parse(fs.readFileSync(await download.path(),'utf8')),{schema:'sutra-local-proof/v1',...JSON.parse(selected)});
  const originalPromise=page.waitForEvent('download');await page.locator('#pivot-journey-original').click();
  const baselineArtifact=JSON.parse(fs.readFileSync(await (await originalPromise).path(),'utf8'));
  assert.equal(JSON.parse(baselineArtifact.graphText).nodes.some(x=>x.id==='urban_weight'),false);
  await page.locator('#pivot-journey-import').setInputFiles({name:'valid.json',mimeType:'application/json',buffer:fs.readFileSync(await download.path())});
  await page.locator('#pivot-journey-import-verify').click();
  await page.waitForFunction(()=>document.querySelector('#pivot-journey-import-status').textContent.includes('replay matched'));
  const tampered=JSON.parse(selected);const report=JSON.parse(tampered.reportText);report.graphDigest='sha256:'+'0'.repeat(64);tampered.reportText=JSON.stringify(report);
  await page.locator('#pivot-journey-import').setInputFiles({name:'tampered.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(tampered))});
  await page.locator('#pivot-journey-import-verify').click();
  await page.waitForFunction(()=>document.querySelector('#pivot-journey-import-status').textContent.includes('Import refused'));
  assert.equal(await page.locator('#pivot-journey-artifact').inputValue(),selected);
  await page.locator('#pivot-journey-mix').fill('101');await page.locator('#pivot-journey-adjust').click();
  await page.waitForFunction(()=>document.querySelector('#pivot-journey-status').textContent.includes('refused'));
  assert.equal(await page.locator('#pivot-journey-artifact').inputValue(),selected);
  await page.locator('#pivot-journey-mix').fill('50');await page.locator('#pivot-journey-scenario').selectOption('reversal');await page.locator('#pivot-journey-adjust').click();
  await page.waitForFunction(()=>document.querySelector('#pivot-journey-result').textContent.includes('-4.50'));
  const artifact=JSON.parse(await page.locator('#pivot-journey-artifact').inputValue());
  assert.deepEqual(artifact,original);
  // Test reflow with actual populated table and controls, not just empty homepage.
  for(const width of [320,360,768,1440]){
   await page.setViewportSize({width,height:900});
   const size=await page.locator('#pivot-journey').evaluate(el=>({client:el.clientWidth,scroll:el.scrollWidth}));
   assert.ok(size.scroll<=size.client+1,'guided comparison overflow at '+width);
  }
  const screenshots=path.resolve(__dirname,'../test-output');fs.mkdirSync(screenshots,{recursive:true});
  for(const width of [320,360,768,1440]){
   await page.setViewportSize({width,height:900});await page.locator('#pivot-journey-result').scrollIntoViewIfNeeded();
   await page.screenshot({path:path.join(screenshots,'orbit-pivot-journey-'+width+'.png')});
  }
  await page.locator('#pivot-core-explorer > summary').click();
  const familyCases=new Map(),familyOperations=new Map([['compile_reviewed_pathway','Understand'],['challenge_claim','Challenge'],['plan_observations','Acquire'],['evaluate_graph','Compute'],['fork_investigation','Revise'],['replay_graph','Replay']]);
  for(const operation of await page.locator('#pivot-core-operation option').evaluateAll(options=>options.map(o=>o.value))){
   await page.locator('#pivot-core-operation').selectOption(operation);
   await page.locator('#pivot-core-load').click();
   await page.waitForFunction(()=>document.querySelector('#pivot-core-status').textContent.includes('request ready'));
   await page.locator('#pivot-core-run').click();
   await page.waitForFunction(()=>document.querySelector('#pivot-core-status').textContent.startsWith('Completed'));
   const result=JSON.parse(await page.locator('#pivot-core-response').inputValue());
   assert.equal(result.operation,operation);assert.equal(result.authority,'NONE');
   if(familyOperations.has(operation)){
    const requestText=await page.locator('#pivot-core-request').inputValue(),requestBytes=Buffer.byteLength(requestText),responseBytes=Buffer.byteLength(JSON.stringify(result));
    assert.ok(requestBytes<=12000,operation+' exceeds bridge request budget');assert.ok(responseBytes<=48000,operation+' exceeds bridge response budget');
    familyCases.set(familyOperations.get(operation),{operation,requestText,result,requestBytes,responseBytes});
   }
   if(operation==='evaluate_graph')assert.equal(result.result.report.receipts.find(r=>r.id==='converted_value').outcome.value,'3/2');
   if(operation==='replay_graph')assert.equal(result.result,true);
  }
  await page.locator('#pivot-reference-education').click();await page.waitForFunction(()=>document.querySelector('#pivot-reference-result').textContent.includes('Exact replay matched'));assert.match(await page.locator('#pivot-reference-result').innerText(),/3\/2 m/);
  await page.locator('#pivot-reference-research').click();await page.waitForFunction(()=>document.querySelector('#pivot-reference-result').textContent.includes('Both pinned versions replayed'));
  assert.match(await page.locator('#pivot-reference-result').innerText(),/AGREEMENT_ON_SUPPLIED_CONDITIONAL_OUTCOMES → DIVERGENT_CONDITIONAL_OUTCOMES/);
  await page.locator('#pivot-core-request').fill('{"profile":"wrong"}');
  assert.equal(await page.locator('#pivot-core-response').inputValue(),'');
  await page.locator('#pivot-core-run').click();await page.waitForFunction(()=>document.querySelector('#pivot-core-status').textContent.startsWith('Refused'));
  assert.equal(JSON.parse(await page.locator('#pivot-core-response').inputValue()).authority,'NONE');
  for(const width of [320,360,768,1440]){
   await page.setViewportSize({width,height:900});
   const size=await page.locator('#pivot-core-explorer').evaluate(el=>({client:el.clientWidth,scroll:el.scrollWidth}));
   assert.ok(size.scroll<=size.client+1,'developer console overflow at '+width);
   await page.locator('#pivot-core-operation').scrollIntoViewIfNeeded();
   await page.screenshot({path:path.join(screenshots,'orbit-pivot-developer-'+width+'.png')});
  }
  // An isolated consumer imports the published module and replays actual exported bytes.
  const consumer=http.createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><title>Neutral consumer fixture</title>');});
  await new Promise(r=>consumer.listen(0,'127.0.0.1',r));
  try{
   const other=await browser.newPage();await other.goto('http://127.0.0.1:'+consumer.address().port);
   assert.equal(familyCases.size,6);
   const families=[...familyCases.entries()].map(([family,c])=>({family,...c}));
   const receipt=await other.evaluate(async ({origin,artifact,families})=>{
    const {executeCore,coreContract}=await import(origin+'/knowledge-runtime.js');
    const {graphText,reportText}=artifact;
    const call=(operation,input)=>executeCore(JSON.stringify({profile:coreContract.profile,operation,input}));
    const a=await call('evaluate_graph',{graphText}),b=await call('replay_graph',{graphText,reportText});
    const results=[];for(const c of families)results.push({family:c.family,result:await executeCore(c.requestText)});
    return {a,b,results,noWorkspace:!document.querySelector('#sutra-orbit')};
   },{origin,artifact,families});
   assert.equal(receipt.a.status,'completed');assert.equal(receipt.b.result,true);assert.equal(receipt.a.result.reportText,artifact.reportText);assert.equal(receipt.noWorkspace,true);
   // Actual cross-origin bridge handshake; no import of private action module into caller.
   assert.deepEqual(receipt.results,families.map(c=>({family:c.family,result:c.result})));
   const bridged=await other.evaluate(async ({origin,graphText,families})=>{
    const frame=document.createElement('iframe'),protocol='nsdeploy-actions-v1';
    const port=await new Promise((resolve,reject)=>{
     const timeout=setTimeout(()=>reject(Error('Bridge readiness timeout')),10000);
     function ready(event){if(event.origin!==origin||event.source!==frame.contentWindow||event.data?.protocol!==protocol||event.data?.type!=='ready')return;clearTimeout(timeout);removeEventListener('message',ready);const channel=new MessageChannel();frame.contentWindow.postMessage({protocol,type:'connect'},origin,[channel.port2]);resolve(channel.port1);}
     addEventListener('message',ready);frame.src=origin+'/agents/bridge/action-bridge.html';document.body.append(frame);
    });
    let id=0;
    const call=data=>new Promise((resolve,reject)=>{const key=++id;const timeout=setTimeout(()=>reject(Error('Bridge call timeout')),10000);port.onmessage=event=>{if(event.data?.id===key){clearTimeout(timeout);resolve(event.data);}};port.postMessage({...data,id:key});});
    try{const catalog=await call({type:'catalog'}),requestText=JSON.stringify({profile:'sutra-core/v1',operation:'evaluate_graph',input:{graphText}});
     const evaluated=await call({type:'execute',name:'execute_core',requestId:'core-1',args:{requestText}});
     const invalid=await call({type:'execute',name:'execute_core',requestId:'core-2',args:{requestText:'{"invalid":true}'}});
     const results=[];
     // Same exact browser-produced requests, through the declared read-only action.
     for(const c of families){const response=await call({type:'execute',name:'execute_core',requestId:'family-'+c.family,args:{requestText:c.requestText}});results.push({family:c.family,response});}
     return {catalog,evaluated,invalid,results};
    }finally{port.close();frame.remove();}
   },{origin,graphText:artifact.graphText,families});
   assert.ok(bridged.catalog.ok);assert.ok(bridged.catalog.value.some(x=>x.name==='execute_core'&&x.effect==='read'));assert.ok(!bridged.catalog.value.some(x=>x.name==='read_workspace'));assert.ok(bridged.evaluated.ok);assert.deepEqual(bridged.evaluated.value,receipt.a);assert.equal(bridged.invalid.value.status,'refused');
   for(const [i,c] of families.entries()){const b=bridged.results[i];assert.equal(b.family,c.family);assert.equal(b.response.ok,true,c.family+' '+JSON.stringify(b.response));assert.deepEqual(b.response.value,c.result,c.family);}
   fs.writeFileSync(path.join(screenshots,'orbit-pivot-core-family-parity.json'),JSON.stringify({families:families.map(c=>({family:c.family,operation:c.operation,requestBytes:c.requestBytes,responseBytes:c.responseBytes,workspaceSdkBridgeEqual:true})),noWorkspace:receipt.noWorkspace,qualification:'Two loopback origins, exact same declared inputs, local Core execution and read-only action transport; not independent deployment or provider adoption.'},null,2));
   // Two actual independently addressed fixture publishers; no route mocking.
   const {coreObservationFiles}=await import('../../../tools/sutra-knowledge-publisher/core-observation.mjs');
   const publishers=[];
   try{
    for(const alternate of [false,true]){
     const files=await coreObservationFiles({alternate}),requests=[];
     const host=http.createServer((req,res)=>{requests.push({path:req.url,method:req.method,authorization:req.headers.authorization??null,cookie:req.headers.cookie??null,referer:req.headers.referer??null});const body=files[req.url];if(req.method!=='GET'||!body){res.writeHead(404);res.end();return;}res.writeHead(200,{'Content-Type':'application/json','Access-Control-Allow-Origin':'*','Cache-Control':'no-store'});res.end(body);});
     await new Promise(r=>host.listen(0,'127.0.0.1',r));publishers.push({host,requests,url:'http://127.0.0.1:'+host.address().port+'/agents/agent-manifest.json'});
    }
    const urls=publishers.map(p=>p.url);
    const neutral=await other.evaluate(async ({origin,urls,graphText})=>{
     const {inspectCoreProvider,createComputationalCapsule,createComputationalRevisionHost,verifyComputationalCapsule,executeCore}=await import(origin+'/knowledge-runtime.js');
     const approvals=[],results=[];let current=await createComputationalCapsule(JSON.stringify({kind:'exact_graph',graphText}));
     for(const url of urls){
      const p=await inspectCoreProvider({manifestUrl:url,decide:c=>{approvals.push(c.resource);return 'allow';}});
      const observation=await p.readObservation('grouped_breakdown','support-resolution/synthetic/v1');
      // Independent caller builds its own simple claim from admitted counts.
      const nodes=[...observation.inputs,{id:'urban_before',kind:'derive',op:'div',args:['bu_ok','bu_total']},{id:'urban_after',kind:'derive',op:'div',args:['au_ok','au_total']},{id:'difference',kind:'derive',op:'sub',args:['urban_after','urban_before']}];
      const next=JSON.stringify({schemaVersion:1,nodes}),h=createComputationalRevisionHost({currentPin:()=>current.expectedDigest,decide:()=> 'allow'});
      const preview=await h.preview(current.capsuleText,current.expectedDigest,JSON.stringify({kind:'correct',graphText:next}));
      const previous=current;current=h.apply(await h.approve(preview));
      const v=await verifyComputationalCapsule(current.capsuleText,current.expectedDigest);
      const r=await executeCore(JSON.stringify({profile:'sutra-core/v1',operation:'evaluate_graph',input:{graphText:next}}));
      results.push({observation,previous,current,verified:v.status,graph:next,report:r.result.reportText,value:r.result.report.receipts.find(x=>x.id==='difference').outcome.value});p.revoke();
     }
     return {approvals,results,noWorkspace:!document.querySelector('#sutra-orbit')};
    },{origin,urls,graphText:baselineArtifact.graphText});
    assert.equal(neutral.noWorkspace,true);assert.equal(neutral.approvals.length,6);assert.deepEqual(neutral.results.map(r=>r.value),['-1/20','1/10']);assert.ok(neutral.results.every(r=>r.verified==='VERIFIED'));
    const dialogs=[];page.on('dialog',async d=>{dialogs.push(d.message());await d.accept();});
    await page.locator('#pivot-journey-start').click();await page.waitForFunction(()=>document.querySelector('#pivot-journey-status').textContent.includes('aggregate improvement'));
    await page.locator('#pivot-provider > summary').click();
    const before=await page.locator('#pivot-journey-artifact').inputValue();
    for(const [i,url] of urls.entries()){
     await page.locator('#pivot-provider-url').fill(url);await page.locator('#pivot-provider-inspect').click();
     await page.waitForFunction(()=>document.querySelector('#pivot-provider-status').textContent.includes('Compatible provider inspected'));
     const prior=await page.locator('#pivot-journey-artifact').inputValue();
     await page.locator('#pivot-provider-fetch').click();await page.waitForFunction(()=>document.querySelector('#pivot-provider-status').textContent.includes('correction preview ready'));
     assert.equal(await page.locator('#pivot-journey-artifact').inputValue(),prior);assert.equal(await page.locator('#pivot-provider-adopt').isDisabled(),true);
     await page.locator('#pivot-provider-approve').check();await page.locator('#pivot-provider-adopt').click();
     await page.waitForFunction(()=>document.querySelector('#pivot-provider-status').textContent.includes('Approved child capsule'));
     assert.match(await page.locator('#pivot-journey-result').innerText(),i===0?/-4\.50/:/10\.50/);
    }
    const getDownload=async id=>{const p=page.waitForEvent('download');await page.locator(id).click();return fs.readFileSync(await (await p).path(),'utf8');};
    const capsuleText=await getDownload('#pivot-provider-capsule'),pin=(await getDownload('#pivot-provider-pin')).trim(),records=JSON.parse(await getDownload('#pivot-provider-receipts'));
    const {verifyComputationalCapsule}=await import('../../../packages/sutra-knowledge/proof-capsule.js');
    const verified=await verifyComputationalCapsule(capsuleText,pin);assert.equal(verified.status,'VERIFIED');assert.equal(records.length,2);assert.equal(records[1].childDigest,pin);assert.equal(records[0].childDigest,records[1].parentDigest);assert.equal(verified.parentDigest,records[1].parentDigest);
    const original=JSON.parse(before),after=JSON.parse(await page.locator('#pivot-journey-artifact').inputValue());
    const cases=[{id:'original',graph:original.graphText,report:original.reportText,expected:true},{id:'corrected',graph:after.graphText,report:after.reportText,expected:true},{id:'stale',graph:after.graphText,report:original.reportText,expected:false},...neutral.results.map((r,i)=>({id:'neutral_'+i,graph:r.graph,report:r.report,expected:true}))];
    for(const [i,r] of records.entries()){const source=await verifyComputationalCapsule(r.observation.capsuleText,r.observation.resourceDigest);assert.equal(source.status,'VERIFIED');assert.equal(source.state.kind,'exact_graph');}
    const bundle=path.join(screenshots,'orbit-pivot-observation-replay.json');fs.writeFileSync(bundle,JSON.stringify({cases}));
    const independent=JSON.parse(require('node:child_process').execFileSync('python3',[path.resolve(__dirname,'../../../packages/sutra-knowledge/reference/verify.py'),bundle],{encoding:'utf8'}));assert.equal(independent.cases.length,5);
    assert.ok(publishers.every(p=>p.requests.length===6&&p.requests.every(r=>r.method==='GET'&&!r.authorization&&!r.cookie&&!r.referer)));
    assert.equal(dialogs.filter(x=>x.includes('credentialless GET')).length,6);
    fs.writeFileSync(path.join(screenshots,'orbit-pivot-observation-receipts.json'),JSON.stringify({records,neutral:neutral.results,independent,requests:publishers.map(p=>p.requests),qualification:'Actual distinct loopback origins, same-owner synthetic fixture, no independent deployment/adoption.'},null,2));
    console.log('PIVOT_PROVIDER_BROWSER_PASS '+JSON.stringify({origins:urls,approvals:6,neutral:neutral.results.map(r=>r.value),independent:independent.cases,requests:publishers.map(p=>p.requests.length)}));
   }finally{await Promise.all(publishers.map(p=>new Promise(r=>p.host.close(r))));}
   await other.close();
  }finally{await new Promise(r=>consumer.close(r));}
  assert.deepEqual(errors,[]);
  console.log('PASS public knowledge bridge operations challenge exact pinned artifacts, preview exact-parent revision impact, and refuse digest drift without workspace state.');
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
