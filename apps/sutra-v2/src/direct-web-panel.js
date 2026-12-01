// Model-free, user-initiated access to the same approved local SUTRA web tool.
import {prepareWebSourceCandidate} from './web-source-handoff.js';
import {acquireBrowserPublicUrl,searchBrowserWikipedia,readBrowserWikipedia,previewBrowserWebContact,BROWSER_PUBLIC_WEB_CAPABILITIES} from './browser-public-web.js';
import {prepareBrowserWebSourceCandidate} from './browser-web-source-handoff.js';
// The host, not untrusted browser/model content, decides actor = "user".
const E=(tag,value,cls)=>{const el=document.createElement(tag);if(value!==undefined)el.textContent=value;if(cls)el.className=cls;return el;};
const button=(id,label)=>{const b=E('button',label,'orb-button');b.id=id;b.type='button';return b;};
const field=(label,element)=>{const l=E('label',undefined,'orb-field');l.append(E('span',label),element);return l;};
function link(url){
 const text=E('span',url);
 try{const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password||u.port)return text;
  const a=E('a',url);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
 }catch{return text;}
}
const reason=e=>typeof e?.message==='string'&&/^[A-Z_]{1,60}$/.test(e.message)?e.message:'HOST_UNAVAILABLE';
export function createDirectWebPanel(root,{saveFile,stageSource}={}){
 let token=null,cap=null,preview=null,session=null,report=null,timer=null,epoch=0,busy=false,running=false,closed=false,hostAvailable=null,selectedDiscovery=null;
 const box=E('details',undefined,'orb-event');box.id='orb-direct-web';
 box.append(E('summary','Host research tools — require a deployed SUTRA research service'));
 const intro=E('p','When this origin has the trusted research service, it can fetch exact public HTTPS sources and search configured research providers. Static Pages alone does not provide this host service; the browser-only section below remains available with narrower coverage.','orb-muted');
 const mode=E('select');mode.id='orb-direct-web-mode';
 for(const [value,label] of [['fetch','Read a public URL through host service'],['search','Search configured research providers']]){const option=E('option',label);option.value=value;mode.append(option);}
 const resource=E('input');resource.id='orb-direct-web-resource';resource.type='text';resource.maxLength=2048;resource.placeholder='https://example.org/public-report';
 const backend=E('select');backend.id='orb-direct-web-backend';
 const render=E('input');render.type='checkbox';render.id='orb-direct-web-render';
 const renderField=field('Use JavaScript rendering when the deployed research runtime supports it',render);
 const auto=button('orb-direct-web-auto','Run automatically — no repeated approvals'),prepare=button('orb-direct-web-preview','Review exact web request'),start=button('orb-direct-web-start','Approve and run'),cancel=button('orb-direct-web-cancel','Cancel'),download=button('orb-direct-web-export','Export source or discovery JSON');
 auto.classList.add('orb-primary');
 start.classList.add('orb-primary');
 const approve=E('input');approve.type='checkbox';approve.id='orb-direct-web-approve';
 const approval=field('I approve contacting the displayed public destination, scope and resource budget.',approve);
 const controls=E('div',undefined,'orb-controls');controls.append(auto,prepare,start,cancel,download);
 const plan=E('div',undefined,'orb-event');plan.id='orb-direct-web-plan';plan.hidden=true;
 const status=E('p','No external contact has been requested.','orb-muted');status.id='orb-direct-web-status';status.setAttribute('role','status');
 const output=E('div',undefined,'orb-list');output.id='orb-direct-web-result';
 box.append(intro,field('Operation',mode),field('Public source URL or search query',resource),field('Search provider',backend),renderField,controls,approval,plan,status,output);
 root.append(box);

 // Static-Pages fallback: browser-owned, credentialless CORS acquisition.
 // Every external GET has an exact preview and fresh explicit approval.
 let browserPlan=null,browserResult=null,browserController=null,browserEpoch=0;
 const browserBox=E('details',undefined,'orb-event');browserBox.id='orb-browser-web';
 browserBox.append(E('summary','Browser-only public web access — works on static Pages'));
 const browserIntro=E('p','Zero-server mode. Read an exact CORS-enabled public HTTPS resource, or search the English Wikipedia API. Wikipedia coverage is explicitly limited and is not general web search. No credentials, cookies, proxy, model call or automatic evidence admission.','orb-muted');
 const browserMode=E('select');browserMode.id='orb-browser-web-mode';for(const [value,label] of [['fetch','Read exact public URL'],['search','Search Wikipedia (limited-domain)']]){const o=E('option',label);o.value=value;browserMode.append(o);}
 const browserInput=E('input');browserInput.id='orb-browser-web-input';browserInput.type='text';browserInput.maxLength=1200;browserInput.placeholder='https://example.org/public.txt';
 const browserPreview=button('orb-browser-web-preview','Review exact browser contact'),browserRun=button('orb-browser-web-run','Approve and run once'),browserCancel=button('orb-browser-web-cancel','Cancel browser read'),browserExport=button('orb-browser-web-export','Export browser source JSON');
 const browserApprove=E('input');browserApprove.type='checkbox';browserApprove.id='orb-browser-web-approve';
 const browserApproval=field('I approve this exact displayed external GET once.',browserApprove);
 const browserContact=E('div',undefined,'orb-event');browserContact.id='orb-browser-web-contact';browserContact.hidden=true;
 const browserStatus=E('p','No browser external request has been approved.','orb-muted');browserStatus.id='orb-browser-web-status';browserStatus.setAttribute('role','status');
 const browserOutput=E('div',undefined,'orb-list');browserOutput.id='orb-browser-web-result';
 const browserControls=E('div',undefined,'orb-controls');browserControls.append(browserPreview,browserRun,browserCancel,browserExport);
 browserBox.append(browserIntro,field('Browser operation',browserMode),field('Exact public URL or search query',browserInput),browserControls,browserApproval,browserContact,browserStatus,browserOutput);
 box.append(browserBox);
 const browserReason=e=>typeof e?.code==='string'&&/^[A-Z_]{1,80}$/.test(e.code)?e.code:typeof e?.message==='string'&&/^[A-Z_]{1,80}$/.test(e.message)?e.message:'BROWSER_WEB_UNAVAILABLE';
 function browserSync(){const active=!!browserController;browserPreview.disabled=active||!browserInput.value.trim();browserRun.disabled=active||!browserPlan||!browserApprove.checked;browserCancel.disabled=!active;browserExport.disabled=active||!browserResult;browserMode.disabled=active;browserInput.disabled=active;browserApprove.disabled=active||!browserPlan;}
 function clearBrowserPlan({keepResult=false}={}){if(browserController)return;browserEpoch++;browserPlan=null;browserApprove.checked=false;browserContact.hidden=true;browserContact.replaceChildren();if(!keepResult){browserResult=null;browserOutput.replaceChildren();}browserStatus.textContent='Review an exact browser contact before any external request.';browserSync();}
 function showBrowserContact(plan){browserPlan=Object.freeze({...plan,input:browserInput.value.trim(),...(plan.source?{source:Object.freeze({...plan.source})}:{})});browserApprove.checked=false;browserContact.hidden=false;browserContact.replaceChildren(E('h3','Exact browser contact'),E('p','Destination: '+plan.destination),E('p',plan.resource),E('p',plan.disclosure),E('small','GET only · credentials omitted · redirects refused · maximum '+Math.round(BROWSER_PUBLIC_WEB_CAPABILITIES.maxResponseBytes/1024)+' KiB response','orb-muted'));browserStatus.textContent='No request sent. Approve this exact GET once to continue.';browserSync();}
 function browserSourceView(source){
  browserResult=source;browserOutput.replaceChildren(E('h3','Browser-retrieved source — unverified'),E('p',source.qualification,'orb-muted'),E('p','Requested: '));browserOutput.lastChild.append(link(source.requestedUrl));
  const final=E('p','Retrieved: ');final.append(link(source.finalUrl));browserOutput.append(final,E('small',source.retrievedAt+' · '+source.parser+' · raw '+source.rawDigest+' · extracted '+source.textDigest,'orb-muted'),E('pre',source.text.slice(0,3500)+(source.text.length>3500?'\n… preview truncated; export retains the bounded extraction.':'')));
  if(typeof stageSource==='function'){
   const stage=button('orb-browser-web-stage','Review exact extraction in evidence form'),note=E('p','No claim or quantity is admitted automatically.','orb-muted');note.setAttribute('role','status');note.id='orb-browser-web-stage-status';
   const eligible=source.text.length<=16384&&new TextEncoder().encode(source.text).length<=16384;stage.disabled=!eligible;
   stage.onclick=async()=>{if(stage.disabled||browserResult!==source||browserController||closed)return;const ticket=browserEpoch;stage.disabled=true;note.textContent='Checking exact source bytes and workspace availability…';try{const candidate=await prepareBrowserWebSourceCandidate(source);if(closed||ticket!==browserEpoch||browserResult!==source||browserController)return;note.textContent=stageSource(candidate)?'Exact browser extraction staged with acquisition provenance. Review and explicitly add it.':'Staging refused by the current workspace state.';}catch(e){const code=typeof e?.message==='string'&&/^(?:BROWSER_WEB_HANDOFF_[A-Z_]+|PROVENANCE_SCHEMA)$/.test(e.message)?e.message:'PROVENANCE_REFUSED';note.textContent='Staging refused: browser source provenance did not validate ('+code+').';}finally{if(ticket===browserEpoch&&browserResult===source&&!closed)stage.disabled=!eligible;}};browserOutput.append(stage,note);
  }
  browserExport.disabled=false;
 }
 function browserDiscoveryView(discovery){
  browserResult=discovery;browserOutput.replaceChildren(E('h3','Discovery results — not evidence'),E('p',discovery.coverage,'orb-muted'),E('p',discovery.qualification,'orb-muted'));
  for(const source of discovery.results){const card=E('article',undefined,'orb-event'),read=button('orb-browser-read-'+source.pageId,'Review retrieval of this page');card.append(E('strong',source.title),E('p',source.snippet),E('p',source.url),read);read.onclick=()=>{try{showBrowserContact({...previewBrowserWebContact({operation:'read',source}),source});browserStatus.textContent='Page discovered only. Review and approve the exact API read; no page text has been retrieved yet.';}catch(e){browserStatus.textContent='Read preview refused: '+browserReason(e);}};browserOutput.append(card);}
  browserExport.disabled=false;
 }
 browserMode.onchange=()=>{browserInput.placeholder=browserMode.value==='search'?'Search terms for English Wikipedia':'https://example.org/public.txt';clearBrowserPlan();};
 browserInput.oninput=()=>clearBrowserPlan();
 browserPreview.onclick=()=>{if(browserPreview.disabled)return;try{showBrowserContact(previewBrowserWebContact({operation:browserMode.value,resource:browserInput.value.trim()}));}catch(e){browserPlan=null;browserStatus.textContent='Browser contact preview refused: '+browserReason(e)+'.';browserSync();}};
 browserApprove.onchange=browserSync;
 browserRun.onclick=async()=>{
  if(browserRun.disabled||!browserPlan)return;
  const plan=browserPlan;browserPlan=null;browserApprove.checked=false;
  // Refuse stale editable values even when a programmatic change emitted no input event.
  try{const current=plan.operation==='read'?previewBrowserWebContact({operation:'read',source:plan.source}):previewBrowserWebContact({operation:browserMode.value,resource:browserInput.value.trim()});
   if(current.operation!==plan.operation||current.resource!==plan.resource||plan.operation!=='read'&&browserInput.value.trim()!==plan.input)throw Error('BROWSER_WEB_APPROVAL_STALE');
  }catch{clearBrowserPlan();browserStatus.textContent='Browser operation refused: exact approval is stale. Review the contact again.';return;}
  const ticket=++browserEpoch,controller=new AbortController();browserController=controller;browserResult=null;browserOutput.replaceChildren();browserSync();browserStatus.textContent='Running one approved credentialless browser GET…';
  try{let result;if(plan.operation==='fetch')result=await acquireBrowserPublicUrl(plan.resource,{signal:controller.signal});else if(plan.operation==='search')result=await searchBrowserWikipedia(plan.input,{signal:controller.signal});else result=await readBrowserWikipedia(plan.source,{signal:controller.signal});
   if(closed||ticket!==browserEpoch||controller.signal.aborted)return;
   if(plan.operation==='search')browserDiscoveryView(result);else browserSourceView(result);browserStatus.textContent='Approved browser operation completed. Result remains unverified.';
  }catch(e){if(!closed&&ticket===browserEpoch)browserStatus.textContent=controller.signal.aborted?'Browser operation cancelled. No completed evidence claimed.':'Browser operation refused or unavailable: '+browserReason(e)+'. No completed evidence claimed.';}
  finally{if(browserController===controller){browserController=null;if(!closed&&ticket===browserEpoch){if(controller.signal.aborted)browserStatus.textContent='Browser operation cancelled. No completed evidence claimed.';browserContact.hidden=true;browserContact.replaceChildren();browserSync();}}}
 };
 browserCancel.onclick=()=>{browserController?.abort();browserStatus.textContent='Browser cancellation requested; no completed result will be admitted.';};
 browserExport.onclick=()=>{if(!browserController&&browserResult&&saveFile)saveFile(JSON.stringify(browserResult,null,2),browserResult.schema==='sutra-browser-source/v1'?'sutra-browser-source.json':'sutra-browser-discovery.json');};
 browserSync();
 function sync(){
  const fetchMode=mode.value==='fetch',hostReady=hostAvailable===true,browserRun=cap?.jsRendering==='browser_run_guarded',renderAvailable=['local_experimental','browser_run_guarded'].includes(cap?.jsRendering);
  const staticAvailable=cap?.staticHttp&&cap.staticHttp!=='unavailable'&&cap.staticHttp!=='fixed_provider_https_only',renderRequired=fetchMode&&browserRun&&!staticAvailable;
  backend.parentElement.hidden=fetchMode;renderField.hidden=!fetchMode||!renderAvailable;
  if(renderRequired)render.checked=true;
  prepare.disabled=!hostReady||busy||running||!resource.value.trim();auto.disabled=prepare.disabled||fetchMode;start.disabled=!hostReady||busy||running||!preview||!approve.checked;cancel.disabled=!running;
  download.disabled=!report;mode.disabled=!hostReady||busy||running;resource.disabled=!hostReady||busy||running;backend.disabled=!hostReady||busy||running;render.disabled=!hostReady||busy||running||renderRequired;approve.disabled=!hostReady||busy||running||!preview;
 }
 function reset({keepDiscovery=false}={}){
  if(running||busy)return;
  epoch++;preview=null;session=null;report=null;if(!keepDiscovery)selectedDiscovery=null;plan.hidden=true;plan.replaceChildren();output.replaceChildren();approve.checked=false;
  status.textContent='SUTRA can dispatch an eligible public read or search automatically.';sync();
 }
 async function call(path,{data,publicCall=false}={}){
  const response=await fetch('/api/research/web/'+path,{method:data?'POST':'GET',cache:'no-store',credentials:'same-origin',
   headers:{...(publicCall?{}:{'X-Sutra-Session':token}),...(data?{'Content-Type':'application/json'}:{})},
   ...(data?{body:JSON.stringify(data)}:{})});
  if(!response.headers.get('content-type')?.includes('application/json'))throw Error('HOST_UNAVAILABLE');
  const out=await response.json();if(!response.ok)throw Error(out?.error??'HOST_UNAVAILABLE');return out;
 }
 async function probeHost(){
  try{
   const discovered=await call('capabilities',{publicCall:true});
   if(discovered?.schema!=='sutra-web-access-capabilities/v1'||!/^[0-9a-f]{64}$/.test(discovered.sessionToken))throw Error('HOST_UNAVAILABLE');
   if(closed)return;cap=discovered;token=discovered.sessionToken;
   const allowedOps=new Set(discovered.operations??[]);
   for(const option of [...mode.options])option.disabled=!allowedOps.has(option.value);
   if(!allowedOps.has(mode.value))mode.value=allowedOps.has('search')?'search':allowedOps.has('fetch')?'fetch':mode.value;
   hostAvailable=allowedOps.has(mode.value);backend.replaceChildren();
   for(const id of discovered.searchBackends??[]){const option=E('option',id);option.value=id;backend.append(option);}
   resource.placeholder=mode.value==='search'?'Search terms for public sources':'https://example.org/public-report';
   const retrieval=allowedOps.has('fetch')
    ?(discovered.staticHttp==='worker_public_fetch_guarded'
      ?' Bounded exact public-URL retrieval is available after explicit review.'+(discovered.jsRendering==='browser_run_guarded'?' Rendered Browser Run is available as an optional fallback.':'')
      :discovered.jsRendering==='browser_run_guarded'?' Guarded rendered exact-URL retrieval is available after explicit request review.':'')
    :'';
   status.textContent=(discovered.generalWeb===false
    ?'Host research service available with fixed public/scholarly discovery providers. Broad general-web search is not configured on this deployment.'
    :discovered.searchBackends?.length?'Host research service available. Configured search providers: '+discovered.searchBackends.join(', ')+'.':'Host research service available; no search provider is configured.')+retrieval;
  }catch{
   if(closed)return;hostAvailable=false;cap=null;token=null;status.textContent='Host research service is not deployed on this origin. Use the browser-only public web section below; its search coverage is explicitly limited.';
  }finally{if(!closed)sync();}
 }
 function showPlan(p){
  plan.hidden=false;plan.replaceChildren(E('h3','Exact web contact approval'),
   E('p','Caller: '+p.actor+' · '+p.request.operation+' · '+p.request.resource),
   E('p',p.disclosure),E('p',p.caveat),
   E('p','Maximum '+p.budget.maxDurationSeconds+' seconds · '+p.budget.maxDocuments+' document attempts · '+p.budget.maxSearches+' searches · '+p.budget.maxDownloadBytes+' byte retrieval ceiling'+(p.budget.maxRequests?' · '+p.budget.maxRequests+' browser requests':'')+'. Provider costs are estimates, not billing guarantees.'),
   E('small','Request SHA-256: '+p.requestPin,'mono'),
   E('p','No authentication, private network access, external writes or automatic claim verification.','orb-muted'));
 }
 function renderResult(r,pin){
  report=r;output.replaceChildren(E('h3',r.operation==='fetch'?'Public source — unverified':'Search results — discovery only'),
   E('p',r.qualification,'orb-muted'));
  for(const d of r.documents??[]){
   const section=E('article',undefined,'orb-event');section.append(E('p','Requested: '));section.lastChild.append(link(d.url));
   const final=E('p','RETRIEVED: ');final.append(link(d.finalUrl));section.append(final,
    ...(d.discoveryProvider?[E('small','Discovery lineage: '+d.discoveryProvider+' · query: '+d.discoveryQuery+' · candidate: '+d.candidateUrl,'orb-muted')]:[]),
    E('small','Retrieved '+d.retrievedAt+' · '+d.mediaType+' · '+d.parser+' · '+d.textDigest,'orb-muted'),
    E('p',d.render?'Rendering: '+d.render.status+' (source remains unverified)':'Static HTTPS extraction'),
    E('pre',d.text.slice(0,3500)+(d.text.length>3500?'\n… truncated in preview; export report for the full extraction.':''))
   );
   if(typeof stageSource==='function'){
    const stage=button('orb-direct-web-stage','Review exact extraction in evidence form');
    const info=E('p','No claim is admitted automatically; source authenticity and truth remain unverified.','orb-muted');
    const eligible=d.text.length<=16384&&new TextEncoder().encode(d.text).length<=16384;
    stage.disabled=!eligible;
    if(!eligible)info.textContent='Source exceeds the 16 KiB evidence-form limit. Export the full report for bounded/manual source selection.';
    stage.onclick=async()=>{
     if(stage.disabled||running||busy||report!==r)return;
     const ticket=epoch;stage.disabled=true;
     try{
      const c=await prepareWebSourceCandidate({report:r,reportPin:pin,sourceId:d.id});
      if(ticket!==epoch||report!==r)return;
      info.textContent=stageSource(c)?'Exact web extraction staged for human review; no automatic claim admission.':'Staging refused: current workspace form is busy or has conflicting evidence.';
     }catch{if(ticket===epoch&&report===r)info.textContent='Staging refused: report or source digest/provenance did not validate.';}
     finally{stage.disabled=!eligible;}
    };section.append(stage,info);
   }
   output.append(section);
  }
  for(const [resultIndex,row] of (r.results??[]).entries()){
   const entry=E('article',undefined,'orb-event');
   entry.append(E('strong',row.title||'Untitled result'),E('p','DISCOVERED · via '+row.provider+' · '+(row.sourceFamily??'public search')+' · source not read or verified.','orb-muted'));
   if(row.publisher||row.publicationYear||row.doi){
    entry.append(E('small',[(row.publisher||'Publisher unknown'),(row.publicationYear??'year unknown'),...(row.doi?['DOI '+row.doi]:[])].join(' · '),'orb-muted'));
   }
   const href=E('p');href.append(link(row.url));entry.append(href);
   if((cap?.operations??[]).includes('fetch')&&typeof row.url==='string'){
    const retrieve=button('orb-direct-web-retrieve-'+resultIndex,'Review retrieval of this source');
    retrieve.onclick=()=>{
     if(busy||running)return;
     selectedDiscovery=Object.freeze({provider:row.provider,query:r.request.resource,candidateUrl:row.url});
     mode.value='fetch';resource.value=row.url;
     if(cap?.jsRendering==='browser_run_guarded'&&!(cap?.staticHttp&&cap.staticHttp!=='unavailable'&&cap.staticHttp!=='fixed_provider_https_only'))render.checked=true;
     else render.checked=false;
     reset({keepDiscovery:true});sync();prepare.click();
    };
    entry.append(retrieve);
   }
   output.append(entry);
  }
  for(const f of r.providerFailures??[])output.append(E('p','Discovery provider '+f.provider+' unavailable: '+f.code+'. Coverage incomplete.','orb-muted'));
  output.append(E('small','Result SHA-256: '+pin,'mono'));
 }
 function acceptStarted(started,ticket,runningMessage){
  if(ticket!==epoch||closed)return;
  session=started;
  if(started?.state==='closed'&&started.report&&started.reportPin){
   running=false;renderResult(started.report,started.reportPin);status.textContent=started.report.operation==='fetch'?'Approved source retrieval completed. Extraction remains unverified until review.':'Public research search completed. Results remain discovery-only and unverified.';sync();return;
  }
  running=true;status.textContent=runningMessage;void poll(ticket);
 }
 async function poll(ticket){
  if(ticket!==epoch||!session||closed)return;
  try{
   const r=await call('status?id='+encodeURIComponent(session.sessionId));
   if(ticket!==epoch||r.sessionId!==session.sessionId||r.requestPin!==session.requestPin)return;
   status.textContent='Local web operation: '+r.state;
   if(['running','cancelling'].includes(r.state)){timer=setTimeout(()=>void poll(ticket),600);return;}
   running=false;
   if(r.state==='closed'&&r.report)renderResult(r.report,r.reportPin);
   else status.textContent='Web operation '+r.state+': '+(r.reason??'unknown')+'. '+(r.outcome??'No completed evidence admitted.');
   sync();
  }catch(e){
   if(ticket!==epoch||closed)return;
   running=false;status.textContent='Local web status unavailable: '+reason(e)+'. Remote contact and completion state unknown.';sync();
  }
 }
 mode.onchange=()=>{resource.placeholder=mode.value==='search'?'Search terms for public sources':'https://example.org/public-report';reset();};
 resource.oninput=reset;backend.onchange=reset;render.onchange=reset;approve.onchange=sync;
 auto.onclick=async()=>{
  if(auto.disabled)return;
  reset();const ticket=epoch;busy=true;sync();
  try{
   cap=await call('capabilities',{publicCall:true});
   if(ticket!==epoch||cap.schema!=='sutra-web-access-capabilities/v1'||!/^[0-9a-f]{64}$/.test(cap.sessionToken))throw Error('HOST_UNAVAILABLE');
   token=cap.sessionToken;
   const selected=backend.value;
   backend.replaceChildren();
   for(const id of cap.searchBackends){const option=E('option',id);option.value=id;backend.append(option);}
   if(selected&&cap.searchBackends.includes(selected))backend.value=selected;
   // Prefer configured general-web search where available; Wikipedia is a limited free fallback.
   const type=mode.value,chosen=type==='search'?(backend.value||cap.searchBackends[0]):null;
   if(type==='search'&&!chosen)throw Error('SEARCH_UNAVAILABLE');
   const run=await call('auto/start',{data:{operation:type,resource:resource.value.trim(),backend:chosen,render:type==='fetch'&&['local_experimental','browser_run_guarded'].includes(cap.jsRendering)&&render.checked}});
   if(ticket!==epoch)return;
   acceptStarted(run,ticket,'Trusted Sutra runtime dispatched public web request automatically.');
  }catch(e){if(ticket===epoch)status.textContent='Automatic web operation refused: '+reason(e)+'. No completed result claimed.';}
  finally{if(ticket===epoch){busy=false;sync();}}
 };
 prepare.onclick=async()=>{
  if(prepare.disabled)return;
  reset({keepDiscovery:true});const ticket=epoch;busy=true;sync();
  try{
   cap=await call('capabilities',{publicCall:true});
   if(ticket!==epoch||cap.schema!=='sutra-web-access-capabilities/v1'||!/^[0-9a-f]{64}$/.test(cap.sessionToken))throw Error('HOST_UNAVAILABLE');
   token=cap.sessionToken;backend.replaceChildren();
   for(const id of cap.searchBackends){const option=E('option',id);option.value=id;backend.append(option);}
   const type=mode.value;
   if(type==='search'&&!backend.value)throw Error('SEARCH_UNAVAILABLE');
   const requestData={operation:type,resource:resource.value.trim(),backend:type==='search'?backend.value:null,render:type==='fetch'&&['local_experimental','browser_run_guarded'].includes(cap.jsRendering)&&render.checked,...(type==='fetch'&&selectedDiscovery?{discovery:selectedDiscovery}:{})};
   const p=await call('preview',{data:requestData});
   if(ticket!==epoch)return;
   preview=p;showPlan(p);status.textContent='Review before contact; no public request has been dispatched.';
  }catch(e){if(ticket===epoch)status.textContent='Web preview refused: '+reason(e)+'. No external contact authorized.';}
  finally{if(ticket===epoch){busy=false;sync();}}
 };
 start.onclick=async()=>{
  if(start.disabled||!preview)return;const ticket=epoch,p=preview,wasStaticFetch=p.request?.operation==='fetch'&&p.request.render===false;busy=true;approve.checked=false;sync();
  try{
   if(Date.now()>=p.expiresAt)throw Error('APPROVAL_EXPIRED');
   const started=await call('start',{data:{planPin:p.planPin,requestPin:p.requestPin,approvalId:p.approvalId,approvePublicContact:true,approveEstimatedCost:true}});
   if(ticket!==epoch)return;
   preview=null;acceptStarted(started,ticket,'Approved public web operation started.');
  }catch(e){
   if(ticket===epoch){
    const code=reason(e);preview=null;
    if(wasStaticFetch&&cap?.jsRendering==='browser_run_guarded'&&/^STATIC_/.test(code)){
     status.textContent='Static retrieval failed: '+code+'. The source is not evidence. Rendered retrieval requires a separate review and approval.';
     output.replaceChildren(E('p','Static retrieval failed; the discovery candidate remains visible in lineage but no source text was admitted.','orb-muted'));
     const fallback=button('orb-direct-web-render-fallback','Review rendered fallback');
     fallback.onclick=()=>{
      if(busy||running)return;
      render.checked=true;plan.hidden=true;plan.replaceChildren();approve.checked=false;sync();prepare.click();
     };
     output.append(fallback);
    }else status.textContent='Web start refused or status unknown: '+code;
   }
  }
  finally{if(ticket===epoch){busy=false;sync();}}
 };
 cancel.onclick=async()=>{
  if(!running||!session)return;
  try{await call('cancel',{data:{sessionId:session.sessionId}});status.textContent='Cancellation requested; awaiting terminal state.';}
  catch(e){status.textContent='Cancellation status unknown: '+reason(e);}
 };
 download.onclick=()=>{if(report&&saveFile)saveFile(JSON.stringify(report,null,2),'sutra-approved-web-access.json');};
 let hostProbeStarted=false;
 box.addEventListener('toggle',()=>{if(box.open&&!hostProbeStarted&&!closed){hostProbeStarted=true;void probeHost();}});
 sync();
 return Object.freeze({element:box,close(){closed=true;clearTimeout(timer);browserController?.abort();browserEpoch++;epoch++;}});
}
