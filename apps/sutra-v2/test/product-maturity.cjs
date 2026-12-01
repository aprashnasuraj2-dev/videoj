// PIV-045 candidate: real built application, one named run per engine/viewport/state/journey.
// Controlled sources/provider replies are fixtures, never human or live-model observations.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const {performance}=require('node:perf_hooks'),pw=require('playwright'),axe=require('axe-core');
assert.equal(axe.version,'4.11.1');
const dist=path.resolve(__dirname,'../dist'),root=path.resolve(__dirname,'../../..'),out=path.resolve(__dirname,'../test-output/product-maturity');
const engine=process.env.SUTRA_BROWSER_ENGINE||'chromium';
assert.ok(['chromium','firefox','webkit'].includes(engine));fs.mkdirSync(out,{recursive:true});
const sha=b=>'sha256:'+crypto.createHash('sha256').update(b).digest('hex');
const buildBytes=fs.readFileSync(path.join(dist,'release-inventory.json')),inventory=JSON.parse(buildBytes),build=JSON.parse(fs.readFileSync(path.join(dist,'build-info.json')));
assert.equal(build.sourceCommit,execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim());
const assets=new Map(inventory.files.map(x=>[x.path,x]));assert.equal(assets.size,inventory.files.length);
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.svg':'image/svg+xml','.txt':'text/plain','.gz':'application/gzip','.pyz':'application/zip','.sha256':'text/plain','.webmanifest':'application/manifest+json'};
const listen=handler=>new Promise((resolve,reject)=>{const server=http.createServer(handler);server.once('error',reject);server.listen(0,'127.0.0.1',()=>resolve({server,origin:'http://127.0.0.1:'+server.address().port}));});
const close=server=>new Promise(r=>{server.closeAllConnections();server.close(r);});
const fileBytes=async dl=>fs.readFileSync(await dl.path());
const fixtureUrl='https://data.example.org/maturity-report',modelUrl='https://model.example/v1/chat/completions';
const plan=Object.freeze(['U01','U02','U03','U04','U05','U06'].flatMap(journey=>[320,390,1440].flatMap(width=>['fresh','restored'].map(state=>({id:[journey,engine,width,state].join('-'),journey,engine,width,state})))));
const planPin=sha(JSON.stringify(plan)),rows=[];
function independentReplay(id,pair,expected=true){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sutra-maturity-replay-'));
 try{const file=path.join(dir,'bundle.json');fs.writeFileSync(file,JSON.stringify({cases:[{id,graph:pair.graphText,report:pair.reportText,expected}]}));const result=JSON.parse(execFileSync('python3',['-I','-B',path.join(root,'packages/sutra-knowledge/reference/verify.py'),file],{encoding:'utf8',timeout:10000}));assert.deepEqual(result.cases,[{id,accepted:expected}]);}
 finally{fs.rmSync(dir,{recursive:true,force:true});}
}
function summary(){const sorted=rows.filter(r=>r.status==='passed').map(r=>r.elapsedMs).sort((a,b)=>a-b);const q=p=>sorted.length?sorted[Math.ceil(sorted.length*p)-1]:null;return {schema:'sutra-product-maturity/v1',sourceRevision:build.sourceCommit,inventoryPin:sha(buildBytes),engine,plan,planPin,rows,planned:plan.length,passed:rows.filter(r=>r.status==='passed').length,failed:rows.filter(r=>r.status==='failed').length,p50Ms:q(.5),p95Ms:q(.95),authority:'NONE',qualification:'Automated browser lab, controlled source/provider fixtures, no human, physical device or live-provider claim. Selected journey assertions plus full-document axe-core 4.11.1 default automated rules in each observed state; incomplete findings retained, not comprehensive WCAG or assistive-technology certification.'};}
function save(){fs.writeFileSync(path.join(out,engine+'.json'),JSON.stringify(summary(),null,2));}
(async()=>{
 const {coreObservationFiles}=await import('../../../tools/sutra-knowledge-publisher/core-observation.mjs');
 const files=await coreObservationFiles({alternate:false});
 const app=await listen((req,res)=>{try{const url=new URL(req.url,'http://localhost'),name=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)),entry=assets.get(name);
  if(req.method!=='GET'||!entry)throw Error();const bytes=fs.readFileSync(path.resolve(dist,name));assert.equal(sha(bytes),entry.sha256);res.writeHead(200,{'Content-Type':mime[path.extname(name)]??'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);}catch{res.writeHead(404);res.end();}});
 let publisherContacts=[];
 const publisher=await listen((req,res)=>{const valid=req.method==='GET'&&Object.hasOwn(files,req.url);publisherContacts.push({path:req.url,valid,credential:!!(req.headers.authorization||req.headers.cookie||req.headers.referer)});if(!valid){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':'application/json','Access-Control-Allow-Origin':'*','Cache-Control':'no-store'});res.end(files[req.url]);});
 let browser;
 try{
 browser=await pw[engine].launch({headless:true});
 for(const entry of plan){
  const began=performance.now(),row={...entry,attempt:1,status:'failed',browserVersion:browser.version(),checks:[],adverse:[],contacts:[],elapsedMs:null},errors=[];
  rows.push(row);save();let context,page,stage='start';publisherContacts=[];
  const mark=id=>row.checks.push(id),adverse=id=>row.adverse.push(id);
  try{
   context=await browser.newContext({viewport:{width:entry.width,height:900},reducedMotion:'reduce',hasTouch:entry.width<500,serviceWorkers:'block',acceptDownloads:true});
   page=await context.newPage();page.setDefaultTimeout(12000);page.on('pageerror',()=>errors.push('pageerror'));
   let posts=0;const calls=[];
   await context.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url()),method=req.method();
    if(u.origin===app.origin&&method==='GET')return route.continue();
    if(u.origin===publisher.origin&&method==='GET'&&entry.journey==='U04')return route.continue();
    if(req.url()===fixtureUrl&&method==='GET'&&entry.journey==='U03'){calls.push('source');return route.fulfill({status:200,headers:{'Content-Type':'text/plain','Access-Control-Allow-Origin':'*'},body:'Peak demand: 80 units; surviving capacity: 92 units.'});}
    if(req.url()===modelUrl&&method==='POST'&&entry.journey==='U06'){posts++;return route.fulfill({status:429,headers:{'Content-Type':'application/json','Access-Control-Allow-Origin':'*'},body:'{"error":"fixture quota"}'});}
    row.contacts.push({origin:u.origin,method,unexpected:true});return route.abort();
   });
   const loc=id=>page.locator('#'+id),click=id=>loc(id).click(),fill=(id,v)=>loc(id).fill(v);
   const waitText=(id,needle)=>page.waitForFunction(([id,n])=>document.getElementById(id)?.textContent.includes(n),[id,needle]);
   const openDetails=async id=>{if((await loc(id).getAttribute('open'))===null)await loc(id).locator(':scope > summary').click();};
   const openReview=async()=>{if((await loc('reviewed-workspace').getAttribute('open'))===null)await click('review-open');};
   const state=s=>page.waitForFunction(v=>document.querySelector('#review-status')?.dataset.state===v&&!document.querySelector('#review-reset')?.disabled,s);
   const download=async id=>{const [dl]=await Promise.all([page.waitForEvent('download'),click(id)]);return fileBytes(dl);};
   const checkpoint=async()=>{
    await openReview();await fill('review-question','Restored synthetic draft: capacity comparison');
    await fill('review-source-id','restore_source');await fill('review-lineage','restore_lineage');await fill('review-source-text','A: 12.50; B: 10.25; 測定');await click('review-source-add');await state('draft');
    await openDetails('review-draft-checkpoint-panel');const bytes=await download('review-draft-save');await state('draft_saved');const pin=await loc('review-draft-saved-pin').innerText();assert.equal(sha(bytes),pin);
    await page.reload();await openReview();await openDetails('review-draft-checkpoint-panel');await loc('review-draft-file').setInputFiles({name:'draft.json',mimeType:'application/json',buffer:bytes});
    await fill('review-draft-pin','sha256:'+'0'.repeat(64));await click('review-draft-check');await state('refused');assert.equal(await loc('review-draft-restore').isDisabled(),true);adverse('checkpoint_wrong_pin');
    await fill('review-draft-pin',pin);await click('review-draft-check');await state('draft_checked');assert.equal(await loc('review-draft-restore').isDisabled(),true);await loc('review-draft-confirm').check();await click('review-draft-restore');await state('draft_restored');
    assert.equal(await loc('review-question').inputValue(),'Restored synthetic draft: capacity comparison');assert.match(await loc('review-staged').innerText(),/1 staged source/);mark('actual_checkpoint_roundtrip');
   };
   await page.goto(app.origin);await loc('pivot-journey').waitFor();
   if(entry.state==='restored'){stage='restore';await checkpoint();}
   const journeyStarted=performance.now();stage=entry.journey;
   const start=async()=>{await click('pivot-journey-start');await waitText('pivot-journey-result','10.83');};
   const grouped=async()=>{await start();await click('pivot-journey-adjust');await waitText('pivot-journey-result','-4.50');};
   const pair=async()=>JSON.parse(await loc('pivot-journey-artifact').inputValue());
   if(entry.journey==='U01'){
    if(entry.width<500){await loc('pivot-journey-start').scrollIntoViewIfNeeded();await loc('pivot-journey-start').tap();}
    else{if(entry.state==='restored')await click('orb-explore');for(let i=0;i<250;i++){if(await page.evaluate(()=>document.activeElement?.id==='pivot-journey-start'))break;await page.keyboard.press('Tab');}assert.equal(await page.evaluate(()=>document.activeElement?.id),'pivot-journey-start');await page.keyboard.press('Enter');}
    await waitText('pivot-journey-result','10.83');row.firstActionMs=Math.round(performance.now()-(entry.state==='fresh'?began:journeyStarted));assert.ok(row.firstActionMs<15000);independentReplay(entry.id,await pair());mark('first_action_independent_result');
    await click('orb-explore');await fill('orb-autonomous-objective','Convert 2.5 kN to N');await click('eh-interpret-objective');await page.locator('#eh-objective-intake').getByRole('button',{name:'Stage force conversion',exact:true}).click();await click('eh-compute-run');await waitText('eh-compute-value','2500 N');assert.match(await loc('eh-compute-status').innerText(),/Zero model or peer calls/);mark('objective_to_exact_compute');
   }else if(entry.journey==='U02'){
    await grouped();const result=await pair();independentReplay(entry.id,result);const receipt=JSON.parse(result.reportText).receipts.find(r=>r.id==='adjusted_change');assert.equal(receipt.outcome.value,'-9/200');assert.match(await loc('pivot-journey-status').innerText(),/does not establish causality/);mark('independent_standardization');
    await fill('pivot-journey-mix','101');await click('pivot-journey-adjust');await waitText('pivot-journey-status','refused');assert.deepEqual(await pair(),result);adverse('out_of_range_preserves_result');await fill('pivot-journey-mix','50');await loc('pivot-journey-scenario').selectOption('improvement');await click('pivot-journey-adjust');await waitText('pivot-journey-status','Both synthetic scenarios computed');const next=await pair();independentReplay(entry.id+'-alternate',next);assert.notEqual(next.reportText,result.reportText);assert.ok(Number(JSON.parse(next.reportText).receipts.find(r=>r.id==='adjusted_change').outcome.value.split('/')[0])>0);mark('alternative_scenario');
   }else if(entry.journey==='U03'){
    await openDetails('engineering-labs');await openDetails('orb-direct-web');await openDetails('orb-browser-web');
    await loc('orb-browser-web-mode').selectOption('fetch');await fill('orb-browser-web-input',fixtureUrl);await click('orb-browser-web-preview');assert.equal(calls.length,0);assert.equal(await loc('orb-browser-web-run').isDisabled(),true);adverse('no_contact_before_approval');await loc('orb-browser-web-approve').check();await click('orb-browser-web-run');await waitText('orb-browser-web-status','completed');assert.equal(calls.length,1);assert.match(await loc('orb-browser-web-result').innerText(),/unverified/i);const bytes=await download('orb-browser-web-export'),source=JSON.parse(bytes);assert.equal(source.rawDigest,sha(Buffer.from('Peak demand: 80 units; surviving capacity: 92 units.')));assert.equal(source.truthStatus,'unverified');mark('source_exact_bytes');
    stage='U03-handoff';await openReview();await fill('review-question','Does surviving capacity exceed demand?');const before=await loc('review-staged').textContent();assert.equal(await loc('review-source-id').inputValue(),'');assert.equal(await loc('review-lineage').inputValue(),'');assert.equal(await loc('review-source-text').inputValue(),'');assert.equal(await loc('review-source-id').isEnabled(),true);await click('orb-browser-web-stage');await page.waitForFunction(()=>/Exact browser extraction staged|Staging refused/.test(document.querySelector('#orb-browser-web-result')?.textContent??''));assert.match(await loc('orb-browser-web-stage-status').innerText(),/Exact browser extraction staged/);assert.equal(await loc('review-source-text').inputValue(),source.text);assert.equal(await loc('review-staged').textContent(),before);stage='U03-add-source';const id=await loc('review-source-id').inputValue();await click('review-source-add');await state('draft');
    stage='U03-bindings';for(const [k,v] of [['kind','capacity'],['unit','units'],['scope','synthetic_route_capacity'],['dim-l','0'],['dim-m','0'],['dim-t','0'],['binding-id','truncated']])await fill('review-'+k,v);await loc('review-source-pick').selectOption(id);await loc('review-select-text').evaluate(el=>{const i=el.value.indexOf('80');el.focus();el.setSelectionRange(i,i+1);});await click('review-binding-add');await state('refused');assert.match(await loc('review-status').textContent(),/COMPILER_NUMBER_BOUNDARY/);assert.match(await loc('review-staged').textContent(),/0 reviewed binding/);adverse('truncated_numeric_token_refused');for(const [binding,token] of [['demand','80'],['capacity','92']]){for(const [k,v] of [['kind','capacity'],['unit','units'],['scope','synthetic_route_capacity'],['dim-l','0'],['dim-m','0'],['dim-t','0'],['binding-id',binding]])await fill('review-'+k,v);await loc('review-source-pick').selectOption(id);await loc('review-select-text').evaluate((el,v)=>{const i=el.value.indexOf(v);if(i<0)throw Error('missing span');el.focus();el.setSelectionRange(i,i+v.length);},token);await click('review-binding-add');await state('draft');}
    stage='U03-seal';await click('review-seal');await state('sealed');const contract=JSON.parse(await loc('review-contract').textContent());assert.equal(contract.bindings.length,2);assert.equal(contract.sources.find(s=>s.id===id).provenance.rawDigest,source.rawDigest);mark('explicit_reviewed_admission');
   }else if(entry.journey==='U04'){
    await start();const original=await pair();await openDetails('pivot-provider');await fill('pivot-provider-url',publisher.origin+'/agents/agent-manifest.json');assert.equal(publisherContacts.length,0);
    page.once('dialog',d=>d.dismiss());await click('pivot-provider-inspect');await waitText('pivot-provider-status','refused');assert.equal(publisherContacts.length,0);adverse('provider_manifest_denied');
    let dialogs=0;const approve=d=>{dialogs++;return d.accept();};page.on('dialog',approve);
    try{await click('pivot-provider-inspect');await waitText('pivot-provider-status','Compatible provider inspected');assert.equal(dialogs,2);await click('pivot-provider-fetch');await waitText('pivot-provider-status','correction preview ready');assert.equal(dialogs,3);assert.deepEqual(await pair(),original);assert.equal(await loc('pivot-provider-adopt').isDisabled(),true);adverse('no_implicit_revision');
     await loc('pivot-provider-approve').check();await click('pivot-provider-adopt');await waitText('pivot-provider-status','Approved child capsule retained');const revised=await pair();independentReplay(entry.id,revised);assert.equal(JSON.parse(revised.reportText).receipts.find(r=>r.id==='adjusted_change').outcome.value,'-9/200');independentReplay(entry.id+'-parent',original);assert.deepEqual(publisherContacts.map(c=>c.path),['/agents/agent-manifest.json','/sutra-core-contract.json','/knowledge/grouped-breakdown.capsule.json']);assert.ok(publisherContacts.every(c=>c.valid&&!c.credential));mark('consented_revision_parent_child');
    }finally{page.off('dialog',approve);}
   }else if(entry.journey==='U05'){
    await grouped();const current=await pair(),original=await download('pivot-journey-original'),proof=await download('pivot-journey-download');const decoded=JSON.parse(proof),base=JSON.parse(original);assert.equal(decoded.schema,'sutra-local-proof/v1');assert.equal(decoded.reportText,current.reportText);independentReplay(entry.id,decoded);independentReplay(entry.id+'-parent',base);independentReplay(entry.id+'-stale',{graphText:decoded.graphText,reportText:base.reportText},false);mark('independent_proof_export');
    await loc('pivot-journey-import').setInputFiles({name:'proof.json',mimeType:'application/json',buffer:proof});await click('pivot-journey-import-verify');await waitText('pivot-journey-import-status','replay matched');const wrong={...decoded,reportText:base.reportText};await loc('pivot-journey-import').setInputFiles({name:'stale.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(wrong))});await click('pivot-journey-import-verify');await waitText('pivot-journey-import-status','Import refused');assert.deepEqual(await pair(),current);adverse('stale_proof_refused');mark('proof_import_no_mutation');
   }else if(entry.journey==='U06'){
    if(entry.state==='fresh')await checkpoint();await openDetails('engineering-labs');
    await loc('bac-provider').selectOption('custom');await fill('bac-base','https://model.example/v1');await fill('bac-model','fixture/model');await fill('bac-key','TEST_ONLY_MATURITY_CANARY');await click('bac-test-prepare');await page.waitForFunction(()=>document.querySelector('#bac-status').dataset.state==='ready');assert.equal(posts,0);assert.equal(await loc('bac-key').inputValue(),'');await click('bac-test-run');await page.waitForFunction(()=>document.querySelector('#bac-status').dataset.state==='refused'&&!document.querySelector('#bac-prepare').disabled);assert.match(await loc('bac-status').textContent(),/QUOTA/);assert.equal(posts,1);assert.doesNotMatch(await page.locator('body').innerText(),/TEST_ONLY_MATURITY_CANARY/);assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage,...sessionStorage}).includes('TEST_ONLY_MATURITY_CANARY')),false);adverse('provider_quota_and_credential_isolation');
    await start();independentReplay(entry.id,await pair());mark('deterministic_fallback_after_failure');
   }
   stage='accessibility';const measure=()=>page.evaluate(()=>({viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,offenders:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return e.getClientRects().length&&r.width>0&&(r.right>innerWidth||r.left<0)&&getComputedStyle(e).position!=='fixed';}).slice(0,25).map(e=>({tag:e.tagName,id:e.id,cls:typeof e.className==='string'?e.className.slice(0,100):'',left:Math.round(e.getBoundingClientRect().left),right:Math.round(e.getBoundingClientRect().right),width:Math.round(e.getBoundingClientRect().width),scroll:e.scrollWidth})),intrinsic:[...document.querySelectorAll('body *')].filter(e=>e.getClientRects().length&&e.clientWidth>0&&e.scrollWidth>e.clientWidth&&getComputedStyle(e).overflowX==='visible').sort((a,b)=>(b.scrollWidth-b.clientWidth)-(a.scrollWidth-a.clientWidth)).slice(0,20).map(e=>({tag:e.tagName,id:e.id,cls:typeof e.className==='string'?e.className.slice(0,80):'',client:e.clientWidth,scroll:e.scrollWidth,right:Math.round(e.getBoundingClientRect().right),parent:e.parentElement?.id||e.parentElement?.className?.toString().slice(0,80)||e.parentElement?.tagName,display:getComputedStyle(e).display,tracks:getComputedStyle(e).gridTemplateColumns,children:[...e.children].slice(0,8).map(c=>({tag:c.tagName,id:c.id,client:c.clientWidth,scroll:c.scrollWidth,width:Math.round(c.getBoundingClientRect().width)}))}))}));row.reflow=await measure();assert.ok(row.reflow.documentWidth<=row.reflow.viewport,'horizontal overflow '+JSON.stringify(row.reflow));assert.equal(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),true);
   assert.equal(await page.locator('main').count(),1);assert.equal(await page.locator('h1').count(),1);const ids=await page.locator('[id]').evaluateAll(xs=>xs.map(x=>x.id));assert.equal(new Set(ids).size,ids.length,'duplicate IDs');
   const unnamed=await page.locator('#pivot-journey button:not([disabled]),#pivot-journey input:not([disabled]),#pivot-journey select:not([disabled]),#pivot-journey summary').evaluateAll(xs=>xs.filter(e=>e.getClientRects().length).filter(e=>!(e.getAttribute('aria-label')||[...e.labels??[]].map(l=>l.textContent).join(' ')||e.textContent||e.getAttribute('title')||'').trim()).map(e=>e.id||e.tagName));assert.deepEqual(unnamed,[]);mark('selected_accessibility_checks');
   stage='automated_accessibility';
   // Audit the actual visible state reached by the journey, not a separate fixture.
   // Local development-only scanner; no network injection, rule exclusions or disabled rules.
   await page.addScriptTag({content:axe.source});
   row.accessibility=await page.evaluate(async()=>{
    const result=await window.axe.run(document);
    const project=rules=>rules.map(r=>({id:r.id,impact:r.impact??null,tags:r.tags,nodes:r.nodes.map(n=>({target:n.target,impact:n.impact??null}))}));
    return {version:result.testEngine.version,violations:project(result.violations),incomplete:project(result.incomplete),passes:result.passes.map(r=>r.id),inapplicable:result.inapplicable.map(r=>r.id)};
   });
   assert.equal(row.accessibility.version,axe.version);assert.ok(row.accessibility.passes.length>0,'No accessibility rules evaluated');
   const severe=row.accessibility.violations.filter(r=>['critical','serious'].includes(r.impact)||r.nodes.some(n=>['critical','serious'].includes(n.impact)));
   assert.deepEqual(severe,[],'Critical/serious automated accessibility violations '+JSON.stringify(severe));
   mark('severity_classified_accessibility');
   assert.deepEqual(errors,[]);assert.deepEqual(row.contacts,[]);row.status='passed';await page.screenshot({path:path.join(out,entry.id+'.png'),fullPage:false});
  }catch(e){row.status='failed';row.stage=stage;row.failure=String(e?.message??e).slice(0,1800);if(page&&stage.startsWith('U03'))row.reviewFailure=await page.locator('#review-status').textContent().catch(()=>null);try{await page?.screenshot({path:path.join(out,entry.id+'-failure.png')});}catch{}}
  finally{row.elapsedMs=Math.round(performance.now()-began);row.pageErrors=errors.length;await context?.close().catch(()=>{});save();console.log('MATURITY_CASE '+JSON.stringify({id:row.id,status:row.status,stage:row.stage,checks:row.checks,elapsedMs:row.elapsedMs,failure:row.failure,reviewFailure:row.reviewFailure,accessibility:row.accessibility?{version:row.accessibility.version,violations:row.accessibility.violations,incompleteCount:row.accessibility.incomplete.length,passes:row.accessibility.passes.length}:undefined,firstActionMs:row.firstActionMs,reflow:row.reflow?.documentWidth>row.reflow?.viewport?row.reflow:undefined}));}
 }
 }finally{await browser?.close();await close(publisher.server);await close(app.server);save();}
 if(rows.length!==36||rows.some(r=>r.status!=='passed'))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
