// Real built Chromium OCR integration. No provider, external domain or SUTRA host calls.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
(async()=>{
 const dist=path.resolve(__dirname,'../dist'),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.wasm':'application/wasm','.gz':'application/gzip','.png':'image/png'};
 const server=http.createServer((req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost'),name=path.resolve(dist,url.pathname==='/'?'index.html':'.'+decodeURIComponent(url.pathname));
   if(!name.startsWith(dist+path.sep)||!fs.statSync(name).isFile())throw Error('REFUSED_PATH');
   res.writeHead(200,{'content-type':mime[path.extname(name)]||'application/octet-stream','access-control-allow-origin':'none'});
   res.end(fs.readFileSync(name));
  }catch{res.writeHead(404);res.end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({headless:true});
 try{
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}}),page=await context.newPage();
  const calls=[],external=[],errors=[],diag=[],failedRequests=[],badResponses=[];
  page.on('console',msg=>{if(msg.text().includes('OCR_LOCAL_DIAGNOSTIC'))diag.push(msg.text());});
  page.on('requestfailed',req=>failedRequests.push({url:req.url(),failure:req.failure()}));
  page.on('response',res=>{if(res.status()>=400)badResponses.push({url:res.url(),status:res.status()});});
  page.on('request',req=>{const url=new URL(req.url());calls.push(url.pathname);if(url.origin!==origin)external.push(req.url());});
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto(origin);
  await page.locator('#orb-autonomous-objective').waitFor();
  assert.equal(await page.locator('#orb-ocr-file').count(),1);
  assert.equal(await page.locator('.orb-ocr').getAttribute('open'),null);
  assert.equal(calls.some(x=>x.includes('/ocr-assets/')),false,'No OCR engine at initial load');
  await page.locator('.orb-ocr > summary').click();
  assert.equal(await page.locator('#orb-ocr-file').count(),1);
  const png=Buffer.from(await page.evaluate(()=>{
   const canvas=document.createElement('canvas');canvas.width=1100;canvas.height=230;
   const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,1100,230);
   ctx.fillStyle='black';ctx.font='bold 105px Arial';ctx.fillText('SUTRA OCR 123',35,155);
   return canvas.toDataURL('image/png').split(',')[1];
  }),'base64');
  await page.locator('#orb-ocr-file').setInputFiles({name:'sutra-question.png',mimeType:'image/png',buffer:png});
  await page.waitForFunction(()=>['completed','failed','refused'].includes(document.querySelector('#orb-ocr-status')?.dataset.state),null,{timeout:150000});
  const status=await page.locator('#orb-ocr-status').innerText();
  if((await page.locator('#orb-ocr-status').getAttribute('data-state'))!=='completed')
   console.error('OCR_BROWSER_FAIL_DIAGNOSTICS',JSON.stringify({status,diag,failedRequests,badResponses,ocrRequests:calls.filter(x=>x.includes('/ocr-assets/'))}));
  assert.equal(await page.locator('#orb-ocr-status').getAttribute('data-state'),'completed',status);
  const result=await page.locator('#orb-ocr-text').inputValue();
  assert.match(result,/SUTRA|OCR|123/i,'Actual pinned Tesseract returned text from a real image');
  assert.ok(calls.some(x=>x.includes('/ocr-assets/v1/worker.min.js')),'Worker loads automatically only after image selection');
  assert.ok(calls.some(x=>x.includes('/ocr-assets/v1/lang/eng.traineddata.gz')),'Same-origin language model requested');
  const objective=await page.locator('#orb-autonomous-objective').inputValue();
  assert.match(objective,/Investigate the question and evidence in my uploaded image/);
  assert.notEqual(objective,result,'Untrusted OCR text must not become a privileged question/instruction');
  assert.equal(await page.locator('#review-question').inputValue(),objective,'Neutral image objective populated without another click');
  assert.equal(await page.locator('#review-staged').textContent(),'1 staged source(s) · 0 reviewed binding(s)','Source was atomically admitted as unverified text');
  const id=await page.locator('#review-source-pick').inputValue();
  assert.match(id,/^ocr_[a-f0-9]{32}$/);
  assert.equal(await page.locator('#review-select-text').inputValue(),result,'Existing source workspace owns OCR text');
  assert.equal(await page.locator('#review-source-id').inputValue(),'','No manual evidence form staging');
  assert.equal(await page.locator('#review-lineage').inputValue(),'','No manual lineage entry');
  assert.equal(await page.locator('#review-source-text').inputValue(),'','No human Add Source action needed');
  assert.equal(await page.locator('#orb-ocr-text').getAttribute('readonly'),'','Transcript is an automatic read-only diagnostic');
  assert.equal(await page.locator('#orb-ocr-status').getAttribute('data-state'),'completed','No human review gate');
  assert.equal(external.length,0,'No image, source text, OCR assets or secrets sent to any external host');
  assert.equal(calls.some(x=>x.startsWith('/api/')),false,'OCR ingestion made no host or provider API calls');
  // The normal browser-agent action must automatically select the OCR-backed
  // evidence graph without the user clicking Prepare selected evidence.
  await page.locator('#orb-autonomous-browser-prepare').click();
  await page.waitForFunction(()=>['refused','previewed'].includes(document.querySelector('#orb-autonomous-status')?.dataset.state),null,{timeout:10000});
  assert.ok(calls.some(x=>x==='/agents/reviewed-investigation.network.json'),'Agent route selected local OCR evidence automatically');
  assert.ok(!calls.some(x=>x.startsWith('/api/v1')),'No publisher model invoked without external approval');
  assert.deepEqual(errors,[]);
  await context.close();
  console.log(JSON.stringify({status:'passed',ocrAssetRequests:calls.filter(x=>x.includes('/ocr-assets/')).length,recognitionContainsExpectedText:true,questionAutomatic:true,evidenceAutomatic:true,externalCalls:0}));
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
