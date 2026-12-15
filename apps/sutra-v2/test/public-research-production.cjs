// Minimal live provider acceptance; no credentials in caller, source, or logs.
// The original clean-browser Crossref-only baseline remains available explicitly.
if(process.env.SUTRA_PROVIDER_SMOKE==='1'){
 const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
 const origin=process.env.SUTRA_PUBLIC_URL||'https://sutra-agentic-web.pages.dev';
 const expected=process.env.SUTRA_EXPECTED_DEPLOYED_SHA||'a7000ace191c2e364ceee3e461c08f59da2aa4ce';
 const output=process.env.SUTRA_PUBLIC_RESEARCH_EVIDENCE||path.resolve(__dirname,'../test-output/public-research-production.json');
 const receipt={schema:'sutra-live-provider-smoke/v1',observedAt:new Date().toISOString(),origin,expectedSourceCommit:expected,authority:'NONE',tests:{}};
 const req=(p,opts={})=>fetch(origin+p,{...opts,headers:{Origin:origin,...opts.headers},redirect:'error',signal:AbortSignal.timeout(45000)});
 async function check(name,fn){try{receipt.tests[name]={status:'PASS',...await fn()};}catch(e){receipt.tests[name]={status:'FAIL',reason:String(e.message).slice(0,180)};}}
 (async()=>{
  await check('source',async()=>{const r=await req('/build-info.json');assert.equal(r.status,200);const x=await r.json();assert.equal(x.sourceCommit,expected);return {sourceCommit:x.sourceCommit};});
  let cap;
  await check('capabilities',async()=>{const r=await req('/api/research/web/capabilities');assert.equal(r.status,200);cap=await r.json();assert.equal(cap.generalWeb,true);assert.ok(cap.searchBackends.includes('tavily'));assert.ok(cap.searchBackends.includes('crossref'));return {generalWeb:cap.generalWeb,backends:cap.searchBackends,budget:cap.researchBudget};});
  for(const backend of ['tavily','crossref'])await check(backend,async()=>{
   assert.ok(cap?.sessionToken,'capabilities unavailable');
   const r=await req('/api/research/web/auto/start',{method:'POST',headers:{'Content-Type':'application/json','X-Sutra-Session':cap.sessionToken},body:JSON.stringify({operation:'search',resource:'machine learning',backend,render:false})});
   assert.equal(r.status,200,'search HTTP '+r.status);const x=await r.json(),report=x.report;
   assert.equal(x.state,'closed');assert.ok(report);assert.deepEqual(report.searchedBackends,[backend]);assert.deepEqual(report.providerFailures,[],'provider failures: '+JSON.stringify(report.providerFailures));assert.ok(report.results.length>0);assert.ok(report.results.every(y=>y.provider===backend&&/^https:\/\//.test(y.url)));assert.deepEqual(report.documents,[]);assert.equal(report.authority,'NONE');return {results:report.results.length,bytes:report.metrics.actualNetworkBytes,discoveryOnly:true};
  });
  await check('wrong_session',async()=>{const r=await req('/api/research/web/auto/start',{method:'POST',headers:{'Content-Type':'application/json','X-Sutra-Session':'0'.repeat(64)},body:JSON.stringify({operation:'search',resource:'must not run',backend:'tavily',render:false})});assert.equal(r.status,403);return {http:r.status};});
  if(process.env.SUTRA_SKIP_LLM==='1'){
   await check('inference_disabled',async()=>{const r=await req('/api/status');assert.equal(r.status,200);const x=await r.json();assert.equal(x.inference,'disabled');return {inference:'disabled',liveModelTest:'not run'};});
  }else{
  let status;
  await check('inference_status',async()=>{const r=await req('/api/status');assert.equal(r.status,200);status=await r.json();assert.equal(status.inference,'configured');assert.equal(status.provider,'gemini');assert.equal(status.model,'gemini-3.5-flash-lite');return {provider:status.provider,model:status.model};});
  await check('gemini',async()=>{assert.ok(status?.model);const r=await req('/api/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:status.model,messages:[{role:'user',content:'Reply with only the word SUTRA.'}],stream:true})});assert.equal(r.status,200,'inference HTTP '+r.status);assert.match(r.headers.get('content-type')||'',/^text\/event-stream/i);const body=await r.text();assert.match(body,/data: \[DONE\]/,'missing terminal event');assert.ok(!body.includes('"error"'),'stream error');const frames=body.split('\n').filter(l=>l.startsWith('data: {')).map(l=>JSON.parse(l.slice(6)));const answer=frames.flatMap(f=>f.choices||[]).map(c=>c.delta?.content||'').join('');assert.match(answer,/SUTRA/i,'no expected model content');return {http:r.status,terminal:true,answerMatches:true};});
  }
  receipt.status=Object.values(receipt.tests).every(t=>t.status==='PASS')?'PASS':'FAIL';
  fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(receipt,null,2)+'\n');console.log(JSON.stringify(receipt));if(receipt.status!=='PASS')process.exitCode=1;
 })().catch(e=>{console.error('Provider smoke harness failed');process.exitCode=1;});
}else{
const {createRequire}=require('node:module');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=createRequire(path.resolve(__dirname,'../package.json'))('playwright');

const production=process.env.SUTRA_PUBLIC_URL||'https://sutra-agentic-web.pages.dev';
const baseline=process.env.SUTRA_BASELINE_URL;
if(!baseline)throw new Error('SUTRA_BASELINE_URL must name an explicitly approved immutable historical baseline');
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
  assert.equal(cap.fullTextFetch,false,'baseline production must not advertise unaccepted source retrieval');
  assert.equal(cap.jsRendering,'unavailable');
  assert.deepEqual(cap.researchBudget,{dailySessions:200,perClientDailySessions:20,maxConcurrentSessions:2,maxProviderFanout:3});
  assert.ok(!cap.searchBackends.includes('brave'));assert.ok(!cap.searchBackends.includes('tavily'));

  assert.deepEqual(cap.searchBackends,['auto','crossref'],'production must advertise only the release-qualified backend');
  assert.equal(cap.searchBackends.includes('wikipedia'),false);
  assert.equal(cap.searchBackends.includes('semanticscholar'),false);
  assert.equal(cap.searchBackends.includes('openalex'),false);
  assert.equal(cap.searchBackends.includes('europepmc'),false);

  await page.locator('#orb-direct-web-backend').selectOption('auto');
  await page.locator('#orb-direct-web-resource').fill('machine learning');
  await page.getByRole('button',{name:'Run automatically — no repeated approvals'}).click();
  await page.waitForFunction(()=>document.querySelector('#orb-direct-web-result')?.textContent.includes('Discovered via '),null,{timeout:20000});

  const runEvent=apiResponses.findLast(x=>x.path==='/api/research/web/auto/start'&&x.status===200);
  assert.ok(runEvent?.body?.report,'terminal research report missing');
  const report=runEvent.body.report;
  assert.equal(runEvent.body.state,'closed');assert.equal(report.operation,'search');assert.equal(report.authority,'NONE');
  assert.deepEqual(report.searchedBackends,['crossref']);assert.equal(report.usage.searches,1);
  assert.equal(report.usage.documents,0);
  assert.deepEqual(report.documents,[],'production search must not admit extracted documents');
  assert.deepEqual(report.providerFailures,[],'release-qualified Crossref route must complete');
  assert.ok(report.metrics.actualNetworkBytes>0,'provider response bytes were not measured');
  assert.ok(Array.isArray(report.results)&&report.results.length>0,'auto discovery returned no rows');
  assert.ok(report.results.some(row=>row.provider==='crossref'),'auto result lacks Crossref evidence');
  for(const row of report.results){assert.equal(row.provider,'crossref');assert.match(row.url,/^https:\/\//);}
  assert.equal(apiRequests.some(x=>x.authorization),false,'browser sent Authorization to same-origin research ingress');
  assert.equal(apiRequests.some(x=>x.cookie),false,'fresh browser sent cookies to research ingress');
  assert.equal(apiRequests.some(x=>x.path.includes('/status')),false,'synchronous Worker discovery must not poll host status');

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
    request:{backend:'auto',query:'machine learning'},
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
   providerPolicy:{enabled:['crossref'],disabledAfterPublicDiagnostic:['europepmc','wikipedia','semanticscholar','openalex','arxiv']},
   negativeControls:{wrongSession,unsupportedFetch},
   browser:{apiRequests,consoleErrors,resultContainsDiscoveryOnly:/Search results — discovery only/.test(resultText)},
   authority:'NONE',
   qualification:'PUBLIC_HTTPS browser evidence for bounded fixed-provider discovery. It does not establish broad general-web search because Brave/Tavily are not configured, and it does not treat discovered URLs as retrieved evidence.'
  };
  fs.mkdirSync(path.dirname(outFile),{recursive:true});fs.writeFileSync(outFile,JSON.stringify(evidence,null,2)+'\n');
  console.log(JSON.stringify({status:'PASS',sourceCommit:buildInfo.sourceCommit,backend:'auto',searchedBackends:report.searchedBackends,results:report.results.length,providerFailures:report.providerFailures.length,quota:cap.researchBudget,baselineStatus:baselineResponse.status(),baselineFinalUrl,evidence:outFile}));
  await context.close();
 }finally{await browser?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

}
