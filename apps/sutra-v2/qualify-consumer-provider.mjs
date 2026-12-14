// Manually executed owner qualification. Ordinary CI uses only --plan.
// Never print credentials, raw provider response, browser trace or task contents.
import {readFile,readdir,lstat} from 'node:fs/promises';
import {resolve,relative,sep,dirname,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import http from 'node:http';
import {parseUniqueJson} from '../../packages/sutra-runtime/strict-json.js';
import {sha,planConsumerQualification,admitConsumerPlan,admitConsumerRequest,verifyConsumerObservation,verifyConsumerUsage,admitQualificationCredential,SYNTHETIC_TASK} from './consumer-provider-plan.mjs';
const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'../..'),dist=resolve(here,'dist');
const fail=code=>{throw Object.assign(Error(code),{code});};
const git=args=>execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
const parse=bytes=>parseUniqueJson(new TextDecoder('utf-8',{fatal:true}).decode(bytes),{maxChars:262144,maxDepth:32});
async function inspect(){
 const revision=git(['rev-parse','HEAD']);if(git(['status','--porcelain'])!=='')fail('DIRTY_CHECKOUT');
 const bytes=await readFile(resolve(dist,'release-inventory.json'));if(bytes.length>262144)fail('INVENTORY_SIZE');
 const inv=parse(bytes),entries=new Map();
 if(inv.schema!=='sutra-release-inventory/v1'||inv.product!=='sutra-v3-consumer'||!Array.isArray(inv.files)||!inv.files.length||inv.files.length>20000)fail('INVENTORY_INVALID');
 for(const e of inv.files){
  if(typeof e?.path!=='string'||e.path.includes('\\')||e.path.split('/').some(x=>!x||x==='.'||x==='..')||entries.has(e.path)||!Number.isSafeInteger(e.bytes)||e.bytes<0||e.bytes>25*1024*1024||!/^sha256:[a-f0-9]{64}$/.test(e.sha256))fail('INVENTORY_ENTRY');
  entries.set(e.path,e);
 }
 let count=0,total=0;
 async function walk(dir){for(const e of await readdir(dir,{withFileTypes:true})){const file=resolve(dir,e.name),name=relative(dist,file).split(sep).join('/');if(e.isDirectory())await walk(file);else if(e.isFile()){
  if(name==='release-inventory.json')continue;const expected=entries.get(name),stat=await lstat(file);
  if(!expected||stat.size!==expected.bytes||(total+=stat.size)>256*1024*1024||'sha256:'+sha(await readFile(file))!==expected.sha256)fail('ARTIFACT_DRIFT');count++;
 }else fail('ARTIFACT_NONREGULAR');}}
 await walk(dist);if(count!==entries.size)fail('ARTIFACT_MISSING');
 for(const p of ['index.html','build-info.json','agents/agent-manifest.json','agents/consumer.network.json','runtime.js','knowledge-runtime.js'])if(!entries.has(p))fail('ARTIFACT_REQUIRED');
 const info=parse(await readFile(resolve(dist,'build-info.json')));if(info.sourceCommit!==revision||info.releaseTrack!=='v3-consumer')fail('BUILD_REVISION');
 return {revision,inventoryDigest:sha(bytes),entries,manifestDigest:entries.get('agents/agent-manifest.json').sha256.slice(7),definitionDigest:entries.get('agents/consumer.network.json').sha256.slice(7)};
}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.wasm':'application/wasm','.txt':'text/plain','.png':'image/png','.woff2':'font/woff2'};
async function execute(plan,planPin,build,key,{fixtureTransport}={}){
 const {chromium}=await import('playwright');let browser,context,server,stage='initial',probeCalls=0,taskCalls=0,refusedContacts=0,pageErrors=0;
 const abort=()=>{void context?.close().catch(()=>{});};process.once('SIGINT',abort);process.once('SIGTERM',abort);
 const report={profile:'sutra-v3-consumer-provider-observation/v1',revision:plan.revision,inventoryDigest:plan.inventoryDigest,planPin,provider:plan.provider,requestedModel:plan.model,observedAt:new Date().toISOString(),qualification:fixtureTransport?'Controlled browser harness fixture; no real provider contact.':'Actual operator-run Chromium direct provider transport if executed. Not HTTPS publication, independent external peer, factual verification or billing evidence.'};
 try{
  server=http.createServer(async(req,res)=>{try{
   if(!['GET','HEAD'].includes(req.method))fail('STATIC_METHOD');const u=new URL(req.url,'http://127.0.0.1'),name=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)),e=build.entries.get(name);
   if(!e||u.search)fail('STATIC_PATH');const file=resolve(dist,name),stat=await lstat(file);if(!file.startsWith(dist+sep)||!stat.isFile()||stat.size!==e.bytes)fail('STATIC_PATH');
   const bytes=await readFile(file);if('sha256:'+sha(bytes)!==e.sha256)fail('STATIC_DIGEST');
   res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Cache-Control':'no-store'});res.end(req.method==='HEAD'?undefined:bytes);
  }catch{res.writeHead(404);res.end();}});
  await new Promise((ok,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',ok);});const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true});context=await browser.newContext({serviceWorkers:'block',acceptDownloads:true});const page=await context.newPage();page.setDefaultTimeout(12000);page.on('pageerror',()=>pageErrors++);
  page.on('dialog',async d=>{if(stage==='probe'&&d.type()==='confirm'&&d.message().startsWith('Run one synthetic native-tool capability test on '))await d.accept();else{refusedContacts++;await d.dismiss();}});
  await context.route('**/*',async route=>{
   try{const r=route.request(),url=r.url(),method=r.method();
    if(new URL(url).origin===origin&&['GET','HEAD'].includes(method))return route.continue();
    if(url!==plan.endpoint||r.redirectedFrom()||!['OPTIONS','POST'].includes(method)||!['probe','task'].includes(stage))throw Error();
    if(method==='OPTIONS')return fixtureTransport?route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,content-type,accept','Access-Control-Allow-Methods':'POST,OPTIONS'},body:''}):route.continue();
    const h=await r.allHeaders(),raw=r.postDataBuffer(),body=r.postDataJSON(),calls=stage==='probe'?probeCalls:taskCalls;
    if(h.authorization!=='Bearer '+key||h.cookie||!raw||raw.toString('utf8').includes(key)||!admitConsumerRequest({plan,stage,stageCalls:calls,body,bytes:raw.length}))throw Error();
    if(stage==='probe')probeCalls++;else taskCalls++;
    if(fixtureTransport){const response=await fixtureTransport({stage,index:calls,body});return route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':origin,'Content-Type':'text/event-stream'},body:response});}
    return route.continue();
   }catch{refusedContacts++;try{await route.abort();}catch{}}
  });
  await page.goto(origin,{waitUntil:'load'});await page.locator('input[name=mode][value=byok]').check();
  await page.locator('#provider').selectOption(plan.provider);if(await page.locator('#base').inputValue()!==plan.baseUrl)fail('ROUTE_DRIFT');
  await page.locator('#model').fill(plan.model);await page.locator('#key').fill(key);await page.locator('#account-stream').check();await page.locator('#add-account').click();await page.waitForFunction(()=>document.getElementById('account-status').textContent.startsWith('Account added locally'));
  if(probeCalls||taskCalls||refusedContacts)fail('PREAPPROVAL_CONTACT');
  stage='probe';await page.locator('#probe-model').click();await page.waitForFunction(()=>/^(Native tool call verified|Model answered but|Connection action stopped)/.test(document.getElementById('account-status').textContent),null,{timeout:40000});
  const probeStatus=await page.locator('#account-status').textContent();report.probeOutcome=probeStatus.startsWith('Native tool call verified')?'tool-call-verified':probeStatus.startsWith('Model answered but')?'tool-call-not-verified':'connection-stopped';const probeCode=/^Connection action stopped: ([A-Z_]{1,80})\./.exec(probeStatus)?.[1];if(probeCode)report.probeFailureCode=probeCode;
  if(probeCalls!==1||refusedContacts||report.probeOutcome!=='tool-call-verified')fail('NATIVE_PROBE_NOT_PASSED');
  stage='task';await page.locator('#run-max-calls').fill(String(plan.task.maxCalls));await page.locator('#run-max-output').fill(String(plan.task.maxOutputTokens));await page.locator('#workspace-tool').check();await page.locator('#question').fill(SYNTHETIC_TASK);await page.locator('#submit').click();
  await page.waitForFunction(()=>/^(Completed|Unable to complete|Cancelled)/.test(document.getElementById('status').textContent),null,{timeout:75000});
  if(refusedContacts||pageErrors||!(await page.locator('#status').textContent()).startsWith('Completed')||!(await page.locator('#answer').textContent()).trim())fail('TASK_NOT_COMPLETED');
  const download=page.waitForEvent('download');await page.locator('#export-execution').click();const saved=await download;
  try{const bytes=await readFile(await saved.path());if(bytes.length>16384||bytes.toString('utf8').includes(key))fail('RECORD_INVALID');report.execution=verifyConsumerObservation({record:parse(bytes),manifestDigest:build.manifestDigest,definitionDigest:build.definitionDigest,taskCalls});}finally{await saved.delete();}
  const metadata=await page.locator('#account-usage').getAttribute('data-observation');if(!metadata||metadata.length>8192||metadata.includes(key))fail('USAGE_OBSERVATION');report.accountUsage=verifyConsumerUsage({observation:parseUniqueJson(metadata,{maxChars:8192,maxDepth:8}),plan,probeCalls,taskCalls});
  if(await page.locator('body').textContent().then(s=>s.includes(key)))fail('CREDENTIAL_DISPLAY');
  stage='finished';await page.locator('#disconnect-account').click();if(await page.locator('#account-select').inputValue()!=='')fail('DISCONNECT_REQUIRED');
  return {...report,status:fixtureTransport?'fixture-passed':'passed',nativeProbePassed:true,probeCalls,taskCalls,refusedContacts,pageErrors};
 }catch(e){return {...report,status:'refused',stage,probeCalls,taskCalls,refusedContacts,pageErrors,code:typeof e?.code==='string'&&/^[A-Z_]{1,80}$/.test(e.code)?e.code:'CONSUMER_QUALIFICATION_REFUSED'};}
 finally{key='';process.removeListener('SIGINT',abort);process.removeListener('SIGTERM',abort);await context?.close().catch(()=>{});await browser?.close().catch(()=>{});if(server?.listening)await new Promise(r=>server.close(r));}
}
// Only imported by ordinary credential-free regression CI. The live CLI
// cannot select a fixture transport, and this entry never reads env secrets.
export async function runQualificationFixture({provider,model,fixtureTransport}={}){
 if(typeof fixtureTransport!=='function')fail('FIXTURE_TRANSPORT_REQUIRED');
 const build=await inspect(),p=planConsumerQualification({...build,provider,model,costMode:'approved_credits_or_cost',authorizationRef:'fixture-only'});
 const key=provider==='otari_eu'?'otk_v1_eu_SYNTHETIC_QUALIFICATION_BROWSER_KEY':provider==='otari'?'otk_v1_global_SYNTHETIC_QUALIFICATION_BROWSER_KEY':'SYNTHETIC_QUALIFICATION_BROWSER_KEY';
 return execute(p.plan,p.planPin,build,admitQualificationCredential({provider,key,model,authorizationRef:'fixture-only'}),{fixtureTransport});
}
async function main(){
 const args=process.argv.slice(2),preview=args[0]==='--plan';
 if(preview?args.length!==5:args.length!==9||args[0]!=='--execute'||args[1]!=='--approve-provider-contact'||args[2]!=='--approve-estimated-cost'||args[3]!=='--approve-plan')fail('APPROVAL_ARGUMENTS');
 const [provider,model,costMode,authorizationRef]=args.slice(preview?1:5),build=await inspect(),p=planConsumerQualification({...build,provider,model,costMode,authorizationRef});
 if(preview){console.log(JSON.stringify(p,null,2));return;}
 const plan=admitConsumerPlan(p,{pin:args[4],approveContact:true,approveCost:true});
 const key=process.env.SUTRA_BROWSER_QUALIFICATION_KEY;delete process.env.SUTRA_BROWSER_QUALIFICATION_KEY;
 admitQualificationCredential({provider,key,model,authorizationRef});
 const r=await execute(plan,p.planPin,build,key);console.log(JSON.stringify(r,null,2));if(r.status!=='passed')process.exitCode=1;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.log(JSON.stringify({status:'refused',code:typeof e?.code==='string'&&/^[A-Z_]{1,80}$/.test(e.code)?e.code:'CONSUMER_QUALIFICATION_REFUSED'}));process.exitCode=1;});
