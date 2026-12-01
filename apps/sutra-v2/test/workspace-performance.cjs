// Cold load on real Chromium, synthetic phone and network profile. No external traffic.
const {chromium,devices}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),http=require('node:http'),zlib=require('node:zlib'),{execFileSync}=require('node:child_process');
(async()=>{
 const dist=path.resolve(__dirname,'../dist'),out=path.resolve(__dirname,'../test-output');fs.mkdirSync(out,{recursive:true});
 const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.wasm':'application/wasm'};
 const server=http.createServer((req,res)=>{try{const file=path.resolve(dist,new URL(req.url,'http://127.0.0.1').pathname==='/'?'index.html':'.'+new URL(req.url,'http://127.0.0.1').pathname);if(!file.startsWith(dist+path.sep)||!fs.statSync(file).isFile())throw Error();const data=fs.readFileSync(file),type=mime[path.extname(file)]||'application/octet-stream',compress=/text|json|svg/.test(type)&&/gzip/.test(req.headers['accept-encoding']||'');const body=compress?zlib.gzipSync(data):data;res.writeHead(200,{'Content-Type':type,'Content-Length':body.length,'Cache-Control':'no-store',...(compress?{'Content-Encoding':'gzip'}:{})});res.end(body);}catch{res.writeHead(404);res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({headless:true}),rows=[],version=browser.version();let coreBench=null;
 try{for(const profile of [{name:'desktop',context:{viewport:{width:1440,height:900}},cpu:1,latency:0,down:10000000},{name:'Pixel 5 emulation',context:{...devices['Pixel 5']},cpu:4,latency:150,down:125000}]){for(let run=1;run<=3;run++){
 const c=await browser.newContext({...profile.context,reducedMotion:'no-preference',serviceWorkers:'block'}),p=await c.newPage(),cdp=await c.newCDPSession(p),failures=[],external=[];let bytes=0,requests=0;
 await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:profile.latency,downloadThroughput:profile.down,uploadThroughput:profile.down});await cdp.send('Emulation.setCPUThrottlingRate',{rate:profile.cpu});
 cdp.on('Network.loadingFinished',e=>{bytes+=e.encodedDataLength;requests++;});p.on('pageerror',e=>failures.push(e.message));p.on('request',r=>{if(new URL(r.url()).origin!==origin)external.push(r.url());});
 await p.addInitScript(()=>{const original=window.requestAnimationFrame;window.__sutraFrames=0;window.requestAnimationFrame=function(cb){return original.call(window,t=>{window.__sutraFrames++;cb(t);});};
  const metrics={lcp:null,shifts:[],events:[]};window.__sutraLabVitals=metrics;
  const observe=(type,callback,options={})=>{if(!PerformanceObserver.supportedEntryTypes.includes(type))return;try{new PerformanceObserver(list=>callback(list.getEntries())).observe({type,buffered:true,...options});}catch{}};
  observe('largest-contentful-paint',entries=>{for(const e of entries)metrics.lcp=e.startTime;});
  observe('layout-shift',entries=>{for(const e of entries)if(!e.hadRecentInput)metrics.shifts.push({time:e.startTime,value:e.value,sources:(e.sources??[]).slice(0,5).map(s=>({node:s.node?.id||s.node?.tagName||'unknown',previous:{x:s.previousRect.x,y:s.previousRect.y,width:s.previousRect.width,height:s.previousRect.height},current:{x:s.currentRect.x,y:s.currentRect.y,width:s.currentRect.width,height:s.currentRect.height}}))});});
  observe('event',entries=>{for(const e of entries)if(e.interactionId)metrics.events.push({id:e.interactionId,duration:e.duration});},{durationThreshold:16});});
 const start=performance.now();await p.goto(origin,{waitUntil:'load',timeout:60000});const explore=p.locator('#orb-explore');await explore.waitFor({state:'visible',timeout:30000});const interactiveMs=Math.round(performance.now()-start);
 const t=performance.now();await explore.click();await p.locator('#orb-autonomous-objective').fill('Measure interactive workspace');const inputMs=Math.round(performance.now()-t);
 await p.waitForTimeout(1800);const f1=await p.evaluate(()=>window.__sutraFrames);await p.waitForTimeout(1000);const f2=await p.evaluate(()=>window.__sutraFrames);
 const vitals=await p.evaluate(()=>{const m=window.__sutraLabVitals,byId=new Map();for(const e of m.events)byId.set(e.id,Math.max(byId.get(e.id)??0,e.duration));let cls=0,windowValue=0,start=null,last=null;for(const e of m.shifts){if(start===null||e.time-last>1000||e.time-start>5000){start=e.time;windowValue=0;}windowValue+=e.value;last=e.time;cls=Math.max(cls,windowValue);}return {lcpMs:m.lcp===null?null:Math.round(m.lcp),cls:Number(cls.toFixed(4)),maxObservedInteractionMs:byId.size?Math.max(...byId.values()):null,observedInteractions:byId.size,largestLayoutShifts:[...m.shifts].sort((a,b)=>b.value-a.value).slice(0,3)};});
 const row={...vitals,profile:profile.name,run,cpuSlowdown:profile.cpu,latencyMs:profile.latency,downloadBytesPerSecond:profile.down,viewport:p.viewportSize(),interactiveMs,inputMs,transferBytes:bytes,requests,idleFrames:f2-f1,externalRequests:external.length,errors:failures};rows.push(row);console.log(JSON.stringify(row));assert.deepEqual(failures,[]);assert.deepEqual(external,[]);assert.ok(interactiveMs<30000);assert.ok(bytes<3*1024*1024);assert.ok(f2-f1<=5,'idle animation must stop');await c.close();
 }}
 const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'}),page=await context.newPage(),external=[],errors=[];
 try{
  page.on('request',r=>{if(new URL(r.url()).origin!==origin)external.push(r.url());});page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin);
  coreBench=await page.evaluate(async()=>{
   const api=await import('/knowledge-runtime.js'),samples={},size={};
   const demand=(ok,label)=>{if(!ok)throw Error('Core benchmark correctness: '+label);};
   function graph(lanes,chain,root='1'){
    const nodes=[];for(let lane=0;lane<lanes;lane++){
     const a='root_'+lane,b='one_'+lane;for(const [id,value] of [[a,root],[b,'1']])nodes.push({id,kind:'input',value,dimension:[0,0,0],basis:'Synthetic performance declaration'});
     let prior=a;for(let i=0;i<chain;i++){const id='lane_'+lane+'_n'+i;nodes.push({id,kind:'derive',op:'add',args:[prior,b]});prior=id;}
    }return JSON.stringify({schemaVersion:1,nodes});
   }
   const fixtures={small:graph(1,1),standard:graph(4,6),larger:graph(16,14),capsule:graph(1,6),corrected:graph(1,6,'2')};
   const call=(operation,input)=>api.executeCore(JSON.stringify({profile:api.coreContract.profile,operation,input}));
   const validateGraph=(r,n,id,value)=>r.status==='completed'&&r.authority==='NONE'&&r.result.report.receipts.length===n&&r.result.report.receipts.find(x=>x.id===id)?.outcome.value===value;
   const time=async(name,fn,valid)=>{const t=performance.now(),result=await fn(),ms=performance.now()-t;demand(valid(result),name);(samples[name]??=[]).push(ms);return result;};
   const initial=await call('evaluate_graph',{graphText:fixtures.standard});demand(validateGraph(initial,32,'lane_3_n5','7/1'),'warmup');
   const encode=new TextEncoder();for(const [k,v] of Object.entries(fixtures))size[k+'GraphBytes']=encode.encode(v).length;
   for(let i=0;i<30;i++){
    await time('smallGraph',()=>call('evaluate_graph',{graphText:fixtures.small}),r=>validateGraph(r,3,'lane_0_n0','2/1'));
    const standard=await time('standardGraph',()=>call('evaluate_graph',{graphText:fixtures.standard}),r=>validateGraph(r,32,'lane_3_n5','7/1'));
    await time('largerGraph',()=>call('evaluate_graph',{graphText:fixtures.larger}),r=>validateGraph(r,256,'lane_15_n13','15/1'));
    await time('standardReplay',()=>call('replay_graph',{graphText:fixtures.standard,reportText:standard.result.reportText}),r=>r.status==='completed'&&r.result===true&&r.authority==='NONE');
    const capsule=await time('capsuleCreate',()=>api.createComputationalCapsule(JSON.stringify({kind:'exact_graph',graphText:fixtures.capsule})),r=>typeof r.expectedDigest==='string');
    size.capsuleBytes=encode.encode(capsule.capsuleText).length;
    await time('capsuleImportAndReplay',()=>api.verifyComputationalCapsule(capsule.capsuleText,capsule.expectedDigest),r=>r.status==='VERIFIED'&&r.parentDigest===null);
    const host=api.createComputationalRevisionHost({currentPin:()=>capsule.expectedDigest,decide:()=> 'allow'});
    const preview=await time('revisionPreview',()=>host.preview(capsule.capsuleText,capsule.expectedDigest,JSON.stringify({kind:'correct',graphText:fixtures.corrected})),r=>r.parentDigest===capsule.expectedDigest&&r.decisionAuthority==='NONE');
    const child=await time('approvedCorrection',async()=>{const token=await host.approve(preview);demand(token!==null,'local approval');return host.apply(token);},r=>r.expectedDigest===preview.child.expectedDigest);
    const revised=await api.verifyComputationalCapsule(child.capsuleText,child.expectedDigest);demand(revised.status==='VERIFIED'&&revised.parentDigest===capsule.expectedDigest&&JSON.parse(revised.state.result.reportText).receipts.find(x=>x.id==='lane_0_n5')?.outcome.value==='8/1','corrected capsule replay');
    host.revoke();
   }
   return {samples,size,memory:performance.memory?{usedJSHeapSize:performance.memory.usedJSHeapSize,qualification:'Chromium coarse snapshot, not peak or per-operation allocation'}:null};
  });
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  const percentile=(values,q)=>[...values].sort((a,b)=>a-b)[Math.ceil(values.length*q)-1];
  coreBench.summary=Object.entries(coreBench.samples).map(([operation,values])=>{assert.equal(values.length,30);const p95=percentile(values,.95),target=operation==='smallGraph'?500:operation==='standardReplay'?3000:null;return {operation,samples:values.length,p50Ms:percentile(values,.5),p95Ms:p95,maxMs:Math.max(...values),failures:0,targetMs:target,targetMet:target===null?null:p95<target};});
  coreBench.entryRawBytes=fs.statSync(path.join(dist,'knowledge-runtime.js')).size;coreBench.entryGzipBytes=zlib.gzipSync(fs.readFileSync(path.join(dist,'knowledge-runtime.js'))).length;
  coreBench.scope='30 warm deterministic samples per operation inside the actual built Chromium module; 3/32/256 graph nodes, 8-node capsules; entry bytes exclude imported chunks; no model latency, physical device, network capacity or cold-cache claim.';
 }finally{await context.close();}
 }finally{await browser.close();await new Promise(r=>server.close(r));}
 const p75=values=>{const xs=values.filter(Number.isFinite).sort((a,b)=>a-b);return xs.length?xs[Math.ceil(xs.length*.75)-1]:null;};
 const labSummary=[...new Set(rows.map(x=>x.profile))].map(profile=>{const r=rows.filter(x=>x.profile===profile);return {profile,samples:r.length,lcpP75Ms:p75(r.map(x=>x.lcpMs)),clsP75:p75(r.map(x=>x.cls)),observedInteractionP75Ms:p75(r.map(x=>x.maxObservedInteractionMs)),interactionSamples:r.filter(x=>x.maxObservedInteractionMs!==null).length};});
 const report={schema:'sutra-workspace-performance/v1',labSummary,coreBench,environment:{cpu:require('node:os').cpus()[0]?.model??null,logicalCpus:require('node:os').cpus().length,ramBytes:require('node:os').totalmem()},revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),browser:'Chromium '+version,platform:process.platform,scope:'cold lab contexts; three samples per profile; device/network emulated; LCP and CLS lab observations; maximum observed Event Timing duration is a proxy, not field INP; null when no qualifying event; no physical phone or production CDN',rows};fs.writeFileSync(path.join(out,'workspace-performance.json'),JSON.stringify(report,null,2));console.log('PERFORMANCE_REPORT '+JSON.stringify(report));
})().catch(e=>{console.error(e);process.exitCode=1;});
