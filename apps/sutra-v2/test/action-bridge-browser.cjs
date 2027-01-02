const {createRequire}=require('node:module'),path=require('node:path'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {chromium}=createRequire(path.resolve(__dirname,'../package.json'))('playwright');
const dist=path.resolve(__dirname,'../dist'),out=path.resolve(__dirname,'../test-output');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json'};
const open=(host,handler)=>new Promise((resolve,reject)=>{const server=http.createServer(handler);server.once('error',reject);server.listen(0,host,()=>resolve(server));});
(async()=>{
 let browser,publisher,caller,holdKnowledge=false,heldResponses=0,closedResponses=0;const contacts=[],unexpected=[],errors=[];
 try{
  publisher=await open('127.0.0.1',(req,res)=>{
   const pathname=new URL(req.url,'http://127.0.0.1').pathname,rel='.'+decodeURIComponent(pathname),file=path.resolve(dist,rel);
   contacts.push({path:pathname,method:req.method,cookie:!!req.headers.cookie,authorization:!!req.headers.authorization,referer:!!req.headers.referer});
   if(holdKnowledge&&pathname==='/.well-known/sutra-knowledge.json'){heldResponses++;res.on('close',()=>closedResponses++);return;}
   try{
    if(!file.startsWith(dist+path.sep)||!fs.statSync(file).isFile()||!mime[path.extname(file)])throw Error();
    const headers={'Content-Type':mime[path.extname(file)],'Cache-Control':'no-store','Referrer-Policy':'no-referrer'};
    if(pathname==='/agents/bridge/action-bridge.html'||pathname.startsWith('/agents/bridge/'))headers['Content-Security-Policy']="default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors http://localhost:*; form-action 'none'; script-src 'self'; connect-src 'self'";
    res.writeHead(200,headers);res.end(fs.readFileSync(file));
   }catch{res.writeHead(404);res.end();}
  });
  const publisherOrigin='http://127.0.0.1:'+publisher.address().port;
  caller=await open('127.0.0.1',(req,res)=>{
   if(req.url!=='/'){res.writeHead(404);res.end();return;}
   res.writeHead(200,{'Content-Type':'text/html','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'unsafe-inline'; frame-src "+publisherOrigin+"; connect-src 'none'"});
   res.end('<!doctype html><title>Neutral caller</title><output id="status">starting</output><script>globalThis.result=(async()=>{const origin='+JSON.stringify(publisherOrigin)+',frame=document.createElement("iframe");frame.hidden=true;frame.src=origin+"/agents/bridge/action-bridge.html";document.body.append(frame);const ready=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error("READY_TIMEOUT")),5000);addEventListener("message",function on(e){if(e.source!==frame.contentWindow||e.origin!==origin||e.data?.protocol!=="nsdeploy-actions-v1"||e.data?.type!=="ready")return;clearTimeout(timer);removeEventListener("message",on);resolve();});});void ready;const channel=new MessageChannel(),pending=new Map();let seq=0;channel.port1.onmessage=e=>{const p=pending.get(e.data?.id);if(!p)return;pending.delete(e.data.id);e.data.ok?p.resolve(e.data.value):p.reject(Error(e.data.error));};frame.contentWindow.postMessage({protocol:"nsdeploy-actions-v1",type:"connect"},origin,[channel.port2]);const ask=(type,payload={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});channel.port1.postMessage({id,type,...payload});setTimeout(()=>{if(pending.delete(id))reject(Error("REQUEST_TIMEOUT"));},15000);});globalThis.bridgeAsk=ask;const catalog=await ask("catalog"),contract=await ask("execute",{name:"get_core_contract",args:{},requestId:"neutral-core-contract"}),graphText=JSON.stringify({schemaVersion:1,nodes:[{id:"a",kind:"input",value:"2",dimension:[0,0,0],basis:"declared synthetic value"},{id:"b",kind:"input",value:"3",dimension:[0,0,0],basis:"declared synthetic value"},{id:"c",kind:"derive",op:"add",args:["a","b"]}]}),compute=await ask("execute",{name:"execute_core",args:{requestText:JSON.stringify({profile:"sutra-core/v1",operation:"evaluate_graph",input:{graphText}})},requestId:"neutral-core-compute"}),replay=await ask("execute",{name:"execute_core",args:{requestText:JSON.stringify({profile:"sutra-core/v1",operation:"replay_graph",input:{graphText,reportText:compute.result.reportText}})},requestId:"neutral-core-replay"}),refusal=await ask("execute",{name:"execute_core",args:{requestText:JSON.stringify({profile:"sutra-core/v1",operation:"read_workspace",input:{}})},requestId:"neutral-core-refusal"}),value=await ask("execute",{name:"get_sutra_capabilities",args:{},requestId:"neutral-bridge-1"}),knowledge=await ask("execute",{name:"list_knowledge_links",args:{},requestId:"neutral-bridge-2"}),selected=knowledge.links.find(x=>x.domain==="finance")||knowledge.links[0],inspection=await ask("execute",{name:"inspect_knowledge_link",args:{id:selected.id},requestId:"neutral-bridge-3"}),challenge=await ask("execute",{name:"challenge_knowledge_link",args:{id:selected.id},requestId:"neutral-bridge-4"}),revision=await ask("execute",{name:"preview_knowledge_revision",args:{id:selected.id},requestId:"neutral-bridge-5"});document.querySelector("#status").textContent="done";return {catalog,contract,compute,replay,refusal,value,knowledge,inspection,challenge,revision};})()</script>');
  });
  const callerOrigin='http://localhost:'+caller.address().port;
  browser=await chromium.launch({headless:true,...(process.env.SUTRA_CHROMIUM_EXECUTABLE?{executablePath:process.env.SUTRA_CHROMIUM_EXECUTABLE}:{})});
  const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{const u=new URL(r.url());if(![callerOrigin,publisherOrigin].includes(u.origin))unexpected.push(r.url());});
  await page.goto(callerOrigin);const result=await page.evaluate(()=>globalThis.result);
  assert.deepEqual(result.catalog.map(x=>x.name),['get_core_contract','execute_core','get_sutra_capabilities','list_knowledge_links','inspect_knowledge_link','challenge_knowledge_link','preview_knowledge_revision','review_source_details']);assert.ok(result.catalog.every(x=>x.effect==='read'&&x.availability==='bridge'));
  const review=await page.evaluate(()=>globalThis.bridgeAsk("execute",{name:"review_source_details",args:{sourceText:"Deadline 20 December 2026; budget USD 1000.",candidateText:"Deadline 20 December 2027; budget USD 2000."},requestId:"neutral-source-review"}));
  assert.equal(review.authority,'NONE');assert.equal(review.status,'reviewed');assert.ok(review.review.conflicts.some(x=>x.category==='date'));assert.ok(review.review.conflicts.some(x=>x.category==='currencyAmount'));assert.ok(result.value.publicActions.includes('review_source_details'));
  const unchanged=await page.evaluate(()=>globalThis.bridgeAsk("execute",{name:"review_source_details",args:{sourceText:"Deadline 20 December 2026.",candidateText:"Deadline 2026-12-20."},requestId:"neutral-source-preserved"}));
  assert.equal(unchanged.review.conflicts.length,0);
  const invalidReview=await page.evaluate(()=>globalThis.bridgeAsk("execute",{name:"review_source_details",args:{sourceText:"x".repeat(991),candidateText:"y"},requestId:"neutral-source-invalid"}).then(()=>"unexpected success",e=>String(e.message)));assert.match(invalidReview,/Invalid action argument/);
  assert.equal(result.contract.profile,'sutra-core/v1');assert.equal(Object.keys(result.contract.operations).length,18);assert.equal(new Set(Object.values(result.contract.operations).map(x=>x.family)).size,6);assert.ok(Object.values(result.contract.operations).every(x=>x.authority==='NONE'&&x.execution==='deterministic-local'));
  assert.equal(result.compute.status,'completed');assert.equal(result.compute.authority,'NONE');assert.equal(result.compute.result.report.receipts.find(x=>x.id==='c').outcome.value,'5/1');
  assert.equal(result.replay.status,'completed');assert.equal(result.replay.result,true);assert.equal(result.replay.authority,'NONE');
  assert.equal(result.refusal.status,'refused');assert.equal(result.refusal.authority,'NONE');assert.equal(Object.hasOwn(result.refusal,'result'),false);
  assert.equal(result.value.brand,'SUTRA');assert.deepEqual(result.value.networks,['consumer','consumer_decision','sutra_verify','sutra_compute','sutra_opportunities']);assert.equal(result.value.directByok,true);assert.equal(result.value.publicMcpFacade,false);assert.equal(result.value.knowledgeProfile,'sutra-knowledge-link/v1');assert.equal(result.value.authority,'NONE');
  assert.equal(result.knowledge.profile,'sutra-knowledge-index/v1');assert.equal(result.knowledge.links.length,2);assert.equal(result.knowledge.authority,'NONE');
  assert.equal(result.inspection.profile,'sutra-knowledge-link/v1');assert.ok(result.knowledge.links.some(x=>x.id===result.inspection.id));assert.ok(result.inspection.dependsOn.length>=1);assert.equal(result.inspection.authority,'NONE');assert.match(result.inspection.qualification,/do not establish source truth/);assert.equal(result.challenge.profile,'sutra-public-knowledge-challenge/v1');assert.equal(result.challenge.descriptorId,result.inspection.id);assert.equal(result.challenge.authority,'NONE');assert.equal(result.revision.profile,'sutra-public-knowledge-revision-preview/v1');assert.equal(result.revision.descriptorId,result.inspection.id);assert.equal(result.revision.authority,'NONE');
  const denied=await page.evaluate(async()=>{
   const ask=globalThis.bridgeAsk,attempt=async(name,args,requestId)=>{try{await ask("execute",{name,args,requestId});return "unexpected success";}catch(e){return String(e.message);}};
   const largeGraph=JSON.stringify({schemaVersion:1,nodes:Array.from({length:115},(_,i)=>({id:"n"+i,kind:"input",value:"1",dimension:[0,0,0],basis:"fixture"}))});
   return {duplicate:await attempt("get_core_contract",{},"neutral-core-contract"),privateAction:await attempt("read_workspace",{},"private-1"),badId:await attempt("inspect_knowledge_link",{id:"../bad"},"bad-id"),emptyId:await attempt("get_core_contract",{},""),utf8:await attempt("execute_core",{requestText:"é".repeat(6100)},"utf8"),wire:await attempt("execute_core",{requestText:"é".repeat(40000)},"wire"),large:await attempt("execute_core",{requestText:JSON.stringify({profile:"sutra-core/v1",operation:"evaluate_graph",input:{graphText:largeGraph}})},"large-result")};
  });
  assert.match(denied.duplicate,/repeated request ID/);assert.match(denied.privateAction,/not exposed/);assert.match(denied.badId,/Invalid action argument/);assert.match(denied.emptyId,/request ID/);
  assert.match(denied.utf8,/CORE_REQUEST_LIMIT/);assert.match(denied.wire,/64 KB/);assert.match(denied.large,/CORE_RESPONSE_LIMIT/);
  // A genuinely held publisher response must be cancelled, not turned into success.
  const awaitCount=async(predicate)=>{for(let i=0;i<300&&!predicate();i++)await new Promise(r=>setTimeout(r,10));assert.ok(predicate(),'held response boundary not observed');};
  holdKnowledge=true;
  const held=page.evaluate(()=>globalThis.bridgeAsk("execute",{name:"list_knowledge_links",args:{},requestId:"held-cancel"}).then(()=>"unexpected success",e=>String(e.message)));
  await awaitCount(()=>heldResponses===1);
  const concurrent=await page.evaluate(()=>globalThis.bridgeAsk("execute",{name:"get_core_contract",args:{},requestId:"while-held"}).then(()=>"unexpected success",e=>String(e.message)));
  assert.match(concurrent,/concurrent/);
  const cancellation=await page.evaluate(()=>globalThis.bridgeAsk("cancel",{requestId:"held-cancel"}));assert.equal(cancellation.cancelled,true);assert.match(await held,/cancelled/i);await awaitCount(()=>closedResponses===1);
  const timed=page.evaluate(()=>globalThis.bridgeAsk("execute",{name:"list_knowledge_links",args:{},requestId:"held-timeout"}).then(()=>"unexpected success",e=>String(e.message)));
  await awaitCount(()=>heldResponses===2);assert.match(await timed,/ABORTED|timed out/i);await awaitCount(()=>closedResponses===2);
  holdKnowledge=false;
  // Request IDs are retained until a fresh bridge connection, never evicted.
  const budget=await page.evaluate(async()=>{
   let accepted=0,error="";
   for(let i=0;i<130;i++){try{await globalThis.bridgeAsk("execute",{name:"execute_core",args:{requestText:"{}"},requestId:"budget-"+i});accepted++;}catch(e){error=String(e.message);break;}}
   return {accepted,error};
  });
  assert.ok(budget.accepted>0&&budget.accepted<128);assert.match(budget.error,/budget exhausted/);
  assert.ok(contacts.some(x=>x.path==='/agents/bridge/action-bridge.html'));assert.ok(contacts.some(x=>x.path==='/agents/agent-manifest.json'));assert.ok(contacts.some(x=>x.path==='/.well-known/sutra-knowledge.json'));assert.ok(contacts.some(x=>x.path.endsWith('.knowledge.json')));
  assert.ok(contacts.every(x=>x.method==='GET'&&!x.cookie&&!x.authorization&&!x.referer));assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
  fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'action-bridge-browser.json'),JSON.stringify({revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),browser:browser.version(),callerOrigin,publisherOrigin,catalog:result.catalog.map(x=>({name:x.name,effect:x.effect,availability:x.availability})),value:result.value,sourceReview:{review,unchanged,invalidReview},core:{contractProfile:result.contract.profile,operations:Object.keys(result.contract.operations),compute:result.compute,replay:result.replay,refusal:result.refusal},adversarial:{denied,concurrent,cancellation,budget,heldResponses,closedResponses},contacts,unexpected,errors,qualification:'Two real loopback origins using the published nsdeploy-actions-v1 bridge. Public read only; no deployed HTTPS or independent owner is claimed.'},null,2));
  console.log('PASS neutral caller discovered and executed only the public SUTRA bridge read; private workspace actions were not exposed');
 }finally{await browser?.close();for(const server of [caller,publisher].filter(Boolean)){server.closeAllConnections();await new Promise(r=>server.close(r));}}
})().catch(e=>{console.error(e);process.exitCode=1;});
