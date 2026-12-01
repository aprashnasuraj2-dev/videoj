// Exact built worker plus controlled second-release mutation, actual Chromium.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const dist=path.resolve(__dirname,'../dist'),worker=fs.readFileSync(path.join(dist,'orbit-sw.js'),'utf8'),marker=/^const RELEASE=(.+); \/\/ BUILD_OFFLINE_PIN$/m,initial=JSON.parse(worker.match(marker)[1]);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const offline1=fs.readFileSync(path.join(dist,'offline.html')),offline2=Buffer.from('<!doctype html><h1>SUTRA offline release B</h1>');
const asset='assets/cache-probe-12345678.js',a=Buffer.from('release A bytes'),b=Buffer.from('release B bytes');
function variant(label,body,offline){const sourceCommit=label.repeat(40),files={'offline.html':{bytes:offline.length,sha256:sha(offline)},[asset]:{bytes:body.length,sha256:sha(body)}};const pin=sha(JSON.stringify({sourceCommit,files}));return {pin,script:worker.replace(marker,'const RELEASE='+JSON.stringify({sourceCommit,files,pin})+'; // BUILD_OFFLINE_PIN'),body,offline};}
const A=variant('a',a,offline1),B=variant('b',b,offline2);let active=A,serveCorrupt=false,requests=[];
const html='<!doctype html><h1>Online release fixture</h1>';
(async()=>{
 const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');requests.push([req.method,u.pathname,u.search]);const p=u.pathname;let body,type='text/plain';if(p==='/orbit-sw.js'){body=active.script;type='text/javascript';}else if(p==='/offline.html'){body=active.offline;type='text/html';}else if(p==='/'+asset){body=serveCorrupt?Buffer.from('corrupted bytes'):active.body;type='text/javascript';}else if(p==='/'){body=html;type='text/html';}else if(p==='/api/status'||p==='/build-info.json'){body=JSON.stringify({release:active.pin});type='application/json';}else{res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'});res.end(body);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({headless:true});
 const context=await browser.newContext({serviceWorkers:'allow'});let page=await context.newPage();
 const prefix='sutra-orbit-static-v3:'+encodeURIComponent('/')+':';
 const register=async()=>{await page.evaluate(async()=>{await navigator.serviceWorker.register('/orbit-sw.js',{updateViaCache:'none'});await navigator.serviceWorker.ready;});await page.reload();await page.waitForFunction(()=>!!navigator.serviceWorker.controller);};
 const read=async(url,options)=>page.evaluate(async([u,o])=>{try{return await (await fetch(u,o)).text();}catch{return 'REFUSED';}},[url,options??{}]);
 try{
  await page.goto(origin);assert.equal(await page.evaluate(async()=>{return (await navigator.serviceWorker.getRegistrations()).length;}),0);
  await page.evaluate(async()=>{await caches.open('unrelated-app');await caches.open('sutra-orbit-static-v3:%2Fsibling%2F:sentinel');});
  await register();assert.equal(await read('/'+asset),'release A bytes');
  assert.equal(await read('/api/status'),JSON.stringify({release:A.pin}));assert.equal(await read('/build-info.json'),JSON.stringify({release:A.pin}));
  assert.equal(await read('/'+asset+'?query=1'),'release A bytes');
  let keys=await page.evaluate(async name=>(await (await caches.open(name)).keys()).map(r=>new URL(r.url).pathname),prefix+A.pin);
  assert.deepEqual(keys.sort(),['/'+asset,'/offline.html'].sort());
  await page.evaluate(async([name,url])=>{await (await caches.open(name)).put(url,new Response('poisoned cache'));},[prefix+A.pin,'/'+asset]);
  assert.equal(await read('/'+asset),'release A bytes','corrupt cache must be replaced by pinned network bytes');
  await context.setOffline(true);assert.equal(await read('/'+asset),'release A bytes');assert.equal(await read('/api/status'),'REFUSED');assert.equal(await read('/build-info.json'),'REFUSED');
  await page.goto(origin);assert.match(await page.locator('body').innerText(),/SUTRA is offline/);await context.setOffline(false);await page.goto(origin);
  // Keep old client controlled while B installs. No skipWaiting/forced takeover.
  active=B;await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update();});
  await page.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration())?.waiting);
  assert.equal(await read('/'+asset),'release A bytes');
  await page.close();page=await context.newPage();await page.goto(origin);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await page.waitForFunction(async name=>(await caches.keys()).includes(name)&&!(await caches.keys()).some(k=>k.startsWith('sutra-orbit-static-v3:%2F:')&&k!==name),prefix+B.pin);
  assert.equal(await read('/'+asset),'release B bytes');assert.equal(await read('/build-info.json'),JSON.stringify({release:B.pin}));
  assert.deepEqual((await page.evaluate(()=>caches.keys())).sort(),[prefix+B.pin,'unrelated-app','sutra-orbit-static-v3:%2Fsibling%2F:sentinel'].sort());
  await page.evaluate(async([name,url])=>{await (await caches.open(name)).delete(url);},[prefix+B.pin,'/'+asset]);serveCorrupt=true;
  assert.equal(await read('/'+asset),'REFUSED','wrong network bytes must not be cached or executed');serveCorrupt=false;assert.equal(await read('/'+asset),'release B bytes');
  await context.setOffline(true);await page.goto(origin);assert.match(await page.locator('body').innerText(),/offline release B/);await context.setOffline(false);
  const report={schema:'sutra-release-switch/v1',candidateWorkerPin:initial.pin,revision:initial.sourceCommit,fixtureA:A.pin,fixtureB:B.pin,verified:['opt-in','exact allowlist','private and mutable metadata excluded','query excluded','cache poison recovery','offline exact assets','offline shell A','no forced activation','cache isolation','switch B','network tamper refusal','offline shell B'],scope:'Actual Chromium service-worker lifecycle using two controlled release manifests derived from the built worker; not an actual Cloudflare promotion or public CDN switch.'};
  const out=path.join(__dirname,'test-output');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'release-switch.json'),JSON.stringify(report,null,2));console.log('MATURITY_ADVERSE_CASES '+JSON.stringify(["cache_poison","offline_mutable_metadata","release_network_mismatch"]));console.log('RELEASE_SWITCH '+JSON.stringify(report));
 }finally{await context.close();await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
