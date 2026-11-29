const {createRequire}=require('node:module'),path=require('node:path'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
let browserRef,serverRef;
const requireToolchain=createRequire(path.resolve(__dirname,'../package.json'));const {chromium}=requireToolchain('playwright'),dist=path.resolve(__dirname,'../dist');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.txt':'text/plain','.mp4':'video/mp4','.wasm':'application/wasm','.pyz':'application/zip','.sha256':'text/plain'};
(async()=>{const server=http.createServer((req,res)=>{try{const pathname=new URL(req.url,'http://localhost').pathname,file=pathname==='/'?path.join(dist,'index.html'):path.resolve(dist,'.'+decodeURIComponent(pathname));if(!file.startsWith(dist+path.sep)||!fs.statSync(file).isFile()||!mime[path.extname(file)])throw Error();res.writeHead(200,{'content-type':mime[path.extname(file)],'cache-control':'no-store'});res.end(fs.readFileSync(file));}catch{res.writeHead(404);res.end();}});
serverRef=server;await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({headless:true,...(process.env.SUTRA_CHROMIUM_EXECUTABLE?{executablePath:process.env.SUTRA_CHROMIUM_EXECUTABLE}:{})});let page=await browser.newPage({viewport:{width:360,height:800}});const external=[],errors=[];
page.on('request',r=>{if(new URL(r.url()).origin!==origin)external.push(r.url());});page.on('pageerror',e=>errors.push(e.message));await page.goto(origin);
browserRef=browser;
const q=id=>page.locator('#operator-'+id),status=s=>page.waitForFunction(x=>document.querySelector('#operator-status').dataset.state===x,s);
await q('credential').fill('SYNTHETIC_OPERATOR_TOKEN_A');await q('enroll').click();await status('enrolled');assert.equal(await q('credential').inputValue(),'');assert.equal((await page.locator('body').innerText()).includes('SYNTHETIC_OPERATOR_TOKEN_A'),false);
await q('preview').click();await status('previewed');const firstPin=await q('pin').innerText();assert.match(firstPin,/^sha256:[a-f0-9]{64}$/);assert.equal(await q('run').isDisabled(),true);assert.equal((await q('plan').innerText()).includes('SYNTHETIC_OPERATOR_TOKEN_A'),false);
// UI disabled state is not the security boundary: force-enable the button. Common consent must still deny before dispatch.
await page.evaluate(()=>{const b=document.querySelector('#operator-run');b.disabled=false;b.click();});await status('refused');assert.equal(await q('result').innerText(),'CONSENT_DENIED');
await q('preview').click();await status('previewed');assert.equal(await q('pin').innerText(),firstPin);await q('approve').check();await q('run').click();await status('consumed');assert.match(await q('result').innerText(),/local scripted calls 1/);assert.match(await q('result').innerText(),/common consent once/);assert.match(await q('result').innerText(),/authority NONE/);assert.equal(await q('run').isDisabled(),true);
await q('remove').click();await status('revoked');assert.equal(await q('preview').isDisabled(),true);
await q('provider').selectOption('local-b');await q('credential').fill('SYNTHETIC_OPERATOR_TOKEN_B');await q('enroll').click();await status('enrolled');await q('values').check();await q('preview').click();await status('previewed');const secondPin=await q('pin').innerText();assert.notEqual(secondPin,firstPin);assert.equal((await q('plan').innerText()).includes('SYNTHETIC_OPERATOR_TOKEN_B'),false);
await q('approve').check();await q('run').click();await status('dispatching');await q('revoke').click();await status('approval-revoked');await page.waitForFunction(()=>!document.querySelector('#operator-preview').disabled);assert.equal(await q('result').innerText(),'');assert.equal(await q('run').isDisabled(),true);assert.equal(await q('revoke').isDisabled(),true);
await q('preview').click();await status('previewed');await q('remove').click();await status('revoked');assert.equal(await q('approve').isDisabled(),true);assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage,...sessionStorage})), '{}');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(external,[]);assert.deepEqual(errors,[]);

