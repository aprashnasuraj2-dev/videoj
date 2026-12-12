// Automated accessibility and reflow check against the exact built artifact.
// Not a human screen-reader or complete WCAG certification.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {preview} from 'vite';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const root=fileURLToPath(new URL('../',import.meta.url)),origin='http://127.0.0.1:4178';
const server=await preview({root,configFile:root+'vite.config.mjs',preview:{host:'127.0.0.1',port:4178,strictPort:true}});
let browser;
const output=[];
try{
 browser=await chromium.launch({headless:true});
 for(const width of [360,768,1440]){
  const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  const external=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{if(new URL(route.request().url()).origin!==origin){external.push(route.request().url());return route.abort();}return route.continue();});
  await page.goto(origin);
  await page.addScriptTag({path:root+'node_modules/axe-core/axe.min.js'});
  const scan=async state=>{
   const result=await page.evaluate(async()=>{const {violations}=await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return violations.map(v=>({id:v.id,impact:v.impact,targets:v.nodes.map(n=>n.target)}));});
   const reflow=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,document:document.documentElement.scrollWidth}));
   output.push({width,state,violations:result,reflow});assert.ok(reflow.document<=reflow.viewport+1,JSON.stringify({width,state,reflow}));
   assert.deepEqual(result.filter(v=>['critical','serious'].includes(v.impact)),[],JSON.stringify({width,state,result}));
  };
  await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.className),'skip-link');
  await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>document.activeElement.id),'question');
  await scan('public');
  await page.locator('input[name=mode][value=byok]').check();
  await page.locator('#peer-panel summary').click();await page.locator('#mcp-panel summary').click();
  await scan('byok-and-discovery');
  await page.locator('#peer-directory-url').fill('https://directory.example/agents/agent-manifest.json');await page.locator('#peer-directory-list').click();
  await page.locator('#contact-approval').waitFor({state:'visible'});assert.equal(await page.evaluate(()=>document.activeElement.id),'approval-deny');
  await scan('approval-dialog');await page.keyboard.press('Escape');await page.locator('#contact-approval').waitFor({state:'hidden'});
  assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
  await page.locator('input[name=mode][value=local]').check();await page.locator('#question').fill('125 * 8');await page.locator('#submit').click();
  await page.waitForFunction(()=>document.getElementById('status').textContent==='Completed locally.');
  await scan('local-result');await page.locator('#studio-panel summary').click();await page.locator('#studio-form button[type=submit]').click();await page.waitForFunction(()=>document.getElementById('studio-status').textContent.startsWith('Validated locally.'));await scan('validated-studio');
  assert.equal(await page.locator('#answer').textContent(),'1000.00');await page.locator('.workspace-tools>summary').click();await page.locator('#start-brief').click();await page.locator('#brief-goal').fill('Plan a reading club');await page.locator('#brief-outcome').fill('A schedule');await page.locator('#task-brief-form button[type=submit]').click();await scan('prepared-task-brief');await page.locator('#brief-retain').click();await scan('local-living-outcome');assert.deepEqual(external,[]);assert.deepEqual(errors,[]);await page.close();
 }
 console.log(JSON.stringify({fixture:'consumer-accessibility',viewports:3,states:output.length,seriousOrCritical:0,externalRequests:0,pageErrors:0,qualification:'automated only'}));
}finally{
 await mkdir(root+'test-output',{recursive:true});await writeFile(root+'test-output/consumer-accessibility.json',JSON.stringify(output,null,2)+'\n');
 try{await browser?.close();}finally{await new Promise((resolve,reject)=>server.httpServer.close(err=>err?reject(err):resolve()));}
}
