const {createRequire}=require('node:module');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=createRequire(path.resolve(__dirname,'../package.json'))('playwright');

const production=process.env.SUTRA_PUBLIC_URL||'https://sutra-c70.pages.dev';
const baseline=process.env.SUTRA_BASELINE_URL||'https://83ccd5ba.sutra-c70.pages.dev';
const expected=process.env.SUTRA_EXPECTED_DEPLOYED_SHA||'a7000ace191c2e364ceee3e461c08f59da2aa4ce';
const outFile=process.env.SUTRA_PUBLIC_RESEARCH_EVIDENCE||path.resolve(__dirname,'../test-output/public-research-production.json');

(async()=>{
 let browser;
 try{
  browser=await chromium.launch({headless:true});

  const baselineContext=await browser.newContext({serviceWorkers:'block'});
  const baselinePage=await baselineContext.newPage();
  const baselineResponse=await baselinePage.request.get(baseline+'/api/research/web/capabilities',{headers:{Origin:baseline},maxRedirects:0});
  const baselineText=await baselineResponse.text();
  const baselineFinalUrl=baselineResponse.url();
  await baselineContext.close();

  const context=await browser.newContext({serviceWorkers:'block'});
  const page=await context.newPage({viewport:{width:390,height:844}});
  const consoleErrors=[],apiResponses=[],apiRequests=[];
  page.on('pageerror',e=>consoleErrors.push(e.message));
  page.on('request',r=>{
   const u=new URL(r.url());
   if(u.origin===production&&u.pathname.startsWith('/api/research/web/')){
    const h=r.headers();apiRequests.push({method:r.method(),path:u.pathname,authorization:!!h.authorization,cookie:!!h.cookie,session:h['x-sutra-session']?'present':'absent'});
   }
  });
  page.on('response',async r=>{
   const u=new URL(r.url());
   if(u.origin===production&&u.pathname.startsWith('/api/research/web/')){
    let body=null;try{body=await r.json();}catch{}
    apiResponses.push({method:r.request().method(),path:u.pathname,status:r.status(),body});
   }
  });

  await page.goto(production,{waitUntil:'domcontentloaded'});
  const buildInfo=await page.evaluate(async()=>{
   const r=await fetch('/build-info.json',{cache:'no-store'});if(!r.ok)throw Error('BUILD_INFO_'+r.status);return r.json();
  });
  assert.equal(buildInfo.sourceCommit,expected,'public build does not match intended V3 candidate');

  await page.locator('#engineering-labs > summary').click();
  await page.locator('#orb-direct-web > summary').click();
  await page.waitForFunction(()=>/fixed public\/scholarly discovery providers/i.test(document.querySelector('#orb-direct-web-status')?.textContent||''),null,{timeout:15000});
  assert.equal(await page.locator('#orb-direct-web-mode').inputValue(),'search');
  assert.equal(await page.locator('#orb-direct-web-mode option[value="fetch"]').evaluate(el=>el.disabled),true);

  const capEvent=apiResponses.find(x=>x.path==='/api/research/web/capabilities'&&x.status===200);
  assert.ok(capEvent?.body,'capabilities response missing');
  const cap=capEvent.body;
  assert.equal(cap.generalWeb,false);
  assert.deepEqual(cap.researchBudget,{dailySessions:200,perClientDailySessions:20,maxConcurrentSessions:2,maxProviderFanout:3});
  assert.ok(cap.searchBackends.includes('wikipedia'));assert.ok(!cap.searchBackends.includes('brave'));assert.ok(!cap.searchBackends.includes('tavily'));

  const providerDiagnostics=await page.evaluate(async ({token,providers})=>{
   const rows=[];
   for(const provider of providers){
    const r=await fetch('/api/research/web/auto/start',{method:'POST',headers:{'Content-Type':'application/json','X-Sutra-Session':token},body:JSON.stringify({operation:'search',resource:'machine learning',backend:provider,render:false})});
    let body=null;try{body=await r.json();}catch{}
    rows.push({provider,status:r.status,body});
   }
   return rows;
  },{token:cap.sessionToken,providers:['wikipedia','crossref','europepmc','semanticscholar','arxiv','openalex']});
  const healthy=providerDiagnostics.find(x=>x.status===200&&Array.isArray(x.body?.report?.results)&&x.body.report.results.length>0);
  fs.mkdirSync(path.dirname(outFile),{recursive:true});
  fs.writeFileSync(outFile,JSON.stringify({schema:'sutra-v3-public-research-diagnostic/v1',observedAt:new Date().toISOString(),production,deployment:{expectedSourceCommit:expected,buildInfo},capability:{generalWeb:cap.generalWeb,searchBackends:cap.searchBackends,researchBudget:cap.researchBudget},providerDiagnostics:providerDiagnostics.map(x=>({provider:x.provider,status:x.status,error:x.body?.error??null,resultCount:x.body?.report?.results?.length??0,providerFailures:x.body?.report?.providerFailures??[]})),authority:'NONE'},null,2)+'\\n');
  assert.ok(healthy,'no zero-key Worker research provider completed successfully');

  const liveProvider=healthy.provider;
  await page.locator('#orb-direct-web-backend').selectOption(liveProvider);
  await page.locator('#orb-direct-web-resource').fill('machine learning');
  await page.getByRole('button',{name:'Run automatically — no repeated approvals'}).click();
  await page.waitForFunction(provider=>document.querySelector('#orb-direct-web-result')?.textContent.includes('Discovered via '+provider),liveProvider,{timeout:20000});

  const runEvent=apiResponses.findLast(x=>x.path==='/api/research/web/auto/start'&&x.status===200);
  assert.ok(runEvent?.body?.report,'terminal research report missing');
  const report=runEvent.body.report;
  assert.equal(runEvent.body.state,'closed');assert.equal(report.operation,'search');assert.equal(report.authority,'NONE');
  assert.deepEqual(report.searchedBackends,[liveProvider]);assert.equal(report.usage.searches,1);
  assert.ok(report.metrics.actualNetworkBytes>0,'provider response bytes were not measured');
  assert.ok(Array.isArray(report.results)&&report.results.length>0,'provider returned no discovery rows');
  for(const row of report.results){assert.equal(row.provider,liveProvider);assert.match(row.url,/^https:\/\//);}
  assert.equal(apiRequests.some(x=>x.authorization),false,'browser sent Authorization to same-origin research ingress');

  const wrongSession=await page.evaluate(async()=>{
   const r=await fetch('/api/research/web/auto/start',{method:'POST',headers:{'Content-Type':'application/json','X-Sutra-Session':'0'.repeat(64)},body:JSON.stringify({operation:'search',resource:'must not run',backend:'wikipedia',render:false})});
   let body=null;try{body=await r.json();}catch{}return {status:r.status,body};
  });
  assert.equal(wrongSession.status,403);

  const unsupportedFetch=await page.evaluate(async token=>{
   const r=await fetch('/api/research/web/auto/start',{method:'POST',headers:{'Content-Type':'application/json','X-Sutra-Session':token},body:JSON.stringify({operation:'fetch',resource:'https://example.com/',backend:'auto',render:false})});
   let body=null;try{body=await r.json();}catch{}return {status:r.status,body};
  },cap.sessionToken);
  assert.equal(unsupportedFetch.status,400);

  const resultText=await page.locator('#orb-direct-web-result').innerText();
  assert.match(resultText,/Search results — discovery only/);
  assert.match(resultText,/source not read or verified/);
  assert.deepEqual(consoleErrors,[]);

  const evidence={
   schema:'sutra-v3-public-research-acceptance/v1',
   observedAt:new Date().toISOString(),
   production,
   deployment:{expectedSourceCommit:expected,buildInfo},
   rollbackBaseline:{url:baseline,capabilitiesStatus:baselineResponse.status(),finalUrl:baselineFinalUrl,contentType:baselineResponse.headers()['content-type']||null,bodyPrefix:baselineText.slice(0,120),qualification:'Deployment hostname is diagnostic only; project-level Pages Function/binding configuration may affect API behavior across deployment hostnames. Rollback authority is the Cloudflare deployment ID plus project configuration.'},
   capability:{generalWeb:cap.generalWeb,searchBackends:cap.searchBackends,researchBudget:cap.researchBudget,executionMode:cap.executionMode,fullTextFetch:cap.fullTextFetch,qualification:cap.qualification},
   liveSearch:{
    request:{backend:liveProvider,query:'machine learning'},
    state:runEvent.body.state,
    requestPin:runEvent.body.requestPin,
    reportPin:runEvent.body.reportPin,
    searchedBackends:report.searchedBackends,
    providerFailures:report.providerFailures,
    usage:report.usage,
    metrics:report.metrics,
    qualification:report.qualification,
    results:report.results.map(({url,title,provider,rank,sourceFamily,publisher,publicationYear,doi})=>({url,title,provider,rank,sourceFamily,publisher,publicationYear,doi}))
   },
   providerDiagnostics:providerDiagnostics.map(x=>({provider:x.provider,status:x.status,error:x.body?.error??null,resultCount:x.body?.report?.results?.length??0,providerFailures:x.body?.report?.providerFailures??[]})),
   negativeControls:{wrongSession,unsupportedFetch},
   browser:{apiRequests,consoleErrors,resultContainsDiscoveryOnly:/Search results — discovery only/.test(resultText)},
   authority:'NONE',
   qualification:'PUBLIC_HTTPS browser evidence for bounded fixed-provider discovery. It does not establish broad general-web search because Brave/Tavily are not configured, and it does not treat discovered URLs as retrieved evidence.'
  };
  fs.mkdirSync(path.dirname(outFile),{recursive:true});fs.writeFileSync(outFile,JSON.stringify(evidence,null,2)+'\n');
  console.log(JSON.stringify({status:'PASS',sourceCommit:buildInfo.sourceCommit,provider:liveProvider,results:report.results.length,providerFailures:report.providerFailures.length,diagnostics:providerDiagnostics.map(x=>({provider:x.provider,status:x.status,resultCount:x.body?.report?.results?.length??0})),quota:cap.researchBudget,baselineStatus:baselineResponse.status(),baselineFinalUrl,evidence:outFile}));
  await context.close();
 }finally{await browser?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
