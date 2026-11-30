const {createRequire}=require('node:module');
const path=require('node:path'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=createRequire(path.resolve(__dirname,'../package.json'))('playwright');
const dist=path.resolve(__dirname,'../dist');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.gz':'application/gzip','.pyz':'application/zip','.sha256':'text/plain','.txt':'text/plain'};
const token='c'.repeat(64),pin='sha256:'+'d'.repeat(64),candidateUrl='https://www.example.org/app',query='static fallback fixture';
(async()=>{
 const calls=[];let previewCount=0,startCount=0;
 const server=http.createServer((req,res)=>{try{
  const u=new URL(req.url,'http://localhost');
  const json=(value,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
  if(u.pathname==='/api/research/web/capabilities')return json({schema:'sutra-web-access-capabilities/v1',actors:['user'],operations:['search','fetch'],searchBackends:['auto','crossref'],staticHttp:'worker_public_fetch_guarded',jsRendering:'browser_run_guarded',maxConcurrentOperations:2,pdfExtraction:'unavailable',executionMode:'synchronous_worker',fullTextFetch:true,generalWeb:false,authority:'NONE',retrievalSecurity:{publicHttpsOnly:true,workerPublicInternetBoundary:true,exactHostnameGuardrails:true,crossOriginSubresources:false,callerJavascript:false,callerAuthentication:false,dnsIpPinning:false},researchBudget:{dailySessions:200,perClientDailySessions:20,maxConcurrentSessions:2,maxProviderFanout:3},staticRetrievalBudget:{maxNetworkBytes:851968,maxBodyBytes:786432,maxRobotsBytes:65536,maxRedirects:2,maxDurationSeconds:8},browserBudget:{dailyRetrievals:20,perClientDailyRetrievals:3,maxConcurrentRetrievals:1,minStartIntervalMs:20000,maxScriptSeconds:12},sessionToken:token,qualification:'Fixed discovery plus approved static retrieval and optional rendered fallback.'});
  const collect=cb=>{let raw='';req.setEncoding('utf8');req.on('data',x=>raw+=x);req.on('end',()=>cb(JSON.parse(raw)));};
  if(u.pathname==='/api/research/web/auto/start')return collect(body=>{
   calls.push({path:u.pathname,body});assert.deepEqual(body,{operation:'search',resource:query,backend:'auto',render:false});
   const report={schema:'sutra-web-access-result/v1',actor:'user',operation:'search',request:body,results:[{url:candidateUrl,title:'JavaScript-heavy candidate',provider:'crossref',rank:1,sourceFamily:'scholarly_metadata'}],documents:[],searchedBackends:['crossref'],providerFailures:[],qualification:'Discovery only',usage:{searches:1,documents:0,reservedBytes:1,reservedCostMicros:0},metrics:{durationMs:1,reservedResponseBytes:1,actualNetworkBytes:1,cacheStatus:'not_used',browserSubresourceBytesMeasured:false},retrievedAt:'2026-11-30T07:30:00.000Z',authority:'NONE'};
   json({sessionId:'search',requestPin:pin,planPin:null,state:'closed',report,reportPin:pin});
  });
  if(u.pathname==='/api/research/web/preview')return collect(body=>{
   previewCount++;calls.push({path:u.pathname,body});
   const expected={operation:'fetch',resource:candidateUrl,backend:null,render:previewCount===2,discovery:{provider:'crossref',query,candidateUrl}};
   assert.deepEqual(body,expected);
   json({schema:'sutra-web-access-preview/v1',actor:'user',request:body,planPin:pin,requestPin:pin,approvalId:'approval.'+previewCount,expiresAt:Date.now()+60000,scope:{publicWeb:true,queryDisclosureAllowed:false,allowPrivateNetworks:false,allowAuthentication:false,allowExternalWrites:false,privateEvidenceDisclosureAllowed:false},budget:body.render?{maxSearches:0,maxDocuments:1,maxDurationSeconds:12,maxDownloadBytes:4194304,maxRequests:64}:{maxSearches:0,maxDocuments:1,maxDurationSeconds:8,maxDownloadBytes:851968,maxDocumentBytes:786432,maxRobotsBytes:65536,maxRedirects:2},disclosure:body.render?'Exact public HTTPS hostname and URL disclosed to Browser Run.':'Approved public HTTPS hostname is contacted first for /robots.txt and then for the exact source URL through Worker fetch.',caveat:body.render?'Rendered retrieval remains unverified.':'Static retrieval executes no page JavaScript.',authority:'NONE'});
  });
  if(u.pathname==='/api/research/web/start')return collect(body=>{
   startCount++;calls.push({path:u.pathname,body});assert.equal(body.approvePublicContact,true);assert.equal(body.approveEstimatedCost,true);
   if(startCount===1){assert.equal(body.approvalId,'approval.1');return json({error:'STATIC_EXTRACTION'},502);}
   assert.equal(body.approvalId,'approval.2');
   const request={operation:'fetch',resource:candidateUrl,backend:null,render:true,discovery:{provider:'crossref',query,candidateUrl}};
   const report={schema:'sutra-web-access-result/v1',actor:'user',operation:'fetch',request,results:[],documents:[{id:'source_1',url:candidateUrl,finalUrl:candidateUrl,retrievedUrl:candidateUrl,mediaType:'text/html',text:'Rendered fallback source text.',textDigest:'sha256:'+'e'.repeat(64),fullTextDigest:'sha256:'+'e'.repeat(64),rawDigest:'sha256:'+'f'.repeat(64),rawDigestKind:'rendered_extraction_record',extractionTruncated:false,verificationStatus:'unverified_public_extraction',links:[],metadata:{title:'Rendered fallback'},parser:'browser-run-readable/v1',retrievedAt:'2026-11-30T07:31:00.000Z',retrievalMode:'cloudflare_browser_run',rendered:true,sourceBytes:2048,extractedTextDigest:'sha256:'+'e'.repeat(64),evidenceStatus:'RETRIEVED_UNVERIFIED',discoveryProvider:'crossref',discoveryQuery:query,candidateUrl,render:{status:'rendered_unverified',engine:'cloudflare_browser_run',secondNavigation:false,subresourceBytesMetered:true,requests:5,blockedRequests:3,egressPolicy:{mode:'browser_run_guardrails_exact_host',allowedDomains:['www.example.org'],dnsIpPinning:false},textTruncated:false}}],searchedBackends:[],providerFailures:[],qualification:'Rendered fallback retrieved, still unverified.',usage:{searches:0,documents:1,reservedBytes:4194304,reservedCostMicros:0},metrics:{durationMs:100,reservedResponseBytes:4194304,actualNetworkBytes:2048,cacheStatus:'not_used',browserSubresourceBytesMeasured:true},retrievedAt:'2026-11-30T07:31:00.000Z',authority:'NONE'};
   json({sessionId:'rendered',requestPin:pin,planPin:pin,state:'closed',report,reportPin:pin});
  });
  const file=u.pathname==='/'?path.join(dist,'index.html'):path.resolve(dist,'.'+decodeURIComponent(u.pathname));
  if(!file.startsWith(dist+path.sep)||!fs.statSync(file).isFile())throw Error('missing');
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(file));
 }catch(error){res.writeHead(500,{'Content-Type':'text/plain'});res.end(String(error.stack||error));}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(new URL(r.url()).origin!==origin)external.push(r.url());});
  await page.goto(origin);await page.locator('#engineering-labs > summary').click();await page.locator('#orb-direct-web > summary').click();
  await page.waitForFunction(()=>document.querySelector('#orb-direct-web-status')?.textContent.includes('Bounded exact public-URL retrieval'));

  await page.locator('#orb-direct-web-mode').selectOption('search');await page.locator('#orb-direct-web-resource').fill(query);await page.getByRole('button',{name:'Run automatically — no repeated approvals'}).click();
  await page.waitForFunction(()=>document.querySelector('#orb-direct-web-result')?.textContent.includes('JavaScript-heavy candidate'));
  await page.getByRole('button',{name:'Review retrieval of this source'}).click();
  await page.waitForFunction(()=>document.querySelector('#orb-direct-web-plan')?.textContent.includes('Worker fetch'));
  assert.equal(await page.locator('#orb-direct-web-render').isChecked(),false,'static retrieval must be preferred');
  assert.equal(await page.getByRole('button',{name:'Run automatically — no repeated approvals'}).isDisabled(),true,'fetch must not bypass review');
  await page.locator('#orb-direct-web-approve').check();await page.getByRole('button',{name:'Approve and run'}).click();
  await page.waitForFunction(()=>document.querySelector('#orb-direct-web-status')?.textContent.includes('Static retrieval failed: STATIC_EXTRACTION'));
  assert.match(await page.locator('#orb-direct-web-status').innerText(),/not evidence/i);
  await page.getByRole('button',{name:'Review rendered fallback'}).click();
  await page.waitForFunction(()=>document.querySelector('#orb-direct-web-plan')?.textContent.includes('Browser Run'));
  assert.equal(await page.locator('#orb-direct-web-render').isChecked(),true);
  assert.equal(startCount,1,'rendered browser session must not start before its own approval');
  await page.locator('#orb-direct-web-approve').check();await page.getByRole('button',{name:'Approve and run'}).click();
  await page.waitForFunction(()=>document.querySelector('#orb-direct-web-result')?.textContent.includes('Rendered fallback source text.'));
  const result=await page.locator('#orb-direct-web-result').innerText();assert.match(result,/RETRIEVED/);assert.match(result,/rendered_unverified/);assert.match(result,/Discovery lineage: crossref/);
  assert.deepEqual(calls.map(x=>x.path),['/api/research/web/auto/start','/api/research/web/preview','/api/research/web/start','/api/research/web/preview','/api/research/web/start']);
  assert.equal(previewCount,2);assert.equal(startCount,2);assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
  console.log('PASS static retrieval is preferred; failure stays non-evidence and rendered fallback requires a second preview + approval.');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
