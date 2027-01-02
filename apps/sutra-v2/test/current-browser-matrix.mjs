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
 // Featured publishers and open-ended discovery are visible before any expansion or network contact.
 const featured=page.locator('#network-hub [data-peer-example]');
 assert.equal(await featured.count(),5);
 assert.equal(await page.locator('#peer-panel').evaluate(el=>el.open),false);
 assert.equal(await page.locator('#network-hub').isVisible(),true);
 assert.match(await page.locator('#network-hub').innerText(),/examples, not an allowlist/);
 for(const [id,url] of Object.entries({plainly:'https://sainath998.github.io/plainly-agent/plainly_document_helper',bacajelas:'https://bacajelas-agentic.web.app/bacajelas',voiceloom:'https://linhnguyen-gt.github.io/voiceloom/voiceloom',briefdesk:'https://agenticsystemcore.com/desk/brief_desk',deadlinedesk:'https://deadline-desk-agent.pages.dev/deadline_desk'})){
  const button=page.locator('#network-hub [data-peer-example='+id+']');assert.equal(await button.isVisible(),true);await button.click();
  assert.equal(await page.locator('#peer-panel').evaluate(el=>el.open),true);
  assert.equal(await page.locator('#peer-url').inputValue(),url);
  assert.equal(await page.locator('#peer-use').isEnabled(),false);
  assert.equal(await page.locator('#contact-approval').isVisible(),false);
 }
 await page.locator('#peer-panel summary').click();
 await page.locator('#discover-other-manifest').click();
 assert.equal(await page.evaluate(()=>document.activeElement.id),'peer-directory-url');
 assert.equal(await page.locator('#peer-panel').evaluate(el=>el.open),true);
 await page.locator('#discover-other-network').click();
 assert.equal(await page.evaluate(()=>document.activeElement.id),'peer-url');
 await page.locator('#peer-url').fill('https://new-publisher.example/agents/specialist');
 assert.equal(await page.locator('#peer-inspect').isEnabled(),true);
 assert.equal(await page.locator('#peer-use').isEnabled(),false);
 await page.locator('#peer-clear').click();
 await page.locator('#peer-panel summary').click();
 assert.deepEqual(external,[],'selection and discovery UI must not fetch before approval');

 // Developer-provided AI is the landing default; local arithmetic requires explicit selection.
 assert.equal(await page.locator('input[name=mode][value=public]').isChecked(),true);
 await page.locator('input[name=mode][value=local]').check();
 assert.equal(await page.locator('#local-workbench').isVisible(),true);
 await page.locator('#question').fill('125 * 8');await page.locator('#submit').click();
 await page.waitForFunction(()=>document.getElementById('status')?.textContent==='Completed locally.');
 assert.equal(await page.locator('#answer').textContent(),'1000.00');
 for(const width of [360,768,1440]){await page.setViewportSize({width,height:850});const x=await page.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert.ok(x.scroll<=x.client+1,name+' reflow '+width+': '+JSON.stringify(x));}
 assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({schema:'sutra-current-browser-matrix/v1',engine:name,localCalculation:true,reflow:[360,768,1440],externalRequests:0}));
}finally{try{await browser?.close();}finally{await new Promise((resolve,reject)=>server.httpServer.close(e=>e?reject(e):resolve()));}}
