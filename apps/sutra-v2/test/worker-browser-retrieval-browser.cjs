const {createRequire}=require('node:module');
const path=require('node:path'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=createRequire(path.resolve(__dirname,'../package.json'))('playwright');
const dist=path.resolve(__dirname,'../dist');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.gz':'application/gzip','.pyz':'application/zip','.sha256':'text/plain','.txt':'text/plain'};
const token='c'.repeat(64),pin='sha256:'+'d'.repeat(64),candidateUrl='https://www.example.org/article',query='worker discovery fixture';
(async()=>{
 const calls=[],server=http.createServer((req,res)=>{try{
  const u=new URL(req.url,'http://localhost');
  if(u.pathname==='/api/research/web/capabilities'){
   res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
   return res.end(JSON.stringify({schema:'sutra-web-access-capabilities/v1',actors:['user'],operations:['search','fetch'],searchBackends:['auto','crossref'],staticHttp:'fixed_provider_https_only',jsRendering:'browser_run_guarded',maxConcurrentOperations:2,pdfExtraction:'unavailable',executionMode:'synchronous_worker',fullTextFetch:true,generalWeb:false,authority:'NONE',retrievalSecurity:{publicHttpsOnly:true,exactHostnameGuardrails:true,crossOriginSubresources:false,callerJavascript:false,callerAuthentication:false,dnsIpPinning:false},researchBudget:{dailySessions:200,perClientDailySessions:20,maxConcurrentSessions:2,maxProviderFanout:3},sessionToken:token,qualification:'Only fixed public/scholarly discovery backends are configured; broad general-web search is not available. Guarded Browser Run exact-URL retrieval is enabled; retrieved text remains unverified and is not DNS/IP pinned like the Node research host.'}));
  }
  const collect=cb=>{let raw='';req.setEncoding('utf8');req.on('data',x=>raw+=x);req.on('end',()=>cb(JSON.parse(raw)));};
  if(u.pathname==='/api/research/web/auto/start'){
   assert.equal(req.method,'POST');assert.equal(req.headers['x-sutra-session'],token);
   return collect(body=>{calls.push({path:u.pathname,body});assert.deepEqual(body,{operation:'search',resource:query,backend:'auto',render:false});
    const report={schema:'sutra-web-access-result/v1',actor:'user',operation:'search',request:body,results:[{url:candidateUrl,title:'Discovered source fixture',provider:'crossref',rank:1,sourceFamily:'scholarly_metadata'}],documents:[],searchedBackends:['crossref'],providerFailures:[],qualification:'Fixed-provider discovery only. Returned URLs were not fetched, authenticated, or verified as evidence.',usage:{searches:1,documents:0,reservedBytes:262144,reservedCostMicros:1},metrics:{durationMs:4,reservedResponseBytes:262144,actualNetworkBytes:120,cacheStatus:'not_used',browserSubresourceBytesMeasured:false},retrievedAt:'2026-11-30T06:20:00.000Z',authority:'NONE'};
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({sessionId:'web_discovery',requestPin:pin,planPin:null,state:'closed',report,reportPin:pin}));
   });
  }
  if(u.pathname==='/api/research/web/preview'){
   assert.equal(req.method,'POST');assert.equal(req.headers['x-sutra-session'],token);
   return collect(body=>{calls.push({path:u.pathname,body});assert.deepEqual(body,{operation:'fetch',resource:candidateUrl,backend:null,render:true,discovery:{provider:'crossref',query,candidateUrl}});
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({schema:'sutra-web-access-preview/v1',actor:'user',request:body,planPin:pin,requestPin:pin,approvalId:'approval.fixture',expiresAt:Date.now()+60000,scope:{publicWeb:true,queryDisclosureAllowed:false,allowPrivateNetworks:false,allowAuthentication:false,allowExternalWrites:false,privateEvidenceDisclosureAllowed:false},budget:{maxSearches:0,maxDocuments:1,maxLinkDepth:0,maxDurationSeconds:12,maxDownloadBytes:4194304,maxRequests:64,maxExtractedChars:120000,maxCostMicros:0},disclosure:'Exact public HTTPS hostname and URL disclosed to a fresh Cloudflare Browser Run session with exact-host guardrails.',caveat:'Retrieved text remains unverified.',authority:'NONE'}));
   });
  }
  if(u.pathname==='/api/research/web/start'){
   assert.equal(req.method,'POST');assert.equal(req.headers['x-sutra-session'],token);
   return collect(body=>{calls.push({path:u.pathname,body});assert.equal(body.approvePublicContact,true);assert.equal(body.approveEstimatedCost,true);assert.equal(body.approvalId,'approval.fixture');
    const request={operation:'fetch',resource:candidateUrl,backend:null,render:true,discovery:{provider:'crossref',query,candidateUrl}};
    const report={schema:'sutra-web-access-result/v1',actor:'user',operation:'fetch',request,results:[],documents:[{id:'source_1',url:candidateUrl,finalUrl:candidateUrl,retrievedUrl:candidateUrl,mediaType:'text/html',text:'Rendered fixture source text.',textDigest:'sha256:'+'e'.repeat(64),fullTextDigest:'sha256:'+'e'.repeat(64),rawDigest:'sha256:'+'f'.repeat(64),rawDigestKind:'rendered_extraction_record',extractionTruncated:false,verificationStatus:'unverified_public_extraction',links:[],metadata:{title:'Fixture source'},parser:'browser-run-readable/v1',retrievedAt:'2026-11-30T06:30:00.000Z',retrievalMode:'cloudflare_browser_run',rendered:true,sourceBytes:2048,extractedTextDigest:'sha256:'+'e'.repeat(64),evidenceStatus:'RETRIEVED_UNVERIFIED',discoveryProvider:'crossref',discoveryQuery:query,candidateUrl,render:{status:'rendered_unverified',engine:'cloudflare_browser_run',secondNavigation:false,subresourceBytesMetered:true,requests:4,blockedRequests:2,egressPolicy:{mode:'browser_run_guardrails_exact_host',allowedDomains:['www.example.org'],dnsIpPinning:false},textTruncated:false}}],searchedBackends:[],providerFailures:[],qualification:'Actual rendered page text retrieved through an exact-host guarded Browser Run session. Extraction is unverified and is not evidence until explicit review/admission.',usage:{searches:0,documents:1,reservedBytes:4194304,reservedCostMicros:0},metrics:{durationMs:123,reservedResponseBytes:4194304,actualNetworkBytes:2048,cacheStatus:'not_used',browserSubresourceBytesMeasured:true},retrievedAt:'2026-11-30T06:30:00.000Z',authority:'NONE'};
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({sessionId:'web_fixture',requestPin:pin,planPin:pin,state:'closed',report,reportPin:pin}));
   });
  }
  const file=u.pathname==='/'?path.join(dist,'index.html'):path.resolve(dist,'.'+decodeURIComponent(u.pathname));
  if(!file.startsWith(dist+path.sep)||!fs.statSync(file).isFile())throw Error('missing');
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(file));
 }catch(error){res.writeHead(500,{'Content-Type':'text/plain'});res.end(String(error.stack||error));}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(new URL(r.url()).origin!==origin)external.push(r.url());});
  await page.goto(origin);await page.locator('#engineering-labs > summary').click();await page.locator('#orb-direct-web > summary').click();
  await page.waitForFunction(()=>document.querySelector('#orb-direct-web-status')?.textContent.includes('Guarded rendered exact-URL retrieval'));

  await page.locator('#orb-direct-web-mode').selectOption('search');await page.locator('#orb-direct-web-resource').fill(query);
  await page.getByRole('button',{name:'Run automatically — no repeated approvals'}).click();
  await page.waitForFunction(()=>document.querySelector('#orb-direct-web-result')?.textContent.includes('Discovered source fixture'));
  let result=await page.locator('#orb-direct-web-result').innerText();assert.match(result,/DISCOVERED/);assert.match(result,/source not read or verified/);
  await page.getByRole('button',{name:'Review retrieval of this source'}).click();

  await page.waitForFunction(()=>document.querySelector('#orb-direct-web-plan')?.textContent.includes('exact-host guardrails'));
  assert.equal(await page.locator('#orb-direct-web-mode').inputValue(),'fetch');assert.equal(await page.locator('#orb-direct-web-resource').inputValue(),candidateUrl);
  assert.equal(await page.locator('#orb-direct-web-render').isChecked(),true);assert.equal(await page.locator('#orb-direct-web-render').isDisabled(),true);
  assert.equal(await page.getByRole('button',{name:'Run automatically — no repeated approvals'}).isDisabled(),true,'guarded host retrieval must require exact review approval');
  const plan=await page.locator('#orb-direct-web-plan').innerText();assert.match(plan,/64 browser requests/);assert.match(plan,/No authentication, private network access, external writes or automatic claim verification/);

  await page.locator('#orb-direct-web-approve').check();await page.getByRole('button',{name:'Approve and run'}).click();
  await page.waitForFunction(()=>document.querySelector('#orb-direct-web-result')?.textContent.includes('Rendered fixture source text.'));
  result=await page.locator('#orb-direct-web-result').innerText();assert.match(result,/Public source — unverified/);assert.match(result,/RETRIEVED/);assert.match(result,/Discovery lineage: crossref/);assert.match(result,/worker discovery fixture/);assert.match(result,/rendered_unverified/);assert.match(result,/source remains unverified/);
  assert.match(await page.locator('#orb-direct-web-status').innerText(),/remains unverified until review/i);
  assert.deepEqual(calls.map(x=>x.path),['/api/research/web/auto/start','/api/research/web/preview','/api/research/web/start']);
  assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
  console.log('PASS discovery candidate -> exact retrieval review -> guarded Browser Run -> unverified rendered extraction preserves lineage and never auto-fetches.');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
