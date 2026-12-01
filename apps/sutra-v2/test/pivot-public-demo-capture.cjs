// Separate read-only capture harness. Actual public UI, no substituted responses.
// Source pin checked by exact unchanged public rehearsal before capture.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {chromium}=require('playwright');
const [retained,out]=process.argv.slice(2),origin='https://sutra-c70.pages.dev',peer='https://sutra-guide-hul.pages.dev';
const inventory=JSON.parse(fs.readFileSync(path.join(retained,'fingerprint.json'),'utf8'));
const allowed=new Map([[origin,new Set(inventory.entries.filter(x=>x.component==='pages').map(x=>'/'+x.path))],[peer,new Set(inventory.entries.filter(x=>x.component==='guide').map(x=>'/'+x.path))]]);
allowed.get(origin).add('/');allowed.get(peer).add('/');
const wait=ms=>new Promise(r=>setTimeout(r,ms)),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
(async()=>{fs.mkdirSync(out,{recursive:true});const b=await chromium.launch({headless:true});let c,page;const log={schema:'sutra-public-demo-capture/v1',revision:inventory.revision,origins:[origin,peer],capture:'real HTTPS native browser; no model calls, no response substitution',shots:[],contacts:[],blocked:[],errors:[]};
try{c=await b.newContext({viewport:{width:1600,height:1000},recordVideo:{dir:out,size:{width:1600,height:1000}},serviceWorkers:'block',acceptDownloads:true});page=await c.newPage();
await c.route('**/*',async route=>{try{const r=route.request(),u=new URL(r.url()),h=await r.allHeaders();if(r.method()!=='GET'||!allowed.get(u.origin)?.has(u.pathname)||u.search||u.hash||r.redirectedFrom()||h.authorization||h.cookie||u.origin===peer&&h.referer)throw Error();if(u.origin===peer)log.contacts.push(u.pathname);return route.continue();}catch{log.blocked.push('blocked unexpected request');return route.abort();}});
page.on('pageerror',()=>log.errors.push('pageerror'));const start=Date.now();
const shot=async(name,loc,hold=2000)=>{if(loc){await loc.scrollIntoViewIfNeeded();await wait(250);}const f=path.join(out,name+'.png');await page.screenshot({path:f});log.shots.push({name,elapsedMs:Date.now()-start,sha256:sha(fs.readFileSync(f))});await wait(hold);};
const focus=async id=>{const el=page.locator(id);await el.scrollIntoViewIfNeeded();await el.hover();await wait(450);return el;};
await page.goto(origin+'/',{waitUntil:'load'});await page.locator('#pivot-journey').waitFor();await shot('01-home',page.locator('#pivot-journey'),2500);
await(await focus('#pivot-journey-start')).click();await page.waitForFunction(()=>document.querySelector('#pivot-journey-result')?.textContent.includes('10.83'));await shot('02-aggregate',page.locator('#pivot-journey-result'),3500);
await(await focus('#pivot-provider > summary')).click();await page.locator('#pivot-provider-url').fill(peer+'/agents/agent-manifest.json');await shot('03-guide-url',page.locator('#pivot-provider-url'),2500);
page.once('dialog',d=>d.dismiss());await(await focus('#pivot-provider-inspect')).click();await page.waitForFunction(()=>document.querySelector('#pivot-provider-status')?.textContent.includes('refused'));assert.equal(log.contacts.length,0);await shot('04-denied',page.locator('#pivot-provider-status'),2500);
let approvals=0;const approve=async d=>{approvals++;await wait(600);await d.accept();};page.on('dialog',approve);
await(await focus('#pivot-provider-inspect')).click();await page.waitForFunction(()=>document.querySelector('#pivot-provider-status')?.textContent.includes('Compatible provider inspected'));await shot('05-inspected',page.locator('#pivot-provider-status'),3000);
await(await focus('#pivot-provider-fetch')).click();await page.waitForFunction(()=>document.querySelector('#pivot-provider-status')?.textContent.includes('correction preview ready'));await shot('06-preview',page.locator('#pivot-provider-status'),3500);
assert.equal(approvals,3);assert.ok(await page.locator('#pivot-provider-adopt').isDisabled());await(await focus('#pivot-provider-approve')).check();await(await focus('#pivot-provider-adopt')).click();await page.waitForFunction(()=>document.querySelector('#pivot-provider-status')?.textContent.includes('Approved child capsule retained'));page.off('dialog',approve);await shot('07-adopted',page.locator('#pivot-provider-status'),3500);await shot('08-result',page.locator('#pivot-journey-result'),3500);
const [download]=await Promise.all([page.waitForEvent('download'),(await focus('#pivot-journey-download')).click()]);const bytes=fs.readFileSync(await download.path());await page.locator('#pivot-journey-import').setInputFiles({name:'proof.json',mimeType:'application/json',buffer:bytes});await(await focus('#pivot-journey-import-verify')).click();await page.waitForFunction(()=>document.querySelector('#pivot-journey-import-status')?.textContent.includes('replay matched'));await shot('09-replay',page.locator('#pivot-journey-import-status'),3500);
await page.goto(peer+'/',{waitUntil:'load'});await shot('10-guide',null,3500);
await page.goto(origin+'/sutra-core-contract.json',{waitUntil:'load'});await shot('11-core-contract',null,2500);
await page.goto(origin+'/agents/sutra.network.json',{waitUntil:'load'});await shot('12-graph',null,2500);
assert.equal(log.errors.length,0);assert.equal(log.blocked.length,0);log.status='passed';log.approvals=approvals;log.footage='raw browser recording of actual interactions, no credentials';
}catch(e){log.status='failed';log.failure=String(e?.message??e).slice(0,200);process.exitCode=1;}
finally{const v=page?.video();await c?.close();if(v){const p=await v.path();fs.renameSync(p,path.join(out,'actual-browser-capture.webm'));}await b.close();fs.writeFileSync(path.join(out,'capture.json'),JSON.stringify(log,null,2));console.log('PUBLIC_DEMO_CAPTURE '+JSON.stringify(log));}
})().catch(()=>{process.exitCode=1;});
