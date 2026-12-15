import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {preview} from 'vite';
import {chromium,firefox,webkit} from 'playwright';
const engines={chromium,firefox,webkit},name=process.env.SUTRA_BROWSER_ENGINE||'chromium';
assert.ok(engines[name],'Unknown browser engine: '+name);
const root=fileURLToPath(new URL('../',import.meta.url)),origin='http://127.0.0.1:4191';
const server=await preview({root,configFile:root+'vite.config.mjs',preview:{host:'127.0.0.1',port:4191,strictPort:true}});
let browser;
try{
 browser=await engines[name].launch({headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'}),external=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin!==origin){external.push(u.href);return route.abort();}return route.continue();});
 await page.route(origin+'/api/status',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({inference:'disabled'})}));
 await page.goto(origin);
 assert.equal(await page.title(),'SUTRA | The Open Intelligence Web');
 assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),'https://sutra-agentic-web.pages.dev/');
 assert.match(await page.locator('h1').innerText(),/One question/);
 assert.match(await page.locator('.audience-line').innerText(),/analysts, researchers and decision-makers/i);
 assert.equal(await page.locator('[data-start-action=openweb]').count(),1);
 assert.equal(await page.locator('[data-start-action=openweb-evidence]').count(),1);
 assert.match(await page.locator('.release-evidence-strip').innerText(),/5 publishers/);
 await page.locator('#question').fill('125 * 8');await page.locator('#submit').click();
 await page.waitForFunction(()=>document.getElementById('status')?.textContent==='Completed locally.');
 assert.equal(await page.locator('#answer').textContent(),'1000.00');
 for(const width of [360,768,1440]){await page.setViewportSize({width,height:850});const x=await page.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.ok(x.scroll<=x.client+1,name+' reflow '+width+': '+JSON.stringify(x));}
 assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({schema:'sutra-current-browser-matrix/v1',engine:name,localCalculation:true,reflow:[360,768,1440],externalRequests:0}));
}finally{try{await browser?.close();}finally{await new Promise((resolve,reject)=>server.httpServer.close(e=>e?reject(e):resolve()));}}