// A distinct fresh operator session: the prior cancelled call correctly retains
// an unknown charge and concurrency lease. Do not relax its cap to fit a fixture.
await page.close();page=await browser.newPage({viewport:{width:360,height:800}});
page.on('request',r=>{if(new URL(r.url()).origin!==origin)external.push(r.url());});page.on('pageerror',e=>errors.push(e.message));await page.goto(origin);
// Actual editable investigation, not the console's default finance fixture.
await page.locator('#orb-autonomous-objective').fill('Is measured inlet greater than outlet?');
await page.locator('#orb-autonomous-manual').click();
const r=id=>page.locator('#review-'+id),rs=async state=>{await page.waitForFunction(x=>[x,'refused'].includes(document.querySelector('#review-status').dataset.state)&&!document.querySelector('#review-reset').disabled,state);assert.equal(await r('status').getAttribute('data-state'),state,await r('status').innerText());};
assert.equal(await r('question').inputValue(),'Is measured inlet greater than outlet?');
await r('source-id').fill('measurements');await r('lineage').fill('operator');await r('source-text').fill('Inlet 12; outlet 9;');await r('source-add').click();await rs('draft');
for(const [id,token] of [['inlet','12'],['outlet','9']]){
 await r('binding-id').fill(id);await r('kind').fill('ratio');await r('unit').fill('one');await r('scope').fill('same_sample');for(const dimension of ['dim-l','dim-m','dim-t'])await r(dimension).fill('0');
 await r('select-text').evaluate((e,token)=>{const i=e.value.indexOf(token);e.focus();e.setSelectionRange(i,i+token.length);},token);
 await r('binding-add').click();await rs('draft');
}
await r('seal').click();await rs('sealed');const investigationPin=await r('pin').innerText(),contractBytes=await r('contract').innerText();
await r('offer-operator').click();assert.match(await q('context').innerText(),new RegExp(investigationPin));
await q('credential').fill('SYNTHETIC_CURRENT_INVESTIGATION');await q('enroll').click();await status('enrolled');await q('preview').click();await status('previewed');
const actualPlan=JSON.parse(await q('plan').innerText());assert.equal(actualPlan.contractPin,investigationPin);assert.equal(actualPlan.question,'Is measured inlet greater than outlet?');assert.deepEqual(actualPlan.agents[0].bindings.map(b=>b.id),['inlet','outlet']);
assert.doesNotMatch(JSON.stringify(actualPlan),/136162|ocf25|SYNTHETIC_CURRENT_INVESTIGATION/);
const currentApproval=await q('pin').innerText();await q('approve').check();await q('run').click();await status('consumed');assert.match(await q('result').innerText(),/CONDITIONALLY_SATISFIED/);assert.match(await q('result').innerText(),new RegExp(investigationPin));assert.equal(await r('contract').innerText(),contractBytes);
// Revision revokes the old grant even when the stale Run button is forced.
await q('preview').click();await status('previewed');assert.equal(await q('pin').innerText(),currentApproval);await q('approve').check();
await r('question').fill('Changed scope: is inlet greater?');assert.equal(await q('pin').innerText(),'');assert.equal(await q('run').isDisabled(),true);
await page.evaluate(()=>{const b=document.querySelector('#operator-run');b.disabled=false;b.click();});await page.waitForFunction(()=>document.querySelector('#operator-preview').disabled===false);assert.equal(await q('result').innerText(),'');
assert.equal(await r('contract').innerText(),'');assert.equal(await q('approve').isChecked(),false);
// Re-offer after re-sealing, then change the investigation during transport.
await r('seal').click();await rs('sealed');await r('offer-operator').click();await q('preview').click();await status('previewed');await q('approve').check();await q('run').click();await status('dispatching');
await r('question').fill('Revised during dispatch');await page.waitForFunction(()=>document.querySelector('#operator-preview').disabled===false);assert.equal(await q('result').innerText(),'');assert.equal(await q('run').isDisabled(),true);
await q('remove').click();assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage,...sessionStorage})), '{}');assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
console.log('PASS current objective -> sealed contract -> exact optional operator approval; revision before/during dispatch fences output; pinned evidence unchanged');
await browser.close();await new Promise(r=>server.close(r));console.log('PASS operator model approval: preview, exact pin consent, one-shot consume, credential removal, replacement invalidation, zero external requests');})().catch(async e=>{console.error(e);try{await browserRef?.close();}catch{}serverRef?.closeAllConnections();serverRef?.close();process.exitCode=1;});
