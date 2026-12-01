// Actual Chromium mobile emulation + opt-in service-worker offline OCR.
// No remote model, peer or production route is contacted.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const dist=path.resolve(__dirname,'../dist');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.wasm':'application/wasm','.gz':'application/gzip','.png':'image/png'};
function server(){
 return http.createServer((req,res)=>{
  try{
   const url=new URL(req.url,'http://127.0.0.1');
   const file=path.resolve(dist,url.pathname==='/'?'index.html':'.'+decodeURIComponent(url.pathname));
   if(!file.startsWith(dist+path.sep)||!fs.statSync(file).isFile())throw Error('NOT_FOUND');
   res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
   res.end(fs.readFileSync(file));
  }catch{res.writeHead(404);res.end();}
 });
}
async function png(page,label){
 return Buffer.from(await page.evaluate(text=>{
  const c=document.createElement('canvas');c.width=1100;c.height=230;
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
  g.fillStyle='#000';g.font='bold 105px Arial';g.fillText(text,25,153);
  return c.toDataURL('image/png').split(',')[1];
 },label),'base64');
}
async function state(page,accepted=['completed','refused','failed'],limit=150000){
 await page.waitForFunction(states=>states.includes(document.getElementById('orb-ocr-status')?.dataset.state),accepted,{timeout:limit});
 return {state:await page.locator('#orb-ocr-status').getAttribute('data-state'),message:await page.locator('#orb-ocr-status').innerText()};
}
function observe(page,origin){
 const unknown=[],errors=[];
 page.on('request',req=>{if(new URL(req.url()).origin!==origin)unknown.push(req.url());});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',msg=>{if(msg.text().includes('OCR_LOCAL_DIAGNOSTIC'))errors.push(msg.text());});
 return {unknown,errors};
}
async function initPage(browser,origin,{mobile=false,sw=false}={}){
 const context=await browser.newContext({viewport:{width:mobile?390:1280,height:mobile?844:800},deviceScaleFactor:mobile?2:1,isMobile:mobile,hasTouch:mobile,serviceWorkers:sw?'allow':'block'});
 const page=await context.newPage(),monitor=observe(page,origin);
 await page.goto(origin,{waitUntil:'load'});await page.locator('#orb-ocr-file').waitFor({state:'attached'});
 return {context,page,monitor};
}
(async()=>{
 const httpServer=server();
 await new Promise(resolve=>httpServer.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+httpServer.address().port,report={schema:'sutra-browser-ocr-mobile-offline/v1',mobileEmulation:false,onlineRecognition:false,offlineRetry:false,offlineShell:false,cancellation:false,rapidReplacement:false,externalRequests:0,physicalMobileTest:false};
 const browser=await chromium.launch({headless:true});
 try{
  // True in-browser mobile/touch emulation, not physical smartphone evidence.
  {
   const {context,page,monitor}=await initPage(browser,origin,{mobile:true,sw:true});
   try{
    await page.evaluate(async()=>{await navigator.serviceWorker.register('./orbit-sw.js');await navigator.serviceWorker.ready;});
    await page.reload({waitUntil:'load'});
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    await page.locator('.orb-ocr > summary').tap();
    const bounds=await page.locator('.orb-ocr').boundingBox();
    assert.ok(bounds&&bounds.x>=-1&&bounds.x+bounds.width<=392,'OCR control exceeds mobile width');
    report.mobileEmulation=true;
    assert.equal(await page.evaluate(async()=>{const keys=(await caches.keys()).filter(k=>k.startsWith('sutra-orbit-static-v3:'));if(keys.length!==1)throw Error('Expected one pinned worker cache');const cache=await caches.open(keys[0]);return (await cache.keys()).filter(k=>k.url.includes('ocr-assets/')).length;}),0,'OCR assets unexpectedly prefetched');
    await page.locator('#orb-ocr-file').setInputFiles({name:'mobile.png',mimeType:'image/png',buffer:await png(page,'SUTRA OCR 123')});
    const first=await state(page);
    assert.equal(first.state,'completed',first.message);
    report.onlineRecognition=true;
    assert.equal(await page.locator('#review-staged').textContent(),'1 staged source(s) · 0 reviewed binding(s)');
    const firstText=await page.locator('#review-select-text').inputValue();
    assert.match(firstText,/SUTRA|OCR|123/i);
    const saved=await page.evaluate(async()=>{const keys=(await caches.keys()).filter(k=>k.startsWith('sutra-orbit-static-v3:'));if(keys.length!==1)throw Error('Expected one pinned worker cache');const cache=await caches.open(keys[0]);return (await cache.keys()).map(k=>new URL(k.url).pathname);});
    assert.ok(saved.some(x=>x.endsWith('/ocr-assets/v1/worker.min.js')),'OCR worker missing from opt-in offline cache');
    assert.ok(saved.some(x=>x.endsWith('/ocr-assets/v1/lang/eng.traineddata.gz')),'English model missing from offline cache');
    assert.ok(saved.some(x=>x.includes('/ocr-assets/v1/core/')&&x.endsWith('.wasm.js')),'OCR WASM loader not cached');
    await context.setOffline(true);
    await page.getByRole('button',{name:'Retry local OCR'}).click();
    const offline=await state(page);
    assert.equal(offline.state,'completed','Offline re-recognition failed: '+offline.message);
    assert.equal(await page.locator('#review-staged').textContent(),'1 staged source(s) · 0 reviewed binding(s)','Retry must be idempotent');
    report.offlineRetry=true;
    await page.goto(origin,{waitUntil:'load'});
    assert.match(await page.locator('body').innerText(),/offline/i,'Offline navigation must use existing shell, not fake recovered investigation');
    report.offlineShell=true;
    assert.deepEqual(monitor.unknown,[],'OCR/worker made external requests');
    assert.deepEqual(monitor.errors,[],'Unexpected mobile OCR browser exception');
    await context.setOffline(false);
   }finally{await context.close();}
  }
  // Cancellation is an operation fence: late engine output must not be admitted.
  {
   const {context,page,monitor}=await initPage(browser,origin);
   try{
    await page.locator('.orb-ocr > summary').click();
    await context.route('**/ocr-assets/v1/worker.min.js',async route=>{
     await new Promise(r=>setTimeout(r,1100));try{await route.continue();}catch{}
    });
    await page.locator('#orb-ocr-file').setInputFiles({name:'cancel.png',mimeType:'image/png',buffer:await png(page,'CANCEL 111')});
    await page.waitForFunction(()=>document.querySelector('#orb-ocr-status')?.dataset.state==='loading');
    await page.getByRole('button',{name:'Cancel OCR'}).click();
    assert.equal((await state(page,['cancelled'],10000)).state,'cancelled');
    await page.waitForTimeout(1300);
    assert.equal(await page.locator('#review-staged').textContent(),'0 staged source(s) · 0 reviewed binding(s)','Cancelled scan admitted evidence');
    report.cancellation=true;
    assert.deepEqual(monitor.unknown,[]);
   }finally{await context.close();}
  }
  // An in-flight old selection must not publish after an immediate replacement.
  {
   const {context,page,monitor}=await initPage(browser,origin);
   try{
    await page.locator('.orb-ocr > summary').click();
    let firstWorker=true;
    await context.route('**/ocr-assets/v1/worker.min.js',async route=>{
     if(firstWorker){firstWorker=false;await new Promise(r=>setTimeout(r,900));}
     try{await route.continue();}catch{}
    });
    const first=await png(page,'OLD 111'),next=await png(page,'NEW 222');
    await page.locator('#orb-ocr-file').setInputFiles({name:'old.png',mimeType:'image/png',buffer:first});
    await page.waitForFunction(()=>document.querySelector('#orb-ocr-status')?.dataset.state==='loading');
    await page.locator('#orb-ocr-file').setInputFiles({name:'new.png',mimeType:'image/png',buffer:next});
    const latest=await state(page,['completed','failed','refused'],150000);
    assert.equal(latest.state,'completed',latest.message);
    const text=await page.locator('#review-select-text').inputValue();
    assert.match(text,/NEW|222/);
    assert.doesNotMatch(text,/OLD|111/,'A previous image was admitted after replacement');
    assert.equal(await page.locator('#review-staged').textContent(),'1 staged source(s) · 0 reviewed binding(s)');
    report.rapidReplacement=true;
    assert.deepEqual(monitor.unknown,[]);
   }finally{await context.close();}
  }
  report.externalRequests=0;
  const out=path.resolve(__dirname,'../test-output');fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'ocr-mobile-offline.json'),JSON.stringify(report,null,2)+'\n');
  console.log('MATURITY_ADVERSE_CASES '+JSON.stringify(["offline_ocr","cancel_ocr","replaced_image"]));console.log('OCR_MOBILE_OFFLINE '+JSON.stringify(report));
 }finally{
  await browser.close();await new Promise(r=>httpServer.close(r));
 }
})().catch(e=>{console.error('OCR_MOBILE_OFFLINE_FAILED',e.stack??String(e));process.exitCode=1;});
