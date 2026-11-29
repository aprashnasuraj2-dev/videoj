// Real Chromium + injected trusted host + actual TCP Ed25519 signer. No live
// remote measurement, public relay, empirical calibration or truth claim.
const {createRequire}=require('node:module'),path=require('node:path'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict'),{generateKeyPairSync,sign,createHash}=require('node:crypto');
const {chromium}=createRequire(path.resolve(__dirname,'../package.json'))('playwright'),dist=path.resolve(__dirname,'../dist'),out=path.resolve(__dirname,'../test-output');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.txt':'text/plain','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.wasm':'application/wasm','.pyz':'application/zip','.sha256':'text/plain'};
const pin=s=>'sha256:'+createHash('sha256').update(s).digest('hex');
(async()=>{
 let browser,server,signer,host;const requests=[],external=[],errors=[];let currentVersion=null,delayed=false,release;
 const keys=generateKeyPairSync('ed25519'),trustedKeys=[{keyId:'sensor',publicKey:keys.publicKey.export({format:'pem',type:'spki'}).toString()}];
 try{
  signer=http.createServer(async(req,res)=>{
   let text='';for await(const chunk of req)text+=chunk;const q=JSON.parse(text);requests.push({text,headers:req.headers});if(delayed)await new Promise(r=>release=r);
   const sourceText='測定: value_2',bodyText=JSON.stringify({version:'sutra-authenticated-observation-body/v1',challenge:q.challenge,actionId:q.actionId,outcome:'value_2',sourceId:q.sourceId,sourceText,sourcePin:pin(sourceText),start:4,end:11}),bodyPin=pin(bodyText);
   res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({version:'sutra-authenticated-observation/v1',keyId:'sensor',bodyText,bodyPin,signature:sign(null,Buffer.from('SUTRA/authenticated-observation/v1\0sensor\0'+bodyPin),keys.privateKey).toString('base64url')}));
  });await new Promise(r=>signer.listen(0,'127.0.0.1',r));
  server=http.createServer((req,res)=>{try{const pathname=new URL(req.url,'http://localhost').pathname,file=pathname==='/'?path.join(dist,'index.html'):path.resolve(dist,'.'+decodeURIComponent(pathname));if(!file.startsWith(dist+path.sep)||!fs.statSync(file).isFile()||!mime[path.extname(file)])throw Error();res.writeHead(200,{'content-type':mime[path.extname(file)],'cache-control':'no-store'});res.end(fs.readFileSync(file));}catch{res.writeHead(404);res.end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port,{createObservationWorkspaceHost}=await import('../../../packages/sutra-knowledge/observation-workspace-host.mjs');
  host=createObservationWorkspaceHost({routes:[{actionId:'observe_1',sourceId:'load_report',endpoint:'http://127.0.0.1:'+signer.address().port+'/observe'}],trustedKeys,assertCurrent:p=>assert.equal(p,currentVersion,'stale investigation refused by trusted host')});
  browser=await chromium.launch({headless:true,...(process.env.SUTRA_CHROMIUM_EXECUTABLE?{executablePath:process.env.SUTRA_CHROMIUM_EXECUTABLE}:{})});const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
  await page.exposeBinding('__observationHost',(_source,{operation,payload})=>host.call(operation,payload));
  await page.addInitScript(keys=>{Object.defineProperty(globalThis,'sutraObservationHost',{value:Object.freeze({version:1,trustedKeys:keys,call:(operation,payload)=>globalThis.__observationHost({operation,payload})})});},trustedKeys);
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(new URL(r.url()).origin!==origin)external.push(r.url());});
  await page.goto(origin);const objective='Can the network sustain peak demand if a shared route fails?';
  await page.locator('#orb-autonomous-objective').fill(objective);await page.locator('#orb-autonomous-manual').click();
  const r=id=>page.locator('#review-'+id),s=async state=>{await page.waitForFunction(x=>[x,'refused'].includes(document.querySelector('#review-status').dataset.state)&&!document.querySelector('#review-reset').disabled,state);assert.equal(await r('status').getAttribute('data-state'),state,await r('status').innerText());};
  assert.equal(await r('question').inputValue(),objective);await s('draft');
  for(const [id,lineage,text] of [['load_report','load_test','Nominal capacity: 100; peak demand: 80;'],['route_report','route_audit','Surviving capacity: 90;']]){
   await r('source-id').fill(id);await r('lineage').fill(lineage);await r('source-text').fill(text);await r('source-add').click();await s('draft');
  }
  for(const [id,source,token] of [['nominal','load_report','100'],['peak','load_report','80'],['surviving','route_report','90']]){
   await r('kind').fill('capacity');await r('unit').fill('Mbps');await r('scope').fill('same_peak_condition');for(const d of ['l','m','t'])await r('dim-'+d).fill('0');
   await r('binding-id').fill(id);await r('source-pick').selectOption(source);await r('select-text').evaluate((e,t)=>{const i=e.value.indexOf(t);e.focus();e.setSelectionRange(i,i+t.length);},token);
   await r('binding-add').click();await s('draft');
  }
  await r('seal').click();await s('sealed');const initialContract=JSON.parse(await r('contract').textContent());assert.equal(initialContract.question.text,objective);assert.deepEqual(initialContract.bindings.map(b=>b.id),['nominal','peak','surviving']);
  await r('expression-panel').locator('summary').click();
  for(const expression of ['[nominal] >= [peak]','[surviving] >= [peak]']){await r('expression').fill(expression);await r('expression-generate').click();await s('proposal');await r('batch-add').click();await s('staged');}
  await r('meaning-proposal_1').fill('Nominal route supplies peak demand');await r('meaning-proposal_2').fill('Surviving route supplies peak demand');
  await r('semantic-run').click();await s('semantic_ready');assert.match(await r('semantic-result').innerText(),/CONDITIONALLY_SATISFIED/);currentVersion=await r('semantic-pin').innerText();await r('semantic-retain').click();
  await r('world-panel').locator('summary').first().click();await r('world-axis-1').selectOption('peak');await r('world-values-1').fill('50,200');await r('world-run').click();await s('world_ready');
  await r('acquisition-panel').locator('summary').first().click();await r('acquisition-run').click();await s('acquisition_ready');await r('acq-trace-panel').locator('summary').first().click();
  const o=id=>r('observation-'+id),os=state=>page.waitForFunction(x=>document.querySelector('#review-observation-status').dataset.state===x,state);
  const originalVersion=await r('semantic-pin').innerText(),originalContract=await r('contract').textContent();
  await o('prepare').click();await os('previewed');assert.equal(requests.length,0);assert.equal(await o('execute').isDisabled(),true);
  await page.evaluate(()=>{const b=document.querySelector('#review-observation-execute');b.disabled=false;b.click();});assert.equal(requests.length,0);
  await o('cancel').click();await os('cancelled');assert.equal(requests.length,0);assert.equal(await o('approve').isChecked(),false);
  await o('prepare').click();await os('previewed');await o('approve').check();await o('execute').click();await os('verified');assert.equal(requests.length,1);assert.equal(await r('acq-trace-source').inputValue(),'測定: value_2');assert.equal(await r('acq-trace-export').isDisabled(),true);
  assert.equal(await r('contract').textContent(),originalContract);assert.equal(await r('semantic-pin').innerText(),originalVersion);
  await r('acq-trace-add').click();await s('acquisition_trace_ready');await os('admitted');assert.match(await r('acq-trace-result').innerText(),/DECLARED TERMINAL/);
  const dl=page.waitForEvent('download');await o('export').click();const bytes=fs.readFileSync(await (await dl).path()),record=JSON.parse(bytes);assert.equal(record.receipt.authentication,'ED25519_SIGNER_AND_CHALLENGE_VERIFIED');assert.equal(record.authority,'NONE');
  fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'authenticated-workspace-path.json'),bytes);fs.writeFileSync(path.join(out,'authenticated-workspace-path.sha256'),pin(bytes)+'\n');fs.writeFileSync(path.join(out,'observation-signer.pem'),trustedKeys[0].publicKey);
  const pd=page.waitForEvent('download');await o('pin').click();assert.equal(fs.readFileSync(await (await pd).path(),'utf8'),pin(bytes)+'\n');
  const manual=JSON.parse(record.manualPathText);assert.equal(manual.result.observationAuthentication,'NOT_ESTABLISHED');assert.equal(JSON.parse(manual.receiptsText).receipts[0].sourceText,record.receipt.body.sourceText);assert.equal(requests[0].headers.authorization,undefined);assert.equal(requests[0].headers.cookie,undefined);
  // Challenge the retained conclusion with an explicit exact-span correction.
  // Receipt admission above did not make this change; the human-selected plan does.
  await r('transaction-panel').locator('summary').first().click();await r('transaction-source').selectOption('route_report');await r('transaction-kind').selectOption('replace');
  await r('transaction-text').fill('Surviving capacity: 60;');await r('transaction-binding').selectOption('surviving');
  await r('transaction-text').evaluate(e=>{const i=e.value.indexOf('60');e.focus();e.setSelectionRange(i,i+2);});await r('transaction-rebind').click();await s('transaction_selection');
  await r('transaction-stage').click();await s('transaction_queued');await r('transaction-preview').click();await s('transaction_preview');
  assert.match(await r('transaction-result').innerText(),/Independent full child replay agrees/);assert.match(await r('transaction-result').innerText(),/TARGET_INPUT_RESELECTED/);
  assert.equal(await r('semantic-pin').innerText(),originalVersion);assert.equal(await r('contract').textContent(),originalContract);assert.equal(await r('transaction-export').isDisabled(),true);
  const transactionPlan=await r('transaction-plan-pin').innerText();await r('transaction-apply').click();await s('semantic_ready');
  currentVersion=await r('semantic-pin').innerText();assert.notEqual(currentVersion,originalVersion);assert.match(await r('semantic-result').innerText(),/DIVERGENT CONDITIONAL OUTCOMES/);assert.match(await r('impact-result').innerText(),/CONDITIONAL RESULT REVERSED/);assert.equal(await o('export').isDisabled(),true);
  const txDownload=page.waitForEvent('download');await r('transaction-export').click();const transactionBytes=fs.readFileSync(await (await txDownload).path()),transaction=JSON.parse(transactionBytes),snapshotPin=pin(transactionBytes);
  assert.equal(transaction.parentDigest,originalVersion);assert.equal(transaction.planDigest,transactionPlan);assert.equal(transaction.childDigest,currentVersion);assert.equal(transaction.decisionAuthority,'NONE');assert.deepEqual(transaction.reselectedBindingIds,['surviving']);
  assert.equal(manual.versionPin,transaction.parentDigest);assert.equal(await r('transaction-snapshot-pin').innerText(),snapshotPin);
  const transactionFile=path.join(out,'objective-observation-revision.json');fs.writeFileSync(transactionFile,transactionBytes);fs.writeFileSync(transactionFile+'.sha256',snapshotPin+'\n');
  const replay=JSON.parse(require('node:child_process').execFileSync('python3',['-I','-S',path.join(dist,'sutra-proof-verifier.pyz'),transactionFile,'--evidence-transaction','--pin',snapshotPin,'--version-pin',originalVersion,'--plan-pin',transactionPlan,'--child-pin',currentVersion],{encoding:'utf8'}));assert.equal(replay.status,'VERIFIED');assert.equal(replay.result.childDigest,currentVersion);fs.writeFileSync(path.join(out,'objective-observation-revision-replay.json'),JSON.stringify(replay,null,2));
  // The revised plan cannot inherit the prior contact grant or authenticated export.
  await r('world-axis-1').selectOption('peak');await r('world-values-1').fill('50,200');await r('world-run').click();await s('world_ready');await r('acquisition-run').click();await s('acquisition_ready');
  await o('prepare').click();await os('previewed');delayed=true;await o('approve').check();await o('execute').click();await os('running');await page.waitForFunction(()=>!document.querySelector('#review-observation-cancel').disabled);while(requests.length<2)await new Promise(r=>setImmediate(r));await o('cancel').click();release();await os('cancelled');
  await page.waitForFunction(()=>!document.querySelector('#review-observation-prepare').disabled);assert.equal(await r('acq-trace-source').inputValue(),'');assert.equal(await o('export').isDisabled(),true);assert.equal(await r('semantic-pin').innerText(),currentVersion);
  assert.deepEqual(external,[]);assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  fs.writeFileSync(path.join(out,'observation-browser-report.json'),JSON.stringify({sourceRevision:require('node:child_process').execFileSync('git',['rev-parse','HEAD'],{cwd:path.resolve(__dirname,'../../..'),encoding:'utf8'}).trim(),browser:browser.version(),scenarios:['preview-no-contact','forced-button-no-consent','revocation-no-contact','exact-TCP-disclosure','browser-Ed25519-challenge-verification','explicit-path-admission','evidence-non-mutation','separate-export-pin','new-plan-invalidates-grant','cancel-late-response','manual-objective-two-sources-three-exact-spans','two-reviewed-interpretations','retained-conclusion-challenge','read-only-revision-preview','explicit-revision-apply','impact-reversal','independent-transaction-replay'],journey:{objective,parent:originalVersion,observationPlan:manual.versionPin,child:currentVersion,transactionPlan,snapshotPin,independentReplay:replay.status},contacts:requests.length,browserExternalRequests:external.length,errors,authority:'NONE'},null,2));
  console.log('PASS actual browser signed observation: exact consent, TCP receipt, WebCrypto verification, explicit admission, stale grant and late-result fences; no browser external requests');
 }finally{release?.();await host?.call('cancel',{});await browser?.close();for(const srv of [server,signer])if(srv){srv.closeAllConnections();await new Promise(r=>srv.close(r));}}
})().catch(e=>{console.error(e);process.exitCode=1;});
