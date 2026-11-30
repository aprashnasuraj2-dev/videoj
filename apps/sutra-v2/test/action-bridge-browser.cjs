const {createRequire}=require('node:module'),path=require('node:path'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {chromium}=createRequire(path.resolve(__dirname,'../package.json'))('playwright');
const dist=path.resolve(__dirname,'../dist'),out=path.resolve(__dirname,'../test-output');
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json'};
const open=(host,handler)=>new Promise((resolve,reject)=>{const server=http.createServer(handler);server.once('error',reject);server.listen(0,host,()=>resolve(server));});
(async()=>{
 let browser,publisher,caller;const contacts=[],unexpected=[],errors=[];
 try{
  publisher=await open('127.0.0.1',(req,res)=>{
   const pathname=new URL(req.url,'http://127.0.0.1').pathname,rel='.'+decodeURIComponent(pathname),file=path.resolve(dist,rel);
   contacts.push({path:pathname,method:req.method,cookie:!!req.headers.cookie,authorization:!!req.headers.authorization,referer:!!req.headers.referer});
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
   res.end('<!doctype html><title>Neutral caller</title><output id="status">starting</output><script>globalThis.result=(async()=>{const origin='+JSON.stringify(publisherOrigin)+',frame=document.createElement("iframe");frame.hidden=true;frame.src=origin+"/agents/bridge/action-bridge.html";document.body.append(frame);const ready=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error("READY_TIMEOUT")),5000);addEventListener("message",function on(e){if(e.source!==frame.contentWindow||e.origin!==origin||e.data?.protocol!=="nsdeploy-actions-v1"||e.data?.type!=="ready")return;clearTimeout(timer);removeEventListener("message",on);resolve();});});void ready;const channel=new MessageChannel(),pending=new Map();let seq=0;channel.port1.onmessage=e=>{const p=pending.get(e.data?.id);if(!p)return;pending.delete(e.data.id);e.data.ok?p.resolve(e.data.value):p.reject(Error(e.data.error));};frame.contentWindow.postMessage({protocol:"nsdeploy-actions-v1",type:"connect"},origin,[channel.port2]);const ask=(type,payload={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});channel.port1.postMessage({id,type,...payload});setTimeout(()=>{if(pending.delete(id))reject(Error("REQUEST_TIMEOUT"));},5000);});const catalog=await ask("catalog"),value=await ask("execute",{name:"get_sutra_capabilities",args:{},requestId:"neutral-bridge-1"}),knowledge=await ask("execute",{name:"list_knowledge_links",args:{},requestId:"neutral-bridge-2"}),selected=knowledge.links.find(x=>x.domain==="finance")||knowledge.links[0],inspection=await ask("execute",{name:"inspect_knowledge_link",args:{id:selected.id},requestId:"neutral-bridge-3"}),challenge=await ask("execute",{name:"challenge_knowledge_link",args:{id:selected.id},requestId:"neutral-bridge-4"}),revision=await ask("execute",{name:"preview_knowledge_revision",args:{id:selected.id},requestId:"neutral-bridge-5"});document.querySelector("#status").textContent="done";return {catalog,value,knowledge,inspection,challenge,revision};})()</script>');
  });
  const callerOrigin='http://localhost:'+caller.address().port;
  browser=await chromium.launch({headless:true,...(process.env.SUTRA_CHROMIUM_EXECUTABLE?{executablePath:process.env.SUTRA_CHROMIUM_EXECUTABLE}:{})});
  const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{const u=new URL(r.url());if(![callerOrigin,publisherOrigin].includes(u.origin))unexpected.push(r.url());});
  await page.goto(callerOrigin);const result=await page.evaluate(()=>globalThis.result);
  assert.deepEqual(result.catalog.map(x=>x.name),['get_sutra_capabilities','list_knowledge_links','inspect_knowledge_link','challenge_knowledge_link','preview_knowledge_revision']);assert.ok(result.catalog.every(x=>x.effect==='read'&&x.availability==='bridge'));
  assert.equal(result.value.brand,'SUTRA');assert.ok(result.value.networks.includes('sutra'));assert.equal(result.value.directByok,true);assert.equal(result.value.publicMcpFacade,false);assert.equal(result.value.knowledgeProfile,'sutra-knowledge-link/v1');assert.equal(result.value.authority,'NONE');
  assert.equal(result.knowledge.profile,'sutra-knowledge-index/v1');assert.equal(result.knowledge.links.length,2);assert.equal(result.knowledge.authority,'NONE');
  assert.equal(result.inspection.profile,'sutra-knowledge-link/v1');assert.ok(result.knowledge.links.some(x=>x.id===result.inspection.id));assert.ok(result.inspection.dependsOn.length>=1);assert.equal(result.inspection.authority,'NONE');assert.match(result.inspection.qualification,/do not establish source truth/);assert.equal(result.challenge.profile,'sutra-public-knowledge-challenge/v1');assert.equal(result.challenge.descriptorId,result.inspection.id);assert.equal(result.challenge.authority,'NONE');assert.equal(result.revision.profile,'sutra-public-knowledge-revision-preview/v1');assert.equal(result.revision.descriptorId,result.inspection.id);assert.equal(result.revision.authority,'NONE');
  assert.ok(contacts.some(x=>x.path==='/agents/bridge/action-bridge.html'));assert.ok(contacts.some(x=>x.path==='/agents/agent-manifest.json'));assert.ok(contacts.some(x=>x.path==='/.well-known/sutra-knowledge.json'));assert.ok(contacts.some(x=>x.path.endsWith('.knowledge.json')));
  assert.ok(contacts.every(x=>x.method==='GET'&&!x.cookie&&!x.authorization&&!x.referer));assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
  fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'action-bridge-browser.json'),JSON.stringify({revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),browser:browser.version(),callerOrigin,publisherOrigin,catalog:result.catalog.map(x=>({name:x.name,effect:x.effect,availability:x.availability})),value:result.value,contacts,unexpected,errors,qualification:'Two real loopback origins using the published nsdeploy-actions-v1 bridge. Public read only; no deployed HTTPS or independent owner is claimed.'},null,2));
  console.log('PASS neutral caller discovered and executed only the public SUTRA bridge read; private workspace actions were not exposed');
 }finally{await browser?.close();for(const server of [caller,publisher].filter(Boolean)){server.closeAllConnections();await new Promise(r=>server.close(r));}}
})().catch(e=>{console.error(e);process.exitCode=1;});
