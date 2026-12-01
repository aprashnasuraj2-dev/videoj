const {createRequire}=require('node:module');
const path=require('node:path'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=createRequire(path.resolve(__dirname,'../package.json'))('playwright');
const dist=path.resolve(__dirname,'../dist');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.gz':'application/gzip','.pyz':'application/zip','.sha256':'text/plain','.txt':'text/plain'};
(async()=>{
 const server=http.createServer((req,res)=>{try{
  const pathname=new URL(req.url,'http://localhost').pathname,file=pathname==='/'?path.join(dist,'index.html'):path.resolve(dist,'.'+decodeURIComponent(pathname));
  if(!file.startsWith(dist+path.sep)||!fs.statSync(file).isFile())throw Error('missing');
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(file));
 }catch{res.writeHead(404);res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}});
  const external=[],errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(new URL(r.url()).origin!==origin)external.push(r.url());});
  await page.route('https://en.wikipedia.org/w/api.php*',async route=>{
   const u=new URL(route.request().url());
   assert.equal(u.searchParams.get('origin'),'*');assert.equal(route.request().headers().cookie,undefined);assert.equal(route.request().headers().authorization,undefined);
   if(u.searchParams.get('list')==='search')return route.fulfill({contentType:'application/json',body:JSON.stringify({query:{search:[{pageid:42,title:'Sutra',snippet:'A public <span>knowledge</span> article'}]}})});
   if(u.searchParams.get('prop')==='extracts|info')return route.fulfill({contentType:'application/json',body:JSON.stringify({query:{pages:[{pageid:42,title:'Sutra',fullurl:'https://en.wikipedia.org/wiki/Sutra',extract:'Sutra is a bounded browser-source fixture. It remains an unverified source claim.'}]}})});
   return route.abort();
  });
  await page.route('https://data.example.org/report',route=>route.fulfill({contentType:'text/html',body:'<html><body><p>Exact source fixture 42.</p><img src="https://unapproved.example.org/image"><iframe src="https://unapproved.example.org/frame"></iframe><link rel="stylesheet" href="https://unapproved.example.org/style"><script>throw 1</script></body></html>'}));
  await page.route('https://unapproved.example.org/**',route=>route.abort());
  await page.route('https://data.example.org/slow',async route=>{await new Promise(r=>setTimeout(r,1200));try{await route.fulfill({contentType:'text/plain',body:'Late unapproved result'});}catch{}});
  await page.goto(origin);await page.locator('#engineering-labs > summary').click();await page.locator('#orb-direct-web > summary').click();await page.waitForFunction(()=>document.querySelector('#orb-direct-web-status')?.textContent.includes('not deployed'));assert.equal(await page.locator('#orb-direct-web-auto').isDisabled(),true);assert.equal(await page.locator('#orb-direct-web-preview').isDisabled(),true);assert.match(await page.locator('#orb-direct-web').innerText(),/browser-only public web section below/i);await page.locator('#orb-browser-web').waitFor({state:'visible'});await page.locator('#orb-browser-web > summary').click();
  await page.locator('#orb-browser-web-mode').selectOption('search');await page.locator('#orb-browser-web-input').fill('sutra knowledge');
  await page.getByRole('button',{name:'Review exact browser contact'}).click();
  assert.equal(external.length,0,'preview must be zero-contact');
  assert.match(await page.locator('#orb-browser-web-contact').innerText(),/en\.wikipedia\.org/);assert.match(await page.locator('#orb-browser-web-contact').innerText(),/not general web/i);
  await page.locator('#orb-browser-web-approve').check();await page.getByRole('button',{name:'Approve and run once'}).click();
  await page.waitForFunction(()=>document.querySelector('#orb-browser-web-result')?.textContent.includes('Sutra'));
  assert.equal(external.length,1);assert.match(await page.locator('#orb-browser-web-result').innerText(),/Discovery results — not evidence/);
  await page.getByRole('button',{name:'Review retrieval of this page'}).click();
  assert.equal(external.length,1,'discovery must not imply read approval');
  assert.match(await page.locator('#orb-browser-web-contact').innerText(),/pageids=42/);
  await page.locator('#orb-browser-web-approve').check();await page.getByRole('button',{name:'Approve and run once'}).click();
  await page.waitForFunction(()=>document.querySelector('#orb-browser-web-result')?.textContent.includes('bounded browser-source fixture'));
  assert.equal(external.length,2);assert.match(await page.locator('#orb-browser-web-result').innerText(),/Browser-retrieved source — unverified/);
  assert.match(await page.locator('#orb-browser-web-result').innerText(),/sha256:[a-f0-9]{64}/);assert.deepEqual(errors,[]);
  await page.locator('#orb-browser-web-mode').selectOption('fetch');await page.locator('#orb-browser-web-input').fill('https://data.example.org/report');
  await page.getByRole('button',{name:'Review exact browser contact'}).click();assert.equal(external.length,2);
  await page.locator('#orb-browser-web-approve').check();await page.getByRole('button',{name:'Approve and run once'}).click();
  await page.waitForFunction(()=>document.querySelector('#orb-browser-web-result')?.textContent.includes('Exact source fixture 42.'));
  assert.equal(external.length,3,'HTML extraction must not trigger any unapproved subresource request');assert.equal(external[2],'https://data.example.org/report');assert.deepEqual(errors,[]);
  // Exact approval cannot be silently changed even without a DOM input event.
  await page.locator('#orb-browser-web-input').fill('https://data.example.org/report');await page.getByRole('button',{name:'Review exact browser contact'}).click();await page.locator('#orb-browser-web-approve').check();
  await page.locator('#orb-browser-web-input').evaluate(e=>{e.value='https://unapproved.example.org/changed';});await page.getByRole('button',{name:'Approve and run once'}).click();assert.match(await page.locator('#orb-browser-web-status').innerText(),/approval is stale/);assert.equal(external.length,3);
  await page.locator('#orb-browser-web-input').fill('https://data.example.org/slow');await page.getByRole('button',{name:'Review exact browser contact'}).click();await page.locator('#orb-browser-web-approve').check();
  const dispatched=page.waitForRequest(r=>r.url()==='https://data.example.org/slow');await page.getByRole('button',{name:'Approve and run once'}).click();await dispatched;await page.locator('#orb-browser-web-cancel').click();await page.waitForFunction(()=>document.querySelector('#orb-browser-web-status').textContent.includes('cancelled'));
  await page.waitForTimeout(1300);assert.equal(await page.locator('#orb-browser-web-export').isDisabled(),true);assert.doesNotMatch(await page.locator('#orb-browser-web-result').innerText(),/Late unapproved result/);assert.equal(external.length,4);assert.deepEqual(errors,[]);
  console.log('MATURITY_ADVERSE_CASES '+JSON.stringify(["absent_host_research","discovery_no_implicit_read","inert_html","stale_source_consent","cancel_late_source"]));console.log('PASS static Pages disables absent host research service, while browser-only web access requires exact approval, performs no credentialed contact, and labels retrieved text unverified.');
 }finally{await browser?.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
