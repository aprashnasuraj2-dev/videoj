const {createRequire}=require('node:module'),path=require('node:path'),fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const requireToolchain=createRequire(path.resolve(__dirname,'../package.json')), {chromium}=requireToolchain('playwright'),dist=path.resolve(__dirname,'../dist');let browser,server;
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.txt':'text/plain','.mp4':'video/mp4','.wasm':'application/wasm','.pyz':'application/zip','.sha256':'text/plain'};
(async()=>{
 server=http.createServer((req,res)=>{try{const pathname=new URL(req.url,'http://localhost').pathname,file=pathname==='/'?path.join(dist,'index.html'):path.resolve(dist,'.'+decodeURIComponent(pathname));if(!file.startsWith(dist+path.sep)||!fs.statSync(file).isFile()||!mime[path.extname(file)])throw Error();res.writeHead(200,{'content-type':mime[path.extname(file)],'cache-control':'no-store'});res.end(fs.readFileSync(file));}catch{res.writeHead(404);res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;browser=await chromium.launch({headless:true});const context=await browser.newContext({viewport:{width:320,height:800},reducedMotion:'reduce'}),page=await context.newPage(),errors=[],external=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{const u=new URL(r.url());if(u.origin!==origin)external.push(r.url());});const startTime=Date.now();await page.goto(origin);
 // Reach the actual controls by sequential keyboard navigation, not DOM focus injection.
 const tabTo=async id=>{for(let i=0;i<250;i++){if(await page.evaluate(id=>document.activeElement?.id===id,id))return;await page.keyboard.press('Tab');}assert.fail('Keyboard cannot reach '+id);};
 await tabTo('pivot-journey-start');await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.querySelector('#pivot-journey-result').textContent.includes('10.83'));const firstActionMs=Date.now()-startTime;assert.ok(firstActionMs<15000,'first action '+firstActionMs);
 await tabTo('pivot-journey-adjust');await page.keyboard.press('Enter');await page.waitForFunction(()=>document.querySelector('#pivot-journey-result').textContent.includes('-4.50'));
 await tabTo('pivot-journey-replay');await page.keyboard.press('Enter');await page.waitForFunction(()=>document.querySelector('#pivot-journey-status').textContent.includes('replay matched'));
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 console.log('PIVOT_KEYBOARD_FIRST_ACTION '+JSON.stringify({firstActionMs,width:320,keyboard:true,reducedMotion:true,qualification:'One Chromium lab sample, not human study.'}));
 assert.equal(await page.locator('main').count(),1);assert.equal(await page.locator('h1').count(),1);assert.equal(await page.locator('#reviewed-workspace h2').count(),1);
 const ids=await page.locator('[id]').evaluateAll(xs=>xs.map(x=>x.id)),dupes=ids.filter((x,i)=>ids.indexOf(x)!==i);assert.deepEqual(dupes,[]);
 await page.locator('#review-open').focus();await page.keyboard.press('Enter');assert.notEqual(await page.locator('#reviewed-workspace').getAttribute('open'),null);
 const outline=async locator=>{await locator.focus();return locator.evaluate(e=>{const s=getComputedStyle(e);return {style:s.outlineStyle,width:parseFloat(s.outlineWidth)}});};
 for(const loc of [page.locator('#review-open'),page.locator('#review-question'),page.locator('#review-sample-panel > summary')]){const o=await outline(loc);assert.notEqual(o.style,'none');assert.ok(o.width>=3);}
 await page.locator('#review-sample-panel > summary').focus();await page.keyboard.press('Enter');
 const unnamed=await page.locator('#reviewed-workspace button:not([disabled]), #reviewed-workspace input:not([disabled]), #reviewed-workspace select:not([disabled]), #reviewed-workspace textarea:not([disabled]), #reviewed-workspace summary, #reviewed-workspace a[href]').evaluateAll(xs=>xs.filter(e=>e.checkVisibility?e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}):e.getClientRects().length>0).filter(e=>{const labels=e.labels?[...e.labels].map(x=>(x.textContent||'').trim()).join(' '):'';const labelled=e.getAttribute('aria-labelledby');const labelledText=labelled?labelled.split(/\s+/).map(id=>document.getElementById(id)?.innerText??'').join(' '):'';const name=(e.getAttribute('aria-label')||labelledText||labels||e.textContent||e.getAttribute('title')||'').trim();return !name;}).map(e=>({tag:e.tagName,id:e.id,type:e.getAttribute('type')})));
 assert.deepEqual(unnamed,[]);
 assert.equal(await page.locator('#semantic-intake').count(),1);
 await page.locator('#semantic-intake-analyze').focus();await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.querySelector('#semantic-intake-status')?.dataset.state==='ready');
 assert.match(await page.locator('#semantic-intake-status').innerText(),/UNREVIEWED CANDIDATES/);
 assert.match(await page.locator('#semantic-intake-detail').innerText(),/TEMPORAL_RELATIVE_CHANGE/);
 assert.match(await page.locator('#semantic-intake-ambiguity').innerText(),/20 ambiguity families/);
 await page.locator('#semantic-intake-compile').focus();await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.querySelector('#semantic-intake-status')?.dataset.state==='compiled');
 assert.match(await page.locator('#semantic-intake-status').innerText(),/CONDITIONALLY_SATISFIED/);

 const assertReflow=async label=>{const result=await page.evaluate(()=>{const width=innerWidth,root=document.documentElement;const describe=e=>({tag:e.tagName,id:e.id,className:typeof e.className==='string'?e.className:'',right:Math.round(e.getBoundingClientRect().right),client:e.clientWidth,scroll:e.scrollWidth,overflowX:getComputedStyle(e).overflowX});const boxes=[...document.querySelectorAll('body *')].filter(e=>e.getClientRects().length);const overflow=boxes.filter(e=>e.getBoundingClientRect().right>width+1||e.getBoundingClientRect().left< -1).slice(0,20).map(describe);const intrinsic=boxes.filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflowX==='visible').sort((a,b)=>(b.scrollWidth-b.clientWidth)-(a.scrollWidth-a.clientWidth)).slice(0,20).map(describe);const text=[];const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);for(let node; (node=walker.nextNode())&&text.length<20;){if(!node.textContent.trim())continue;const range=document.createRange();range.selectNodeContents(node);const rects=[...range.getClientRects()];if(rects.some(r=>r.width>0&&(r.right>width+1||r.left< -1)))text.push({...describe(node.parentElement),text:node.textContent.trim().slice(0,100),textRight:Math.round(Math.max(...rects.map(r=>r.right)))});}return {width,scroll:root.scrollWidth,body:document.body.scrollWidth,overflow,intrinsic,text};});assert.ok(result.scroll<=result.width,label+': '+JSON.stringify(result));};
 const state=s=>page.waitForFunction(v=>document.querySelector('#review-status')?.dataset.state===v&&!document.querySelector('#review-reset')?.disabled,s);
 await page.locator('#review-sample-finance').focus();await page.keyboard.press('Enter');await state('sample_ready');
 await page.locator('#review-semantic-run').focus();await page.keyboard.press('Enter');await state('semantic_ready');assert.match(await page.locator('#review-studio-state').innerText(),/AGREEMENT/);assert.equal(await page.locator('#review-studio-state').getAttribute('role'),'status');
 await page.locator('#review-semantic-retain').focus();await page.keyboard.press('Enter');await page.locator('#review-sample-finance-corrected').focus();await page.keyboard.press('Enter');await state('sample_ready');
 assert.equal(await page.locator('#review-semantic-run').isDisabled(),true);await page.locator('#review-correspondence').focus();await page.keyboard.press('Space');assert.equal(await page.locator('#review-correspondence').isChecked(),true);
 await page.locator('#review-semantic-run').focus();await page.keyboard.press('Enter');await state('semantic_ready');assert.match(await page.locator('#review-studio-state').innerText(),/DIVERGENT/);
 await assertReflow('320px');
 await page.evaluate(()=>{document.documentElement.style.fontSize='200%';});await page.waitForTimeout(50);await assertReflow('200% text resize');
 await page.setViewportSize({width:360,height:800});await assertReflow('360px at 200% text resize');
 await page.evaluate(()=>{document.documentElement.style.fontSize='';});await assertReflow('360px restored default text size');
 for(const width of [390,768,1024,1440,1920]){await page.setViewportSize({width,height:900});await assertReflow(width+'px reviewed result');}
 await page.setViewportSize({width:320,height:800});await assertReflow('320px after desktop-to-mobile resize');
 const motion=await page.locator('#reviewed-workspace *').evaluateAll(xs=>xs.filter(e=>e.checkVisibility?e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}):e.getClientRects().length>0).reduce((m,e)=>{const s=getComputedStyle(e),p=x=>x.split(',').map(v=>v.trim()).filter(Boolean).map(v=>v.endsWith('ms')?parseFloat(v):parseFloat(v)*1000).reduce((a,b)=>Math.max(a,b),0);return Math.max(m,p(s.animationDuration),p(s.transitionDuration));},0));assert.ok(motion<=0.02,motion);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.equal(await page.evaluate(()=>JSON.stringify({...localStorage,...sessionStorage})),'{}');
 await browser.close();browser=null;await new Promise(r=>server.close(r));console.log('PASS workspace accessibility: keyboard correction journey, visible focus, accessible names, 320px + 200% reflow, reduced motion, zero external/storage');
})().catch(async e=>{console.error(e);try{if(browser)await browser.close();}catch{}try{if(server?.listening)await new Promise(r=>server.close(r));}catch{}process.exitCode=1;});
