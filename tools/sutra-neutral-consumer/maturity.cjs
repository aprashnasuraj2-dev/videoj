// PIV-046 candidate harness. Consumers run in separate clean-room Node and browser environments.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{spawnSync,execFileSync}=require('node:child_process'),{createRequire}=require('node:module'),{performance}=require('node:perf_hooks');
const root=path.resolve(__dirname,'../..'),app=path.join(root,'apps/sutra-v2'),dist=path.join(app,'dist'),out=path.join(app,'test-output','core-integration-maturity');
const {chromium}=createRequire(path.join(app,'package.json'))('playwright');fs.mkdirSync(out,{recursive:true});
const sha=b=>'sha256:'+crypto.createHash('sha256').update(b).digest('hex'),inventoryBytes=fs.readFileSync(path.join(dist,'release-inventory.json')),inventory=JSON.parse(inventoryBytes),build=JSON.parse(fs.readFileSync(path.join(dist,'build-info.json')));
assert.equal(build.sourceCommit,execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim());
const assets=new Map(inventory.files.map(x=>[x.path,x]));assert.equal(assets.size,inventory.files.length);
const readAsset=name=>{const entry=assets.get(name);assert.ok(entry,'asset '+name);const b=fs.readFileSync(path.join(dist,name));assert.equal(sha(b),entry.sha256);return b;};
const contract=JSON.parse(readAsset('sutra-core-contract.json')),operations=Object.keys(contract.operations),make=(operation,input)=>JSON.stringify({profile:contract.profile,operation,input});
const listen=h=>new Promise((ok,reject)=>{const server=http.createServer(h);server.once('error',reject);server.listen(0,'127.0.0.1',()=>ok({server,origin:'http://127.0.0.1:'+server.address().port}));}),close=s=>new Promise(r=>{s.closeAllConnections();s.close(r);});
const graph=(nodes)=>JSON.stringify({schemaVersion:1,nodes}),input=(id,value,dimension=[0,0,0])=>({id,kind:'input',value,dimension,basis:'Declared synthetic input'}),derive=(id,op,args)=>({id,kind:'derive',op,args});
(async()=>{
 const {buildCoreSample}=await import('../../apps/sutra-v2/src/pivot-core-explorer.js');
 // The harness prepares data-only fixture requests; neither consumer imports this producer.
 const cases=[];for(const operation of operations)cases.push({id:'positive_'+operation,request:await buildCoreSample(operation),expect:'completed'});
 const add=(id,request,expect='refused')=>cases.push({id,request,expect});
 const base=graph([input('a','2'),input('b','3'),derive('sum','add',['a','b'])]);
 add('invalid_json','{');add('duplicate_key','{"profile":"sutra-core/v1","operation":"evaluate_graph","operation":"fetch","input":{}}');
 add('unknown_profile',JSON.stringify({profile:'sutra-core/v999',operation:'evaluate_graph',input:{graphText:base}}));
 add('unknown_operation',make('remote_execute',{}));add('extra_envelope_authority',JSON.stringify({profile:contract.profile,operation:'evaluate_graph',input:{graphText:base},authority:'ALL'}));
 add('missing_input',make('evaluate_graph',{}));add('extra_input',make('evaluate_graph',{graphText:base,authority:'ALL'}));add('array_envelope','[]');
 add('excess_depth',JSON.stringify({profile:contract.profile,operation:'evaluate_graph',input:{x:'['.repeat(30)}}).replace('"'+ '['.repeat(30)+'"','['.repeat(30)+'0'+']'.repeat(30)));
 add('oversized_ascii',make('evaluate_graph',{graphText:'x'.repeat(262144)}));add('oversized_utf8',make('evaluate_graph',{graphText:'é'.repeat(140000)}));
 add('malformed_graph',make('evaluate_graph',{graphText:'not a graph'}));add('graph_cycle',make('evaluate_graph',{graphText:graph([input('a','1'),derive('b','add',['a','b'])])}));
 add('duplicate_node',make('evaluate_graph',{graphText:graph([input('a','1'),input('a','2')])}));
 add('unknown_dependency',make('evaluate_graph',{graphText:graph([input('a','1'),derive('b','add',['a','missing'])])}));
 add('invalid_rational',make('evaluate_graph',{graphText:graph([input('a','1/0')])}));
 add('dimension_mismatch',make('evaluate_graph',{graphText:graph([input('a','1',[1,0,0]),input('b','1',[0,1,0]),derive('sum','add',['a','b'])])}),'completed');
 add('division_by_zero',make('evaluate_graph',{graphText:graph([input('a','1'),input('b','0'),derive('ratio','div',['a','b'])])}),'completed');
 add('false_replay',make('replay_graph',{graphText:base,reportText:'{}'}),'completed');
 add('invalid_artifact',make('replay_investigation',{artifact:{}}));add('bad_challenge_limit',make('challenge_claim',{artifact:{},maxScenarios:99}));
 const sample=JSON.parse(cases.find(c=>c.id==='positive_replay_investigation').request);add('stale_investigation_pin',make('replay_investigation',{artifact:{...sample.input.artifact,versionDigest:'sha256:'+'0'.repeat(64)}}));
 add('bad_revision_shape',make('preview_revision',{parent:sample.input.artifact,child:{}}));add('missing_capsule_pin',make('verify_proof_capsule',{capsuleText:'{}'}));
 assert.equal(cases.filter(c=>!c.id.startsWith('positive_')).length,24);
 const planPin=sha(JSON.stringify(cases)),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'sutra-clean-consumer-'));let browser,servers=[],mode='normal';
 const report={schema:'sutra-clean-integration-maturity/v1',sourceRevision:build.sourceCommit,inventoryPin:sha(inventoryBytes),contractPin:sha(readAsset('sutra-core-contract.json')),planPin,operations,plannedCases:cases.map(c=>({id:c.id,requestPin:sha(c.request),expect:c.expect})),authority:'NONE',qualification:'Two maintainer-authored consumers and controlled local origins; no independent ownership, deployment or live-provider claim.'};
 const save=()=>fs.writeFileSync(path.join(out,'integration.json'),JSON.stringify(report,null,2));
 try{
  const t=performance.now();
  const {buildCoreKit}=await import('../sutra-open-kit/core-kit.mjs');
  const {verify}=await import('../sutra-open-kit/core-kit-verify.mjs');
  const kitDir=path.join(tmp,'sdk-kit'),kit=await buildCoreKit(kitDir);
  await verify(kitDir);
  const kitFiles=new Set(kit.files.map(f=>f.path));
  const kitRead=name=>{assert.ok(kitFiles.has(name),'SDK closure: '+name);const bytes=fs.readFileSync(path.join(kitDir,name));assert.equal(sha(bytes),kit.files.find(f=>f.path===name).sha256);return bytes;};
  // Retain the exact tested developer distribution, before consumer setup adds files.
  const retained=path.join(out,'sdk-kit');fs.mkdirSync(retained,{recursive:false});fs.cpSync(kitDir,retained,{recursive:true});await verify(retained);
  const quick=spawnSync(process.execPath,['example.mjs','./knowledge-runtime.js'],{cwd:kitDir,encoding:'utf8',timeout:30000});assert.equal(quick.status,0,quick.stderr);
  report.sdkKit={files:kit.files.length,bytes:kit.files.reduce((n,f)=>n+f.bytes,0),releaseInventoryPin:kit.releaseInventoryPin,manifestPin:sha(fs.readFileSync(path.join(kitDir,'MANIFEST.json'))),quickstart:JSON.parse(quick.stdout)};
  for(const name of kit.files.map(x=>x.path).filter(name=>name==='knowledge-runtime.js'||name==='knowledge-runtime.d.ts'||name==='sutra-core-contract.json'||/^assets\/[A-Za-z0-9_-]+\.js$/.test(name))){
   const dest=path.join(tmp,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,kitRead(name));
  }
  // Verify that the detached kit refuses a byte change without modifying the retained copy.
  const tamper=path.join(kitDir,'knowledge-runtime.js');fs.appendFileSync(tamper,'\n// tamper canary\n');await assert.rejects(()=>verify(kitDir));fs.writeFileSync(tamper,readAsset('knowledge-runtime.js'));await verify(kitDir);
  report.sdkKit.tamperRefused=true;
  for(const name of ['maturity-node-consumer.mjs','core-sdk-consumer.mts'])fs.copyFileSync(path.join(__dirname,name),path.join(tmp,name));
  fs.writeFileSync(path.join(tmp,'maturity-requests.json'),JSON.stringify(cases));fs.writeFileSync(path.join(tmp,'package.json'),'{"name":"sutra-clean-consumer","version":"1.0.0","type":"module","private":true}');
  const installed=spawnSync('npm',['install','--offline','--ignore-scripts','--no-audit','--no-fund'],{cwd:tmp,encoding:'utf8',timeout:30000});assert.equal(installed.status,0,installed.stderr);report.cleanSetupMs=performance.now()-t;
  const tsc=process.env.SUTRA_MATURITY_TSC;assert.ok(tsc&&path.isAbsolute(tsc),'Set SUTRA_MATURITY_TSC to the exact installed TypeScript 5.8.3 compiler entry');
  const version=spawnSync(process.execPath,[tsc,'--version'],{cwd:tmp,encoding:'utf8'});assert.equal(version.stdout.trim(),'Version 5.8.3');
  const typed=spawnSync(process.execPath,[tsc,'--strict','--noEmit','--target','ES2022','--module','NodeNext','--moduleResolution','NodeNext','core-sdk-consumer.mts'],{cwd:tmp,encoding:'utf8',timeout:30000});assert.equal(typed.status,0,typed.stdout+'\n'+typed.stderr);report.typecheck={compiler:version.stdout.trim(),strict:true,noEmit:true,negativeExpectations:7,passed:true};
  const node=spawnSync(process.execPath,['maturity-node-consumer.mjs'],{cwd:tmp,encoding:'utf8',maxBuffer:32*1024*1024,timeout:90000});assert.ok(node.stdout,'Node consumer produced no report');const nodeResult=JSON.parse(node.stdout);report.node={operations:nodeResult.operations,rows:nodeResult.rows.map(({result,...r})=>({...r,resultPin:result?sha(JSON.stringify(result)):null}))};save();assert.equal(node.status,0,node.stderr);
  const sdk=await listen((req,res)=>{try{const name=new URL(req.url,'http://localhost').pathname.slice(1);assert.ok(req.method==='GET'&&(name==='knowledge-runtime.js'||name==='sutra-core-contract.json'||/^assets\/[A-Za-z0-9_-]+\.js$/.test(name)));res.writeHead(200,{'Content-Type':name.endsWith('.json')?'application/json':'text/javascript','Access-Control-Allow-Origin':'*','Cache-Control':'no-store'});res.end(kitRead(name));}catch{res.writeHead(404);res.end();}});servers.push(sdk.server);
  const {coreObservationFiles}=await import('../../tools/sutra-knowledge-publisher/core-observation.mjs');
  // Contract pinned before generating the held-out alternative. No Core modification after selection.
  const publisherContacts=[];
  // Use the real static peer build for the normal reference; no substitute manifest.
  execFileSync(process.execPath,['scripts/build.mjs'],{cwd:path.join(root,'apps/sutra-peer'),stdio:'pipe'});
  const guideDir=path.join(root,'apps/sutra-peer/dist');
  async function publisher(label,alternate){const generated=await coreObservationFiles({alternate});const files=label==='reference'?Object.fromEntries(Object.keys(generated).map(name=>[name,fs.readFileSync(path.join(guideDir,name.slice(1)),'utf8')])):generated;if(label==='reference'){assert.deepEqual(JSON.parse(files['/agents/agent-manifest.json']).core,JSON.parse(generated['/agents/agent-manifest.json']).core);for(const name of Object.keys(generated).filter(n=>!n.endsWith('agent-manifest.json')))assert.equal(files[name],generated[name]);report.guidePublicationPins=Object.fromEntries(Object.entries(files).map(([name,bytes])=>[name,sha(bytes)]));}const p=await listen((req,res)=>{const selected=label==='reference'?mode:'normal';publisherContacts.push({label,mode:selected,path:req.url,method:req.method,credential:!!(req.headers.cookie||req.headers.authorization||req.headers.referer)});
   if(req.method!=='GET'||!Object.hasOwn(files,req.url)||selected==='missing'&&req.url.endsWith('manifest.json')){res.writeHead(404);return res.end();}
   let body=files[req.url];if(req.url.endsWith('manifest.json')&&['origin','version'].includes(selected)){const x=JSON.parse(body);if(selected==='origin')x.core.observations[0].url='https://wrong.example/knowledge/grouped-breakdown.capsule.json';else x.core.profile='sutra-core/v999';body=JSON.stringify(x);}
   if(selected==='contract'&&req.url==='/sutra-core-contract.json')body='{}';if(selected==='tamper'&&req.url.endsWith('.capsule.json'))body+=' ';
   const send=()=>{if(res.destroyed)return;res.writeHead(200,{'Content-Type':'application/json',...(selected==='cors'?{}:{'Access-Control-Allow-Origin':'*'}),'Cache-Control':'no-store'});res.end(body);};
   if(selected==='timeout')setTimeout(send,800);else send();
  });servers.push(p.server);return p.origin;}
  const reference=await publisher('reference',false),heldout=await publisher('heldout',true);
  const consumerScript=fs.readFileSync(path.join(__dirname,'maturity-browser-consumer.js'));
  const consumer=await listen((req,res)=>{const u=new URL(req.url,'http://localhost');if(u.pathname==='/mode'&&req.method==='POST'){const selected=u.searchParams.get('value');if(!['normal','missing','contract','origin','version','cors','timeout','tamper'].includes(selected)){res.writeHead(400);return res.end();}mode=selected;res.writeHead(204);return res.end();}
   const data={'/':'<!doctype html><html lang="en"><title>Neutral Core consumer</title><p id="status">running</p><pre id="output"></pre><script src="/consumer.js"></script>','/consumer.js':consumerScript,'/config.json':JSON.stringify({sdkOrigin:sdk.origin,publishers:{reference,heldout}}),'/requests.json':JSON.stringify(cases)}[u.pathname];if(req.method!=='GET'||data===undefined){res.writeHead(404);return res.end();}
   res.writeHead(200,{'Content-Type':u.pathname==='/'?'text/html':u.pathname.endsWith('.js')?'text/javascript':'application/json','Content-Security-Policy':"default-src 'self'; script-src 'self' "+sdk.origin+"; connect-src 'self' "+[sdk.origin,reference,heldout].join(' ')+"; object-src 'none'; base-uri 'none'"});res.end(data);
  });servers.push(consumer.server);
  browser=await chromium.launch({headless:true});const context=await browser.newContext({serviceWorkers:'block'}),page=await context.newPage(),outside=[],pageErrors=[];
  await context.route('**/*',route=>{const u=new URL(route.request().url());if([sdk.origin,reference,heldout,consumer.origin].includes(u.origin))return route.continue();outside.push(u.origin);return route.abort();});
  page.on('pageerror',()=>pageErrors.push('pageerror'));await page.goto(consumer.origin);await page.waitForFunction(()=>document.getElementById('status').textContent!=='running',null,{timeout:120000});assert.equal(await page.locator('#status').textContent(),'completed',await page.locator('#output').textContent());const browserResult=JSON.parse(await page.locator('#output').textContent());
  report.browser={version:browser.version(),operations:browserResult.operations,rows:browserResult.rows.map(({result,...r})=>({...r,resultPin:result?sha(JSON.stringify(result)):null})),providerRows:browserResult.providerRows};report.origins={sdk:sdk.origin,reference,heldout,consumer:consumer.origin};report.publisherContacts=publisherContacts;report.lifecycle=browserResult.lifecycle??null;report.unexpectedOrigins=outside;report.pageErrors=pageErrors;save();
  assert.deepEqual(browserResult.operations,operations);assert.deepEqual(nodeResult.operations,operations);assert.deepEqual(browserResult.rows.map(r=>r.id),cases.map(c=>c.id));assert.deepEqual(nodeResult.rows.map(r=>r.id),cases.map(c=>c.id));
  assert.ok(browserResult.rows.every(r=>r.status==='passed'));assert.ok(browserResult.providerRows.every(r=>r.status==='passed'),JSON.stringify(browserResult.providerRows.filter(r=>r.status!=='passed')));
  for(let i=0;i<cases.length;i++)assert.deepEqual(browserResult.rows[i].result,nodeResult.rows[i].result,'consumer parity '+cases[i].id);
  const result=id=>nodeResult.rows.find(r=>r.id===id).result.result;
  assert.equal(result('positive_evaluate_graph').report.receipts.find(r=>r.id==='converted_value').outcome.value,'3/2');assert.equal(result('positive_replay_graph'),true);assert.equal(result('false_replay'),false);assert.equal(result('dimension_mismatch').report.receipts.find(r=>r.id==='sum').outcome.status,'incompatible');assert.equal(result('division_by_zero').report.receipts.find(r=>r.id==='ratio').outcome.status,'indeterminate');
  const replayBundle={cases:[{id:'education',graph:JSON.parse(cases.find(c=>c.id==='positive_evaluate_graph').request).input.graphText,report:result('positive_evaluate_graph').reportText,expected:true},{id:'stale',graph:base,report:result('positive_evaluate_graph').reportText,expected:false}]};
  const life=browserResult.lifecycle;assert.ok(life&&life.authority==='NONE');assert.equal(sha(life.original.capsuleText),life.original.pin);assert.equal(sha(life.corrected.capsuleText),life.corrected.pin);assert.equal(life.corrected.parentPin,life.original.pin);
  replayBundle.cases.push({id:'original',graph:life.original.graphText,report:life.original.reportText,expected:true},{id:'corrected',graph:life.corrected.graphText,report:life.corrected.reportText,expected:true},{id:'stale_revision',graph:life.corrected.graphText,report:life.original.reportText,expected:false});
  const file=path.join(tmp,'replay.json');fs.writeFileSync(file,JSON.stringify(replayBundle));report.independentReplay=JSON.parse(execFileSync('python3',['-I','-B',path.join(root,'packages/sutra-knowledge/reference/verify.py'),file],{encoding:'utf8',timeout:10000}));assert.deepEqual(report.independentReplay.cases.map(r=>r.accepted),[true,false,true,true,false]);assert.deepEqual(outside,[]);assert.deepEqual(pageErrors,[]);assert.ok(publisherContacts.every(r=>r.method==='GET'&&!r.credential));
  report.status='candidate_pass';save();console.log('CORE_SDK_KIT '+JSON.stringify({revision:build.sourceCommit,files:report.sdkKit.files,bytes:report.sdkKit.bytes,manifestPin:report.sdkKit.manifestPin,tamperRefused:report.sdkKit.tamperRefused}));console.log('CORE_INTEGRATION_MATURITY '+JSON.stringify({revision:build.sourceCommit,operations:operations.length,positiveExecutions:operations.length*2,coreAdverseCases:24,providerCases:browserResult.providerRows.length,origins:4,typecheck:report.typecheck.passed,independentReplayCases:report.independentReplay.cases.length,status:report.status}));
 }catch(e){report.status='failed';report.error=String(e?.message??e).slice(0,1000);save();throw e;}
 finally{await browser?.close();for(const s of servers.reverse())await close(s);fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
