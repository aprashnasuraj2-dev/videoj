// Real browser, local candidate, controlled public-artifact fixture origins.
// Does not send prompts, keys or model calls to a real provider.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {preview} from 'vite';
import {chromium} from 'playwright';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('../',import.meta.url)),origin='http://127.0.0.1:4188';
const server=await preview({root,configFile:root+'vite.config.mjs',preview:{host:'127.0.0.1',port:4188,strictPort:true}});
const sha=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const fixtures=['research','deadline','evidence'].map(name=>{
 const manifest={networks:[{name,front_man:name,hocon:'./'+name+'.network.json',description:'Grant '+name}]};
 const graph={metadata:{description:'Grant '+name},tools:[{name,function:{description:'Grant '+name,parameters:{type:'object',properties:{},additionalProperties:false}},instructions:'Review a synthetic grant.',tools:[]}]};
 const base='https://'+name+'.example/agents/';
 return {name,base,manifest,graph,peerUrl:base+name,digests:{manifest:sha(manifest),definition:sha(graph)}};
});
const catalog={profile:'sutra-directory/v1',checkedAt:'2027-01-01T00:00:00.000Z',entries:fixtures.map(f=>({title:f.name,site:f.base,tags:['grant'],status:'graph-checked',networks:[{name:f.name,description:'Grant '+f.name,peerUrl:f.peerUrl,status:'graph-checked',digests:f.digests}]}))};
let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.SUTRA_BROWSER_EXECUTABLE?{executablePath:process.env.SUTRA_BROWSER_EXECUTABLE}:{})});
 const page=await browser.newPage({viewport:{width:390,height:844}});page.setDefaultTimeout(10000);const contacts=[],errors=[],unexpected=[];let changed=false;
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const r=route.request(),u=new URL(r.url());
  if(u.origin===origin){
   if(u.pathname==='/agents/sutra-directory.json')return route.fulfill({json:catalog});
   return route.continue();
  }
  const f=fixtures.find(f=>r.url().startsWith(f.base));
  if(f){assert.equal(r.method(),'GET');assert.equal(r.headers().authorization,undefined);assert.equal(r.headers().cookie,undefined);contacts.push(r.url());
    const json=u.pathname.endsWith('agent-manifest.json')?f.manifest:(changed&&f.name==='evidence'?{...f.graph,metadata:{description:'Changed'}}:f.graph);
    return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json});
  }
  unexpected.push(r.url());return route.abort();
 });
 await page.goto(origin,{waitUntil:'networkidle'});
 await page.locator('#agent-explorer>summary').click();
 await page.waitForFunction(()=>document.getElementById('agent-directory-summary').textContent.includes('3 listings'));
 assert.equal(contacts.length,0);
 await page.locator('#agent-directory-search').fill('grant');
 await page.locator('#agent-directory-prepare').click();
 for(let i=0;i<6;i++)await page.locator('#approval-allow').click();
 await page.waitForFunction(()=>document.getElementById('peer-team-preview').children.length===3);
 await page.locator('#portable-workflow>summary').click();
 await page.locator('#portable-export').click();
 const recipe=JSON.parse(await page.locator('#portable-recipe').inputValue());assert.equal(recipe.peers.length,3);assert.equal(contacts.length,6);
 await page.locator('#portable-import').click();
 for(let i=0;i<6;i++)await page.locator('#approval-allow').click();
 await page.waitForFunction(()=>document.getElementById('portable-status').textContent.startsWith('Restored 3'));
 assert.equal(contacts.length,12);assert.equal(await page.locator('#peer-team-preview li').count(),3);
 changed=true;await page.locator('#portable-import').click();
 // Evidence sorts first; if ordering changes, approve until the refusal appears.
 for(let i=0;i<6;i++){
  const outcome=await Promise.race([page.locator('#approval-allow').waitFor({state:'visible'}).then(()=>true),page.waitForFunction(()=>document.getElementById('portable-status').textContent.includes('ARTIFACT_CHANGED')).then(()=>false)]);
  if(!outcome)break;await page.locator('#approval-allow').click();
 }
 await page.waitForFunction(()=>document.getElementById('portable-status').textContent.includes('ARTIFACT_CHANGED'));
 assert.equal(await page.locator('#peer-team-preview li').count(),3,'failed import must not replace previous team');
 await page.locator('input[name=mode][value=local]').check();
 assert.equal(await page.locator('#local-workbench').isVisible(),true);
 await page.locator('#local-calc-example').click();
 await page.waitForFunction(()=>document.getElementById('status').textContent==='Completed locally.');
 assert.equal(await page.locator('#answer').textContent(),'1000.00');
 assert.equal(await page.locator('#model-count').textContent(),'0');
 await page.locator('#local-verify-open').click();
 await page.locator('#local-verify-sample').click();
 await page.locator('#local-verify-run').click();
 assert.match(await page.locator('#local-verify-status').textContent(),/possible conflicts/);
 assert.match(await page.locator('#local-verify-findings').textContent(),/2026-12-20/);
 assert.match(await page.locator('#local-verify-findings').textContent(),/15 %/);
 assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
 console.log(JSON.stringify({fixture:'open-web-browser',threeSelected:true,recipeRestored:true,localArithmetic:true,offlineDetailReview:true,changedPinRefused:true,metadataContacts:contacts.length,externalModelCalls:0,pageErrors:errors.length}));
}finally{try{await browser?.close();}finally{await new Promise((resolve,reject)=>server.httpServer.close(e=>e?reject(e):resolve()));}}
