// Exact built UI plus a real local Workerd Durable Object. The model only is a fixture.
import assert from 'node:assert/strict';
import {createServer} from 'node:net';
import {spawn} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {preview} from 'vite';
import {chromium} from 'playwright';
const root=fileURLToPath(new URL('../',import.meta.url)),top=fileURLToPath(new URL('../../../',import.meta.url));
const port=await new Promise((resolve,reject)=>{const p=createServer();p.once('error',reject);p.listen(0,'127.0.0.1',()=>{const n=p.address().port;p.close(()=>resolve(n));});});
const origin='http://127.0.0.1:4173',worker='http://127.0.0.1:'+port,state=await mkdtemp(join(tmpdir(),'sutra-review-test-'));
const child=spawn(process.platform==='win32'?'npx.cmd':'npx',['--yes','wrangler@4.166.0','dev','--local','--config','services/sutra-api/test-local/wrangler.review-test.jsonc','--port',String(port),'--persist-to',state],{cwd:top,env:{...process.env,CI:'true',WRANGLER_SEND_METRICS:'false'},stdio:['ignore','pipe','pipe'],detached:process.platform!=='win32'});
let log='',browser,server,ready=false;
for(const st of [child.stdout,child.stderr])st.on('data',v=>{log=(log+v).slice(-10000);});
try{
 for(let n=0;n<140;n++){try{const r=await fetch(worker+'/health',{signal:AbortSignal.timeout(500)});if(r.ok&&(await r.json()).fixture){ready=true;break;}}catch{}await sleep(500);}
 assert.ok(ready,log);
 server=await preview({root,configFile:root+'vite.config.mjs',preview:{host:'127.0.0.1',port:4173,strictPort:true}});
 browser=await chromium.launch({headless:true,...(process.env.CHROME?{executablePath:process.env.CHROME,chromiumSandbox:true}:{})});
 const context=await browser.newContext({serviceWorkers:'block'});
 await context.route('**/api/reviews/*',async route=>{
  const request=route.request(),wire=await fetch(worker+new URL(request.url()).pathname,{method:'POST',headers:{'Content-Type':'application/json'},body:request.postData()});
  await route.fulfill({status:wire.status,contentType:'application/json',body:await wire.text()});
 });
 const page=await context.newPage();await page.goto(origin);
 await page.locator('#question').fill('Compare weekday and Saturday sessions and give a recommendation.');
 await page.locator('#background-review summary').click();
 await page.locator('#background-review-consent').check();
 await page.locator('#background-review-start').click();
 await page.waitForFunction(()=>localStorage.getItem('sutra-background-review/v1')?.includes('handle'));
 const raw=await page.evaluate(()=>localStorage.getItem('sutra-background-review/v1')),auth=JSON.parse(raw);
 assert.deepEqual(Object.keys(auth).sort(),['handle','token']);
 const read=()=>fetch(worker+'/api/reviews/status',{method:'POST',headers:{'Content-Type':'application/json'},body:raw}).then(r=>r.json());
 let seen;
 for(let i=0;i<35;i++){seen=await read();if(seen.reason==='PROVIDER')break;await sleep(200);}
 assert.equal(seen.reason,'PROVIDER');assert.deepEqual(seen.completed,['analyst']);await page.close();
 let finished;for(let i=0;i<45;i++){finished=await read();if(finished.state==='completed')break;await sleep(300);}
 assert.equal(finished.state,'completed');assert.deepEqual(finished.completed,['analyst','critic','synthesis']);
 const reopened=await context.newPage();await reopened.goto(origin);
 await reopened.waitForFunction(()=>document.getElementById('background-review-status').textContent.startsWith('Completed'));
 assert.match(await reopened.locator('#background-review-result').innerText(),/critic|Hypothetical counterexample/i);
 await reopened.locator('#background-review-delete').click();
 await reopened.waitForFunction(()=>document.getElementById('background-review-status').textContent.startsWith('Review deleted'));
 assert.equal((await read()).error.code,'REVIEW_NOT_FOUND');
 console.log('PASS: real Durable Object alarm completed saved specialist review while browser tab was closed; recovery and removal verified.');
}catch(e){console.error(log);throw e;}
finally{await browser?.close();if(server)await new Promise(r=>server.httpServer.close(r));try{if(process.platform==='win32')child.kill();else process.kill(-child.pid,'SIGTERM');}catch{}await sleep(500);await rm(state,{recursive:true,force:true});}
