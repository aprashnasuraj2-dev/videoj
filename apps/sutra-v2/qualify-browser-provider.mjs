// Explicitly operator-invoked real Chromium direct-BYOK probe. Never run in ordinary CI.
// No credentials in arguments, files, output, traces, screenshots or logs.
import {readFile,readdir,lstat} from 'node:fs/promises';
import {resolve,relative,sep,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import http from 'node:http';
import {parseUniqueJson} from '../../packages/sutra-consent/strict-json.js';
import {verifyQualificationReceipt} from '../../tools/sutra-evaluation/provider-qualification.mjs';
import {planBrowserQualification,requireBrowserApproval,validateSyntheticProbeBody} from './browser-provider-plan.mjs';
const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'../..'),dist=resolve(here,'dist');
const sha=b=>'sha256:'+createHash('sha256').update(b).digest('hex');
const fail=code=>{const e=Error(code);e.code=code;throw e;};
const parse=bytes=>parseUniqueJson(new TextDecoder('utf-8',{fatal:true}).decode(bytes),{maxChars:262144,maxDepth:32});
const git=args=>execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
async function inspectBuild(){
 const revision=git(['rev-parse','HEAD']);if(git(['status','--porcelain'])!=='')fail('BUILD_DIRTY_CHECKOUT');
 if(!(await lstat(dist)).isDirectory())fail('BUILD_NOT_DIRECTORY');
 const invBytes=await readFile(resolve(dist,'release-inventory.json'));if(invBytes.length>262144)fail('BUILD_INVENTORY_SIZE');
 const inv=parse(invBytes);if(inv.schema!=='sutra-release-inventory/v1'||inv.product!=='sutra-v2'||!Array.isArray(inv.files)||inv.files.length<1||inv.files.length>20000)fail('BUILD_INVENTORY');
 const entries=new Map();
 for(const e of inv.files){if(!e||typeof e.path!=='string'||!e.path||e.path.split('/').some(s=>!s||s==='.'||s==='..')||e.path.includes('\\')||entries.has(e.path)||!Number.isSafeInteger(e.bytes)||e.bytes<0||e.bytes>25*1024*1024||!/^sha256:[a-f0-9]{64}$/.test(e.sha256))fail('BUILD_INVENTORY_ENTRY');entries.set(e.path,e);}
 let total=0,count=0;
 async function walk(dir){for(const e of await readdir(dir,{withFileTypes:true})){const file=resolve(dir,e.name),name=relative(dist,file).split(sep).join('/');if(e.isDirectory())await walk(file);else if(e.isFile()){
  if(name==='release-inventory.json')continue;const entry=entries.get(name);if(!entry)fail('BUILD_UNEXPECTED_FILE');const st=await lstat(file);if(st.size!==entry.bytes||(total+=st.size)>256*1024*1024)fail('BUILD_FILE_SIZE');const bytes=await readFile(file);if(sha(bytes)!==entry.sha256)fail('BUILD_FILE_DIGEST');count++;
 }else fail('BUILD_NONREGULAR_FILE');}}
 await walk(dist);if(count!==entries.size)fail('BUILD_MISSING_FILE');
 for(const name of ['index.html','build-info.json','agents/agent-manifest.json','agents/sutra.network.json','runtime.js','knowledge-runtime.js'])if(!entries.has(name))fail('BUILD_REQUIRED_FILE');
 const info=parse(await readFile(resolve(dist,'build-info.json')));if(info.sourceCommit!==revision||info.schema!=='sutra-build-info/v1')fail('BUILD_REVISION_MISMATCH');
 return {sourceRevision:revision,inventoryPin:sha(invBytes),entries};
}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.wasm':'application/wasm','.txt':'text/plain','.png':'image/png','.gz':'application/gzip','.webmanifest':'application/manifest+json'};
async function run(plan,planPin,build,credential){
 const {chromium}=await import('playwright');
 let browser,context,server,posts=0,unexpected=0,preflights=0,stage='startup';const receipts=[];
 const abort=()=>{void context?.close().catch(()=>{});};process.once('SIGINT',abort);process.once('SIGTERM',abort);
 try{
  const {extname}=await import('node:path');server=http.createServer(async(req,res)=>{try{if(!['GET','HEAD'].includes(req.method))throw Error();const u=new URL(req.url,'http://127.0.0.1'),p=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1));const entry=build.entries.get(p);if(!entry)throw Error();const file=resolve(dist,p);if(!file.startsWith(dist+sep)||(await lstat(file)).size!==entry.bytes)throw Error();const bytes=await readFile(file);if(sha(bytes)!==entry.sha256)throw Error();res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Cache-Control':'no-store'});res.end(req.method==='HEAD'?undefined:bytes);}catch{res.writeHead(404);res.end();}});
  await new Promise((ok,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',ok);});const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true});context=await browser.newContext({serviceWorkers:'block',acceptDownloads:true});const page=await context.newPage();
  await context.route('**/*',async route=>{
   try{const r=route.request(),url=r.url(),method=r.method();if(new URL(url).origin===origin&&['GET','HEAD'].includes(method))return route.continue();
    if(url!==plan.endpoint||!['POST','OPTIONS'].includes(method)||r.redirectedFrom()){unexpected++;return route.abort();}
    if(method==='OPTIONS'){preflights++;return route.continue();}
    if(posts>=plan.maxCalls){unexpected++;return route.abort();}
    const stageCap=stage==='connection'?32:stage==='tool'?128:0,stageLimit=stage==='connection'?1:stage==='tool'?3:0;
    if(posts>=stageLimit||!stageCap){unexpected++;return route.abort();}
    const h=await r.allHeaders(),body=r.postDataJSON(),raw=r.postDataBuffer();
    if(!raw||raw.length>(stage==='connection'?65536:8192)||h.authorization!=='Bearer '+credential||h.cookie||!validateSyntheticProbeBody(body,{model:plan.model,stage,sequence:posts+1})){unexpected++;return route.abort();}
    posts++;return route.continue();
   }catch{unexpected++;try{await route.abort();}catch{}}
  });
  await page.goto(origin,{waitUntil:'load',timeout:30000});const labs=page.locator('#engineering-labs');if(await labs.count()&&!(await labs.getAttribute('open')))await labs.locator(':scope > summary').click();
  const field=id=>page.locator('#bac-'+id);
  await field('provider').selectOption(plan.provider);await field('model').fill(plan.model);if(await field('base').inputValue()!==plan.baseUrl)fail('BROWSER_ROUTE_DRIFT');
  for(const kind of ['connection','tool']){
   stage=kind;const prefix=kind==='connection'?'test':'tool',before=posts;
   await field('key').fill(credential);await field(prefix+'-prepare').click();
   await page.waitForFunction(()=>document.querySelector('#bac-status').dataset.state==='ready',null,{timeout:15000});
   if(posts!==before||unexpected)fail('BROWSER_PREAPPROVAL_CONTACT');
   await field(prefix+'-run').click();await page.waitForFunction(()=>['completed','refused'].includes(document.querySelector('#bac-status').dataset.state)&&!document.querySelector('#bac-prepare').disabled,null,{timeout:95000});
   if(unexpected)fail('BROWSER_UNEXPECTED_CONTACT');
   const [download]=await Promise.all([page.waitForEvent('download',{timeout:10000}),field('receipt-export').click({timeout:10000})]);
   try{const bytes=await readFile(await download.path());if(bytes.length>32768)fail('BROWSER_RECEIPT_SIZE');const receipt=parse(bytes),validated=await verifyQualificationReceipt(receipt),p=receipt.payload;
    if(p.sourceRevision!==plan.sourceRevision||p.provider!==plan.provider||p.approvedModel!==plan.model||p.endpointPin!==plan.endpointPin||p.kind!==kind||p.authMode!=='bearer'||validated.attemptedCalls!==posts-before)fail('BROWSER_RECEIPT_MISMATCH');
    receipts.push({receipt,validated});if(validated.status!==(kind==='connection'?'response_received':'completed'))break;
   }finally{await download.delete();}
  }
  const completed=receipts.length===2&&receipts[0].validated.status==='response_received'&&receipts[1].validated.localReplay==='VERIFIED'&&posts===3&&unexpected===0;
  return {schema:'sutra-real-browser-provider-probe/v1',sourceRevision:plan.sourceRevision,planPin,provider:plan.provider,approvedModel:plan.model,endpointPin:plan.endpointPin,browser:'Chromium '+browser.version(),observedAt:new Date().toISOString(),attemptedPosts:posts,observedPreflightRequests:preflights,unexpectedContacts:unexpected,status:completed?'protocol_completed':'refused',receipts,authority:'NONE',qualification:'Operator-run Chromium, actual provider requests continued without response substitution. Preflight may be browser-internal and not exposed to routing hooks. Provider billing, credential ownership and live evidence acceptance require independent review.'};
 }catch(e){return {schema:'sutra-real-browser-provider-probe/v1',sourceRevision:plan.sourceRevision,planPin,provider:plan.provider,approvedModel:plan.model,endpointPin:plan.endpointPin,stage,attemptedPosts:posts,observedPreflightRequests:preflights,unexpectedContacts:unexpected,status:'refused',receipts,code:typeof e?.code==='string'&&/^[A-Z_]{1,80}$/.test(e.code)?e.code:'BROWSER_PROBE_REFUSED',authority:'NONE',qualification:'No successful provider qualification asserted; attempted calls may incur cost.'};}
 finally{credential='';process.removeListener('SIGINT',abort);process.removeListener('SIGTERM',abort);await context?.close().catch(()=>{});await browser?.close().catch(()=>{});if(server?.listening)await new Promise(r=>server.close(r));}
}
async function main(){
 const args=process.argv.slice(2),mode=args[0],previewOnly=mode==='--plan';
 if(previewOnly?args.length!==5:args.length!==9||mode!=='--execute'||args[1]!=='--approve-provider-contact'||args[2]!=='--approve-estimated-cost'||args[3]!=='--approve-plan')fail('APPROVAL_ARGUMENTS');
 const [provider,model,costMode,authorizationRef]=args.slice(previewOnly?1:5);
 const build=await inspectBuild(),preview=planBrowserQualification({...build,provider,model,costMode,authorizationRef});
 if(previewOnly){console.log(JSON.stringify(preview,null,2));return;}
 const credential=process.env.SUTRA_BROWSER_QUALIFICATION_KEY;
 const plan=requireBrowserApproval({preview,approvedPin:args[4],approveContact:true,approveCost:true,credential});
 delete process.env.SUTRA_BROWSER_QUALIFICATION_KEY;
 const report=await run(plan,preview.planPin,build,credential);console.log(JSON.stringify(report,null,2));if(report.status!=='protocol_completed')process.exitCode=1;
}
main().catch(e=>{console.error(JSON.stringify({status:'refused',code:typeof e?.code==='string'&&/^[A-Z_]{1,80}$/.test(e.code)?e.code:'BROWSER_QUALIFICATION_REFUSED'}));process.exitCode=1;});
