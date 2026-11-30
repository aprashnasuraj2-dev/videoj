const {createRequire}=require('node:module');
const path=require('node:path'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=createRequire(path.resolve(__dirname,'../package.json'))('playwright');
const dist=path.resolve(__dirname,'../dist');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.gz':'application/gzip','.pyz':'application/zip','.sha256':'text/plain','.txt':'text/plain'};
const token='a'.repeat(64),pin='sha256:'+'b'.repeat(64);
(async()=>{
 const apiCalls=[],server=http.createServer((req,res)=>{try{
  const u=new URL(req.url,'http://localhost');
  if(u.pathname==='/api/research/web/capabilities'){
   assert.equal(req.method,'GET');apiCalls.push({path:u.pathname,method:req.method});
   res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
   return res.end(JSON.stringify({schema:'sutra-web-access-capabilities/v1',actors:['user'],operations:['search'],searchBackends:['auto','wikipedia'],staticHttp:'fixed_provider_https_only',jsRendering:'unavailable',maxConcurrentOperations:2,pdfExtraction:'unavailable',executionMode:'synchronous_worker',fullTextFetch:false,generalWeb:false,authority:'NONE',researchBudget:{dailySessions:100,perClientDailySessions:10,maxConcurrentSessions:2,maxProviderFanout:3},sessionToken:token,qualification:'Only fixed public/scholarly discovery backends are configured; broad general-web search is not available.'}));
  }
  if(u.pathname==='/api/research/web/auto/start'){
   assert.equal(req.method,'POST');assert.equal(req.headers['x-sutra-session'],token);assert.match(req.headers['content-type']??'',/^application\/json/);
   let raw='';req.setEncoding('utf8');req.on('data',chunk=>raw+=chunk);req.on('end',()=>{
    const body=JSON.parse(raw);assert.deepEqual(body,{operation:'search',resource:'worker research fixture',backend:'auto',render:false});apiCalls.push({path:u.pathname,method:req.method,body});
    const report={schema:'sutra-web-access-result/v1',actor:'user',operation:'search',request:body,results:[{url:'https://en.wikipedia.org/wiki/Sutra',title:'Worker research fixture',provider:'wikipedia',rank:1,sourceFamily:'encyclopedia'}],documents:[],searchedBackends:['wikipedia'],providerFailures:[],qualification:'Fixed-provider discovery only. Returned URLs were not fetched, authenticated, or verified as evidence.',usage:{searches:1,documents:0,reservedBytes:262144,reservedCostMicros:1},metrics:{durationMs:4,reservedResponseBytes:262144,actualNetworkBytes:120,cacheStatus:'not_used',browserSubresourceBytesMeasured:false},retrievedAt:'2026-11-30T04:00:00.000Z',authority:'NONE'};
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({sessionId:'web_00000000-0000-4000-8000-000000000111',requestPin:pin,planPin:null,state:'closed',report,reportPin:pin}));
   });return;
  }
  if(u.pathname.startsWith('/api/research/web/')){apiCalls.push({path:u.pathname,method:req.method});res.writeHead(500,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'UNEXPECTED_API_CALL'}));}
  const file=u.pathname==='/'?path.join(dist,'index.html'):path.resolve(dist,'.'+decodeURIComponent(u.pathname));
  if(!file.startsWith(dist+path.sep)||!fs.statSync(file).isFile())throw Error('missing');
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(file));
 }catch(error){res.writeHead(404,{'Content-Type':'text/plain'});res.end('missing');}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(new URL(r.url()).origin!==origin)external.push(r.url());});
  await page.goto(origin);await page.locator('#engineering-labs > summary').click();await page.locator('#orb-direct-web > summary').click();
  await page.waitForFunction(()=>document.querySelector('#orb-direct-web-status')?.textContent.includes('fixed public/scholarly'));
  assert.equal(await page.locator('#orb-direct-web-mode').inputValue(),'search');
  assert.equal(await page.locator('#orb-direct-web-mode option[value="fetch"]').evaluate(el=>el.disabled),true);
  assert.match(await page.locator('#orb-direct-web-status').innerText(),/Broad general-web search is not configured/i);
  await page.locator('#orb-direct-web-resource').fill('worker research fixture');
  await page.getByRole('button',{name:'Run automatically — no repeated approvals'}).click();
  await page.waitForFunction(()=>document.querySelector('#orb-direct-web-result')?.textContent.includes('Worker research fixture'));
  const result=await page.locator('#orb-direct-web-result').innerText();
  assert.match(result,/Search results — discovery only/);assert.match(result,/DISCOVERED · via wikipedia/);assert.match(result,/source not read or verified/);
  assert.equal(apiCalls.filter(x=>x.path==='/api/research/web/capabilities').length>=1,true);
  assert.equal(apiCalls.filter(x=>x.path==='/api/research/web/auto/start').length,1);
  assert.equal(apiCalls.some(x=>x.path.includes('/status')),false,'synchronous terminal Worker result must not trigger host-session polling');
  assert.deepEqual(external,[],'fixture proves browser contract without unrelated external contact');assert.deepEqual(errors,[]);
  console.log('PASS search-only Worker capability disables host fetch, renders synchronous discovery terminal result, and does not poll stateful host status.');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
