// Exact keyless release preflight. Local CI uses actual built static files; public
// mode is operator-only, explicitly pinned and GET-only. Never substitutes model
// responses, calls an inference endpoint, deploys, or marks conformance accepted.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../../..'),app=path.resolve(__dirname,'..'),out=path.join(app,'test-output/pivot-release-preflight',process.argv[2]==='--public'?'public':'local');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const head=()=>execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
const args=process.argv.slice(2),isPublic=args[0]==='--public';
assert.ok(args.length===0||isPublic&&args.length===4,'Usage: node apps/sutra-v2/test/pivot-release-browser.cjs [--public RETAINED_CANDIDATE EXACT_REVISION EXPECTED_FINGERPRINT_SHA256]');
const report={schema:'sutra-pivot-keyless-preflight/v1',mode:isPublic?'PUBLIC_HTTPS':'LOCAL_BROWSER',revision:head(),status:'failed',authority:'NONE',liveModelExecution:'NOT_TESTED',checks:[],contacts:[],qualification:'Actual static bytes, graph loading, registered site action and deterministic public observation/replay only; not live LLM network execution or release authority.'};
const save=()=>{fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');};
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.wasm':'application/wasm','.txt':'text/plain','.gz':'application/gzip','.pyz':'application/zip','.sha256':'text/plain','.webmanifest':'application/manifest+json'};
const guideArtifacts=new Set(['/agents/agent-manifest.json','/agents/checklist.network.json','/agents/links.json','/sutra-core-contract.json','/knowledge/grouped-breakdown.capsule.json']);
function enumerate(dir){
 const entries=new Map();
 function walk(base){for(const n of fs.readdirSync(base).sort()){const p=path.join(base,n),st=fs.lstatSync(p);assert.ok(!st.isSymbolicLink());if(st.isDirectory())walk(p);else{assert.ok(st.isFile());const name=path.relative(dir,p).split(path.sep).join('/');entries.set(name,{file:p,bytes:st.size,sha256:sha(fs.readFileSync(p))});}}}
 walk(dir);assert.ok(entries.size<160);return entries;
}
const nameOf=u=>u.pathname==='/'?'index.html':u.pathname.slice(1);
async function serve(entries,peer){
 const server=http.createServer((req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1');const e=entries.get(nameOf(u));assert.ok(req.method==='GET'&&e&&!u.search&&!u.hash&&!u.pathname.startsWith('/_'));
 const headers={'Content-Type':MIME[path.extname(e.file)]??'application/octet-stream','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
 if(peer&&guideArtifacts.has(u.pathname))headers['Access-Control-Allow-Origin']='*';
 res.writeHead(200,headers);res.end(fs.readFileSync(e.file));}catch{res.writeHead(404);res.end();}});
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});return {server,origin:'http://127.0.0.1:'+server.address().port};
}
function replay(id,pair,expected=true){
 const file=path.join(out,id+'.json');fs.writeFileSync(file,JSON.stringify({cases:[{id,graph:pair.graphText,report:pair.reportText,expected}]}));
 const r=JSON.parse(execFileSync('python3',['-I','-B',path.join(root,'packages/sutra-knowledge/reference/verify.py'),file],{encoding:'utf8',timeout:10000}));assert.deepEqual(r.cases,[{id,accepted:expected}]);return {id,accepted:expected};
}
(async()=>{
 let browser,servers=[],stage='identity';save();
 try{
  let pages=path.join(app,'dist'),guide=path.join(root,'apps/sutra-peer/dist');
  if(isPublic){
   const [,retained,revision,pin]=args;assert.equal(revision,report.revision);assert.match(pin,/^[a-f0-9]{64}$/);
   const dir=path.resolve(retained);pages=path.join(dir,'pages');guide=path.join(dir,'guide');
   const {verifyFingerprint}=await import('../../../deploy/sutra-pages/candidate-fingerprint.mjs');
   const manifest=fs.readFileSync(path.join(dir,'fingerprint.json'));
   report.fingerprint=await verifyFingerprint({manifest,pin,revision,roots:{pages,guide,worker:path.join(dir,'worker'),functions:path.join(dir,'functions.mjs'),policy:path.join(dir,'policy.jsonc')}});
   report.fingerprintPin=pin;
  }
  const p=enumerate(pages),g=enumerate(guide),info=JSON.parse(fs.readFileSync(p.get('build-info.json').file));
  assert.equal(info.sourceCommit,report.revision);
  const inventory=fs.readFileSync(p.get('release-inventory.json').file);report.inventoryPin='sha256:'+sha(inventory);
  const manifest=JSON.parse(inventory);for(const e of manifest.files){const actual=p.get(e.path);assert.ok(actual);assert.equal(actual.sha256,e.sha256.slice(7));assert.equal(actual.bytes,e.bytes);}
  const required=['index.html','build-info.json','release-inventory.json','runtime.js','knowledge-runtime.js','knowledge-runtime.d.ts','sutra-core-contract.json','agents/agent-manifest.json','agents/sutra.network.json','agents/links.json','agents/site-actions.js','agents/knowledge-actions.js'];
  for(const n of required)assert.ok(p.has(n),'Missing candidate '+n);for(const n of guideArtifacts)assert.ok(g.has(n.slice(1)));
  let origin='https://sutra-agentic-web.pages.dev',peer='https://sutra-guide-hul.pages.dev';
  if(!isPublic){const a=await serve(p,false),b=await serve(g,true);servers=[a.server,b.server];origin=a.origin;peer=b.origin;}
  report.origins={caller:origin,guide:peer};
  // Check current deployed identity before opening any public browser UI.
  if(isPublic){
   for(const [base,entries,names] of [[origin,p,required],[peer,g,['index.html',...Array.from(guideArtifacts,n=>n.slice(1))]]]){
    for(const name of names){
     const url=base+(name==='index.html'?'/':'/'+name),expected=entries.get(name);
     const res=await fetch(url,{method:'GET',credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',headers:{Origin:'https://neutral-check.invalid'},signal:AbortSignal.timeout(10000)});
     assert.equal(res.status,200);assert.equal(res.url,url);assert.ok(!res.headers.has('access-control-allow-credentials'));
     if(base===peer&&name!=='index.html'||base===origin&&['runtime.js','knowledge-runtime.js','knowledge-runtime.d.ts','sutra-core-contract.json','agents/agent-manifest.json','agents/sutra.network.json','agents/links.json'].includes(name))assert.equal(res.headers.get('access-control-allow-origin'),'*');
     const mimeType=String(res.headers.get('content-type')??'').toLowerCase();if(name.endsWith('.json'))assert.match(mimeType,/^application\/json\b/);else if(name.endsWith('.html'))assert.match(mimeType,/^text\/html\b/);else if(name.endsWith('.js'))assert.match(mimeType,/(?:javascript|ecmascript)/);assert.equal(res.headers.has('content-range'),false);
     const reader=res.body.getReader(),chunks=[];let total=0;try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;assert.ok(total<=expected.bytes,'Public response exceeds pin');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
     assert.equal(total,expected.bytes);assert.equal(sha(Buffer.concat(chunks)),expected.sha256,'Public artifact drift: '+name);
     report.checks.push({kind:'public_static',origin:base,path:name,sha256:expected.sha256});
    }
   }
  }
  stage='browser';browser=await chromium.launch({headless:true});report.browser=browser.version();
  const context=await browser.newContext({viewport:{width:1280,height:900},serviceWorkers:'block',acceptDownloads:true}),page=await context.newPage();
  const denied=[],errors=[],observations=[],guideGets=[];
  report.byteCapture='verified actual HTTP GET via Playwright route.fetch, fulfilled unchanged bytes; separate native browser pass required';
  // Capture actual network bytes before allowing the browser to consume them.
  // A browser protocol response handle can disappear even before downloads.
  // Never fetch from a fixture or substitute local bytes for a remote response.
  async function drainResponses(){assert.deepEqual(errors,[]);}
  page.on('pageerror',()=>errors.push('pageerror'));
  await context.route('**/*',async route=>{const req=route.request(),u=new URL(req.url()),entries=u.origin===origin?p:u.origin===peer?g:null;
   if(req.method()!=='GET'||!entries?.has(nameOf(u))||u.search||u.hash||u.pathname.startsWith('/_')){denied.push({origin:u.origin,path:u.pathname,method:req.method()});return route.abort();}
   try{
    const headers=await req.allHeaders();assert.ok(!headers.authorization&&!headers.cookie,'Credential on preflight GET');
    if(u.origin===peer){guideGets.push({path:u.pathname,credential:!!(headers.cookie||headers.authorization||headers.referer)});assert.ok(!headers.referer,'Peer referer');}
    const expected=entries.get(nameOf(u));
    const res=await route.fetch({maxRedirects:0,maxRetries:0,timeout:10000});
    assert.equal(res.status(),200);assert.equal(res.url(),req.url());
    const h=res.headers();assert.ok(!h['set-cookie']&&!h['content-range']&&!h['access-control-allow-credentials']);
    if(u.origin===peer)assert.equal(h['access-control-allow-origin'],'*');
    const bytes=await res.body();assert.equal(bytes.length,expected.bytes);assert.equal(sha(bytes),expected.sha256,'HTTP byte drift '+u.pathname);
    observations.push({origin:u.origin,path:u.pathname,sha256:expected.sha256});
    // APIResponse.body() is decoded; omit compression/transfer framing when
    // forwarding exactly those decoded bytes, preserving CSP/CORS headers.
    delete h['content-encoding'];delete h['transfer-encoding'];delete h['content-length'];
    await route.fulfill({status:res.status(),headers:h,body:bytes});await res.dispose();
   }catch(e){errors.push(u.origin+u.pathname+': '+String(e.message).slice(0,200));await route.abort().catch(()=>{});}
  });
  await page.goto(origin+'/');await page.locator('#pivot-journey').waitFor();
  await page.locator('#pivot-journey-start').click();await page.waitForFunction(()=>document.querySelector('#pivot-journey-result')?.textContent.includes('10.83'));
  const parent=JSON.parse(await page.locator('#pivot-journey-artifact').inputValue());report.checks.push(replay('parent',parent));
  await page.screenshot({path:path.join(out,'01-aggregate.png')});
  stage='graph-and-action';
  // Use the actually published runtime and registered page actions. This is
  // graph validation and a direct same-site action, not a live agent model run.
  const action=await page.evaluate(async()=>{
   const runtime=await import('/runtime.js');
   const loaded=await runtime.loadLocalNetwork({baseUrl:location.origin+'/agents/',expectedOrigin:location.origin,networkName:'sutra',allowSiteTools:true,resolvePublishedLinks:true});
   const {registerActions}=await import('/agents/site-actions.js');const actions=new Map();registerActions({register:a=>actions.set(a.name,a)});
   const read=actions.get('read_workspace');if(read?.effect!=='read')throw Error('ACTION');
   const state=await read.execute({});return {front:loaded.frontMan,name:loaded.name,artifactDigests:loaded.artifactDigests,attempts:loaded.readAttempts,stateAuthority:state.authority,sourceCount:state.sourceCount,action:read.name,visibleStatus:state.visibleStatus};
  });
  assert.equal(action.name,'sutra');assert.equal(action.front,'planner');assert.equal(action.action,'read_workspace');assert.equal(action.stateAuthority,'NONE');assert.ok(Number.isInteger(action.sourceCount));assert.ok(action.attempts.every(x=>x.attempt===1&&x.status==='completed'));report.graphAndAction=action;
  stage='approved-observation';assert.equal(guideGets.length,0);
  await page.locator('#pivot-provider > summary').click();await page.locator('#pivot-provider-url').fill(peer+'/agents/agent-manifest.json');
  page.once('dialog',d=>d.dismiss());await page.locator('#pivot-provider-inspect').click();await page.waitForFunction(()=>document.querySelector('#pivot-provider-status')?.textContent.includes('refused'));assert.equal(guideGets.length,0);
  let approvals=0;const approve=d=>{approvals++;return d.accept();};page.on('dialog',approve);
  try{
   await page.locator('#pivot-provider-inspect').click();await page.waitForFunction(()=>document.querySelector('#pivot-provider-status')?.textContent.includes('Compatible provider inspected'));assert.equal(approvals,2);
   await page.locator('#pivot-provider-fetch').click();await page.waitForFunction(()=>document.querySelector('#pivot-provider-status')?.textContent.includes('correction preview ready'));assert.equal(approvals,3);
   assert.deepEqual(JSON.parse(await page.locator('#pivot-journey-artifact').inputValue()),parent);
   assert.equal(await page.locator('#pivot-provider-adopt').isDisabled(),true);
   await page.screenshot({path:path.join(out,'02-correction-preview.png')});
   await page.locator('#pivot-provider-approve').check();await page.locator('#pivot-provider-adopt').click();await page.waitForFunction(()=>document.querySelector('#pivot-provider-status')?.textContent.includes('Approved child capsule retained'));
  }finally{page.off('dialog',approve);}
  const child=JSON.parse(await page.locator('#pivot-journey-artifact').inputValue());assert.equal(JSON.parse(child.reportText).receipts.find(r=>r.id==='adjusted_change').outcome.value,'-9/200');report.checks.push(replay('child',child),replay('stale',{graphText:child.graphText,reportText:parent.reportText},false));
  assert.deepEqual(guideGets.map(c=>c.path),['/agents/agent-manifest.json','/sutra-core-contract.json','/knowledge/grouped-breakdown.capsule.json']);assert.ok(guideGets.every(c=>!c.credential));report.approvals=approvals;report.contacts=guideGets;
  await page.screenshot({path:path.join(out,'03-approved-child.png')});
  stage='http-response-integrity-before-exports';
  await drainResponses();
  assert.ok(observations.some(x=>x.origin===origin&&x.path==='/agents/sutra.network.json'));
  for(const resource of guideArtifacts)if(resource!=='/agents/checklist.network.json'&&resource!=='/agents/links.json')assert.ok(observations.some(x=>x.origin===peer&&x.path===resource),'Missing Guide HTTP receipt: '+resource);
  const verifiedBeforeExports=observations.length;
  report.browserObservations=[...observations];save();
  stage='actual-browser-exports';
  const exports=[];
  async function download(id,name,confirm=false){
   const d=confirm?dialog=>dialog.accept():null;if(d)page.once('dialog',d);
   const [file]=await Promise.all([page.waitForEvent('download'),page.locator('#'+id).click()]);
   const bytes=fs.readFileSync(await file.path());assert.ok(bytes.length>0&&bytes.length<=262144,'Bounded browser export');
   fs.writeFileSync(path.join(out,name),bytes);exports.push({name,bytes:bytes.length,sha256:'sha256:'+sha(bytes)});return bytes;
  }
  const original=JSON.parse(await download('pivot-journey-original','04-original-graph-report.json'));
  const corrected=JSON.parse(await download('pivot-journey-download','05-corrected-graph-report.json'));
  for(const [actual,expected] of [[original,parent],[corrected,child]]){
   assert.equal(actual.schema,'sutra-local-proof/v1');assert.equal(actual.graphText,expected.graphText);assert.equal(actual.reportText,expected.reportText);
  }
  report.checks.push(replay('exported-parent',original),replay('exported-child',corrected));
  const capsule=await download('pivot-provider-capsule','06-child-capsule.json',true);
  const capsulePin=(await download('pivot-provider-pin','06-child-capsule.sha256')).toString('utf8').trim();
  assert.equal(capsulePin,'sha256:'+sha(capsule));
  const receipts=JSON.parse(await download('pivot-provider-receipts','07-observation-receipts.json',true));
  assert.equal(receipts.length,1);const receipt=receipts[0],observation=receipt.observation;
  assert.equal(receipt.childDigest,capsulePin);assert.match(receipt.parentDigest,/^sha256:[a-f0-9]{64}$/);
  assert.equal(observation.origin,peer);assert.equal(observation.scope,'support-resolution/synthetic/v1');assert.equal(observation.authority,'NONE');
  assert.equal(observation.manifestDigest,'sha256:'+g.get('agents/agent-manifest.json').sha256);
  assert.equal(observation.contractDigest,'sha256:'+g.get('sutra-core-contract.json').sha256);
  assert.equal(observation.resourceDigest,'sha256:'+g.get('knowledge/grouped-breakdown.capsule.json').sha256);
  assert.equal('sha256:'+sha(Buffer.from(observation.capsuleText,'utf8')),observation.resourceDigest);
  const verified=await page.evaluate(async({text,pin})=>{
   const {verifyComputationalCapsule}=await import('/knowledge-runtime.js');
   const v=await verifyComputationalCapsule(text,pin),bad=await verifyComputationalCapsule(text+' ',pin);
   return {status:v.status,parent:v.parentDigest,graph:v.state?.graphText,report:v.state?.result?.reportText,tamper:bad.reason};
  },{text:capsule.toString('utf8'),pin:capsulePin});
  assert.equal(verified.status,'VERIFIED');assert.equal(verified.parent,receipt.parentDigest);assert.equal(verified.graph,child.graphText);assert.equal(verified.report,child.reportText);assert.equal(verified.tamper,'PIN_MISMATCH');
  report.exports=exports;report.capsule={parentDigest:receipt.parentDigest,childDigest:capsulePin,tamperRefused:true,verification:'canonical Core; independent Python replay covers graph/report, not entire capsule envelope'};
  await page.locator('#pivot-journey-import').setInputFiles({name:'proof.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(corrected))});await page.locator('#pivot-journey-import-verify').click();
  await page.waitForFunction(()=>document.querySelector('#pivot-journey-import-status')?.textContent.includes('replay matched'));
  await page.screenshot({path:path.join(out,'08-import-replay.png')});
  await drainResponses();assert.deepEqual(denied,[]);assert.ok(observations.length>=verifiedBeforeExports);assert.ok(observations.some(x=>x.origin===origin&&x.path==='/agents/sutra.network.json'));report.browserObservations=observations;save();
  // Independent native-browser pass: no route.fetch, no fulfill, no response
  // rewriting. The actual application must obtain and verify the same three
  // peer artifacts with native CORS and no credentials. This pass cannot use
  // the first context's browser cache, state, credentials or approvals.
  stage='native-browser-conformance';await context.close();
  const native=await browser.newContext({viewport:{width:1280,height:900},serviceWorkers:'block',acceptDownloads:true}),np=await native.newPage();
  const nativeDenied=[],nativeErrors=[],nativeGets=[],nativeStatuses=[];
  np.on('pageerror',()=>nativeErrors.push('pageerror'));
  await native.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url()),entries=u.origin===origin?p:u.origin===peer?g:null;
   if(req.method()!=='GET'||!entries?.has(nameOf(u))||u.search||u.hash||u.pathname.startsWith('/_')||req.redirectedFrom()){nativeDenied.push(u.origin+u.pathname);return route.abort();}
   const h=await req.allHeaders();if(h.authorization||h.cookie||u.origin===peer&&h.referer){nativeDenied.push('credential:'+u.origin+u.pathname);return route.abort();}
   if(u.origin===peer)nativeGets.push(u.pathname);return route.continue();
  });
  np.on('response',res=>{const u=new URL(res.url());if(u.origin===origin||u.origin===peer)nativeStatuses.push({origin:u.origin,path:u.pathname,status:res.status()});});
  await np.goto(origin+'/');await np.locator('#pivot-journey-start').click();
  await np.waitForFunction(()=>document.querySelector('#pivot-journey-result')?.textContent.includes('10.83'));
  assert.deepEqual(JSON.parse(await np.locator('#pivot-journey-artifact').inputValue()),parent);
  await np.locator('#pivot-provider > summary').click();await np.locator('#pivot-provider-url').fill(peer+'/agents/agent-manifest.json');
  np.once('dialog',d=>d.dismiss());await np.locator('#pivot-provider-inspect').click();
  await np.waitForFunction(()=>document.querySelector('#pivot-provider-status')?.textContent.includes('refused'));assert.deepEqual(nativeGets,[]);
  let nativeApprovals=0;const allow=d=>{nativeApprovals++;return d.accept();};np.on('dialog',allow);
  await np.locator('#pivot-provider-inspect').click();await np.waitForFunction(()=>document.querySelector('#pivot-provider-status')?.textContent.includes('Compatible provider inspected'));assert.equal(nativeApprovals,2);
  await np.locator('#pivot-provider-fetch').click();await np.waitForFunction(()=>document.querySelector('#pivot-provider-status')?.textContent.includes('correction preview ready'));assert.equal(nativeApprovals,3);
  assert.deepEqual(JSON.parse(await np.locator('#pivot-journey-artifact').inputValue()),parent);
  assert.equal(await np.locator('#pivot-provider-adopt').isDisabled(),true);
  await np.locator('#pivot-provider-approve').check();await np.locator('#pivot-provider-adopt').click();
  await np.waitForFunction(()=>document.querySelector('#pivot-provider-status')?.textContent.includes('Approved child capsule retained'));np.off('dialog',allow);
  assert.deepEqual(JSON.parse(await np.locator('#pivot-journey-artifact').inputValue()),child);
  np.once('dialog',d=>d.accept());const [nativeReceipt]=await Promise.all([np.waitForEvent('download'),np.locator('#pivot-provider-receipts').click()]);
  const nativeBytes=fs.readFileSync(await nativeReceipt.path());assert.ok(nativeBytes.length<=262144);
  const nativeReceiptValue=JSON.parse(nativeBytes);assert.deepEqual(nativeReceiptValue,receipts);
  fs.writeFileSync(path.join(out,'09-native-observation-receipts.json'),nativeBytes);
  assert.deepEqual(nativeGets,guideGets.map(x=>x.path));assert.deepEqual(nativeDenied,[]);assert.deepEqual(nativeErrors,[]);
  for(const resource of nativeGets)assert.ok(nativeStatuses.some(x=>x.origin===peer&&x.path===resource&&x.status===200));
  assert.ok(nativeStatuses.every(x=>x.status===200||x.status===304));
  await np.screenshot({path:path.join(out,'10-native-approved-child.png')});
  report.nativeBrowser={mode:'route.continue only; no response substitution',approvals:nativeApprovals,contacts:nativeGets,receiptSha256:'sha256:'+sha(nativeBytes),matchesAuditedReceipt:true,observedStatuses:nativeStatuses};
  await native.close();report.status='passed';save();console.log('PIVOT_KEYLESS_PREFLIGHT '+JSON.stringify({revision:report.revision,mode:report.mode,approvals,observations:observations.length,siteAction:action.action,independentReplays:5,exportedFiles:report.exports.length,capsuleTamperRefused:report.capsule.tamperRefused,nativeBrowserPassed:report.nativeBrowser.matchesAuditedReceipt,liveModelExecution:report.liveModelExecution,status:report.status}));
 }catch(e){report.stage=stage;report.failure=String(e?.message??e).slice(0,400);save();throw e;}
 finally{await browser?.close();for(const server of servers){server.closeAllConnections();await new Promise(r=>server.close(r));}}
})().catch(e=>{console.error(e);process.exitCode=1;});
