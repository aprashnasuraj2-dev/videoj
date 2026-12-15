const checks=document.querySelector('#checks'),passedEl=document.querySelector('#passed'),totalEl=document.querySelector('#total'),providersEl=document.querySelector('#providers'),releaseEl=document.querySelector('#release'),chips=document.querySelector('#release-chips');
let passed=0,total=0;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function card(title,url){total++;totalEl.textContent=total;const el=document.createElement('article');el.className='check';el.innerHTML='<div class="check-head"><div><h3>'+esc(title)+'</h3><code>'+esc(url)+'</code></div><span class="status">Checking</span></div><div class="detail">Running live verification…</div>';checks.append(el);return el}
function finish(el,state,detail){const s=el.querySelector('.status'),d=el.querySelector('.detail');s.className='status '+state;s.textContent=state==='ok'?'Pass':state==='warn'?'Review':'Fail';d.textContent=detail;if(state==='ok'){passed++;passedEl.textContent=passed}}
async function get(path,{json=false}={}){const r=await fetch(path,{cache:'no-store',credentials:'omit',redirect:'error'});if(!r.ok)throw Error('HTTP '+r.status);return {r,data:json?await r.json():await r.text()}}
async function run(){
 const site=card('Public interaction surface','/');
 try{const {data}=await get('/');finish(site,data.includes('<title>SUTRA')&&/Ask your own question/i.test(data)?'ok':'warn','Production HTML is reachable and exposes the SUTRA interaction surface.')}catch(e){finish(site,'bad',e.message)}

 let manifestData=null;
 const manifest=card('Agent manifest + CORS','/agents/agent-manifest.json');
 try{const {r,data}=await get('/agents/agent-manifest.json',{json:true});manifestData=data;const cors=r.headers.get('access-control-allow-origin');const ok=Array.isArray(data.networks)&&data.networks.some(n=>n.name==='consumer'&&n.front_man==='planner')&&data.deployment?.runtime==='/runtime.js'&&cors==='*';finish(manifest,ok?'ok':'warn','Manifest parsed; consumer network and /runtime.js declared; CORS: '+(cors||'missing')+'.')}catch(e){finish(manifest,'bad',e.message)}

 const network=card('Primary data-only network + CORS','/agents/consumer.network.json');
 try{const {r,data}=await get('/agents/consumer.network.json',{json:true});const cors=r.headers.get('access-control-allow-origin');const names=Array.isArray(data.tools)?data.tools.map(x=>x?.name).filter(Boolean):[];const ok=names.includes('planner')&&names.includes('analyst')&&names.includes('critic')&&Number.isInteger(data.max_steps)&&cors==='*';finish(network,ok?'ok':'warn','Parsed '+names.length+' agents ('+names.join(', ')+'); max_steps '+data.max_steps+'; CORS: '+(cors||'missing')+'.')}catch(e){finish(network,'bad',e.message)}

 const decision=card('Website-connected decision network','/agents/consumer-decision.network.json');
 try{const {data}=await get('/agents/consumer-decision.network.json',{json:true});const planner=data.tools?.find(x=>x?.name==='planner');const linked=Array.isArray(planner?.tools)&&planner.tools.some(x=>x&&typeof x==='object'&&x.url==='/local/sutra-site');finish(decision,linked?'ok':'warn',linked?'Planner declares the local website capability through /local/sutra-site.':'Expected local website capability was not found.')}catch(e){finish(decision,'bad',e.message)}

 const runtime=card('Browser runtime module','/runtime.js');
 try{const mod=await import('/runtime.js?submission-verify='+Date.now());const required=['compileNetwork','loadLocalNetwork','loadPeerNetwork','runNetwork'];const missing=required.filter(k=>typeof mod[k]!=='function');finish(runtime,missing.length?'warn':'ok',missing.length?'Missing exports: '+missing.join(', '):'Runtime imported successfully with compile, local/peer load and execution exports.')}catch(e){finish(runtime,'bad',e.message)}

 const bridge=card('Cross-site action bridge','/agents/bridge/action-bridge.html');
 try{const {r,data}=await get('/agents/bridge/action-bridge.html');const csp=r.headers.get('content-security-policy')||'';finish(bridge,data.length>0&&/frame-ancestors https:/i.test(csp)?'ok':'warn','Bridge reachable; isolated frame policy '+(csp.includes('frame-ancestors https:')?'allows reviewed HTTPS callers.':'needs review.'))}catch(e){finish(bridge,'bad',e.message)}

 const ai=card('Developer-provided AI status','/api/status');
 try{const {data}=await get('/api/status',{json:true});const names=(data.providers||[]).map(x=>x.provider);providersEl.textContent=names.length;const ok=data.inference==='configured'&&data.backend==='hosted_pool'&&names.includes('nvidia');finish(ai,ok?'ok':'warn','Inference '+data.inference+'; routing '+(data.publicIntegrated?.routingPolicy||'n/a')+'; admitted: '+(names.join(' → ')||'none')+'.')}catch(e){providersEl.textContent='0';finish(ai,'bad',e.message)}

 const build=card('Build identity','/build-info.json');
 try{const {data}=await get('/build-info.json',{json:true});releaseEl.textContent=data.releaseId?.replace(/^v3-/,'')||'—';chips.replaceChildren();for(const text of [data.releaseId,data.sourceCommit,'built '+data.buildTimestamp,'runtime '+data.runtime?.package+' '+data.runtime?.version]){const x=document.createElement('span');x.className='chip';x.textContent=text||'unknown';chips.append(x)}finish(build,/^[a-f0-9]{40}$/.test(data.sourceCommit||'')?'ok':'warn','Published source commit '+(data.sourceCommit||'unknown')+'.')}catch(e){finish(build,'bad',e.message)}

 if(manifestData){
  const declared=manifestData.networks?.map(n=>n.hocon).filter(Boolean)||[];
  const declaredCard=card('Manifest-declared network targets','agent-manifest.json → *.network.json');
  try{const results=await Promise.all(declared.map(async p=>{const url=new URL(p,new URL('/agents/',location.origin)).pathname;const x=await get(url,{json:true});return {url,ok:Array.isArray(x.data.tools)&&x.data.tools.length>0}}));finish(declaredCard,results.every(x=>x.ok)?'ok':'warn',results.map(x=>x.url).join(' · ')+' are all reachable and parse as non-empty networks.')}catch(e){finish(declaredCard,'bad',e.message)}
 }
}
run().catch(()=>{});
