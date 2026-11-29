// Objective-first local research UI. Only the already-selected shared model
// connections are sent to the trusted same-origin host. No provider key enters DOM.
import {runTaskGraph} from '../../../packages/sutra-runtime/investigation-tasks.js';
import {chooseBrowserFrontier} from '../../../packages/sutra-research/source-ranker.js';
import {chooseBrowserQuery} from '../../../packages/sutra-research/research-planner.js';
import {prepareBrowserInvestigation} from './browser-investigation.js';
import {prepareAutonomousSourceCandidate} from './research-source-handoff.js';
import {createDirectWebPanel} from './direct-web-panel.js';
import {mountObjectiveOCR} from './ocr/objective-attachment.js';
const E=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const button=(id,text)=>{const e=E('button',text,'orb-button');e.id=id;e.type='button';return e;};
const field=(name,input)=>{const e=E('label',undefined,'orb-field');e.append(E('span',name),input);return e;};
const safeSourceLink=raw=>{try{const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.port||u.href!==raw)return E('span',String(raw));const a=E('a',raw);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a;}catch{return E('span',String(raw));}};
const reason=e=>typeof e?.message==='string'&&/^[A-Z_]{1,60}$/.test(e.message)?e.message:'HOST_UNAVAILABLE';
export function createAutonomousResearchPanel(root,{getModels,openConnections,onEvent=()=>{},onState=()=>{},canStart=()=>true,saveFile,stageSource,getEvidenceSelection,stageManualObjective,ingestLocalOCR,hasLocalOCR=()=>false}){
 let scheduledSequence=0;let token=null,plan=null,session=null,cursor=0,epoch=0,timer=null,busy=false,running=false,report=null,browserReceipt=null,mode=null,reconnects=0,browserController=null,cancelRequested=false;
 const objective=E('textarea');objective.id='orb-autonomous-objective';objective.maxLength=1000;objective.rows=3;objective.placeholder='Ask a question, investigate a claim, or explore an idea…';
 const autoResearch=button('orb-autonomous-auto','Investigate autonomously — no model required'),prepare=button('orb-autonomous-prepare','Prepare local web research'),browserPrepare=button('orb-autonomous-browser-prepare','Prepare browser investigation'),evidencePrepare=button('orb-autonomous-evidence-prepare','Prepare selected evidence review'),peerPrepare=button('orb-autonomous-peer-prepare','Prepare guide peer consultation'),connect=button('orb-autonomous-connections','Model connections'),start=button('orb-autonomous-start','Launch investigation'),cancel=button('orb-autonomous-cancel','Cancel'),download=button('orb-autonomous-export','Export report'),receiptDownload=button('orb-autonomous-receipt','Export browser run receipt');
 const manual=button('orb-autonomous-manual','Investigate locally with my evidence');
 autoResearch.classList.add('orb-primary');
 start.classList.add('orb-primary');
 const approve=E('input');approve.type='checkbox';approve.id='orb-autonomous-approve';
 const reviewToggle=E('input');reviewToggle.type='checkbox';reviewToggle.checked=true;reviewToggle.id='orb-autonomous-review';
 const approvalLabel=field('I approve the displayed model recipients, public web access when needed, and the estimated request limits.',approve);
 const binding=E('input');binding.id='orb-peer-binding';binding.type='url';binding.maxLength=2048;binding.placeholder='Use publisher default';
 const linkSettings=E('details');linkSettings.append(E('summary','Optional caller peer binding'),field('Guide network URL (approved origin only)',binding),E('small','Tab-local only. Does not change publisher links or grant contact approval. Production accepts only the configured guide; alternate loopback is development-only.','orb-muted'));
 const preview=E('div',undefined,'orb-event');preview.id='orb-autonomous-preview';preview.hidden=true;
 const peerConsent=E('section',undefined,'orb-event');peerConsent.id='orb-peer-consent';peerConsent.hidden=true;
 const status=E('p','Choose a browser investigation using the configured publisher model, or local web research using an operator-owned host. A worked example needs neither.','orb-muted');status.id='orb-autonomous-status';status.setAttribute('role','status');
 const result=E('div',undefined,'orb-list');result.id='orb-autonomous-result';
 const controls=E('div',undefined,'orb-controls');controls.append(autoResearch,browserPrepare,manual,prepare,evidencePrepare,peerPrepare,connect,start,cancel,download,receiptDownload);browserPrepare.classList.add('orb-primary');
 const persistence=E('p','Session only: browser runs and local research reports are not durably hosted. Refresh does not restore a run; export reviewed results before leaving. A local host may still finish an interrupted request. No automatic resume or replay.','orb-muted');persistence.id='orb-autonomous-persistence';
 const objectiveField=E('div',undefined,'orb-field orb-ocr-host');
 const objectiveLabel=E('label','What would you like to investigate?');objectiveLabel.htmlFor=objective.id;
 const ocr=mountObjectiveOCR({objective,ingestSource:ingestLocalOCR});
 objectiveField.append(objectiveLabel,objective,ocr.element);
 root.append(E('p','OBJECTIVE-FIRST WORKSPACE','orb-kicker'),E('h2','Explore with SUTRA'),persistence,objectiveField,controls,linkSettings,field('Include optional model review (not independent verification)',reviewToggle),preview,approvalLabel,peerConsent,status,result);
 function state(text,name){status.textContent=text;status.dataset.state=name;}
 function sync(){approvalLabel.firstChild.textContent=plan?.browser?.preview.peerUrl?'I approve the objective and derived messages being sent to the displayed caller router; peer manifest and graph GETs require separate approval. No private workspace evidence.':plan?.browser?.preview.evidence?'I approve the exact displayed source span, source identifier, digest and coordinates being disclosed to this model router, along with my objective. No other workspace evidence or writes.':plan?.browser?'I approve disclosure of my objective and derived messages to the displayed publisher router, within the displayed call limits. No web or private evidence access.':'I approve the displayed model recipients, public web access when needed, and the estimated request limits.';objective.disabled=busy||running;reviewToggle.disabled=busy||running;binding.disabled=busy||running;prepare.disabled=busy||running||!objective.value.trim();autoResearch.disabled=prepare.disabled;manual.disabled=prepare.disabled||typeof stageManualObjective!=='function';browserPrepare.disabled=prepare.disabled;evidencePrepare.disabled=prepare.disabled;peerPrepare.disabled=prepare.disabled;approve.disabled=!plan||busy||running;start.disabled=!plan||!approve.checked||busy||running;cancel.disabled=!running||busy&& !browserController;download.disabled=!report||busy;receiptDownload.disabled=!browserReceipt||busy||running;}
 function decidePeer(contact,{signal}={}){return new Promise(resolve=>{if(signal?.aborted){resolve('deny');return;}const allow=button('orb-peer-allow','Allow this GET once'),remember=button('orb-peer-session','Allow exact GET for this run'),deny=button('orb-peer-deny','Deny this GET');let done=false;const finish=answer=>{if(done)return;done=true;signal?.removeEventListener('abort',cancelled);peerConsent.hidden=true;peerConsent.replaceChildren();resolve(answer);};const cancelled=()=>finish('deny');peerConsent.replaceChildren(E('h3',contact.kind==='peer_manifest'?'Approve peer manifest retrieval':'Approve peer graph retrieval'),E('p',contact.resource),E('p',contact.purpose),E('p','Only public JSON GET. No question, credential, cookies or private evidence sent to the peer publisher. Run-scoped approval expires when the run stops. Cancel revokes all approvals.'),allow,...(contact.scopeOptions?.includes('session')?[remember]:[]),deny);peerConsent.hidden=false;allow.onclick=()=>finish('allow');remember.onclick=()=>finish({decision:'allow',scope:'session'});deny.onclick=()=>finish('deny');signal?.addEventListener('abort',cancelled,{once:true});allow.focus();});}
 function reset(){if(running)return;epoch++;plan=null;report=null;browserReceipt=null;cancelRequested=false;session=null;preview.hidden=true;preview.replaceChildren();approve.checked=false;result.replaceChildren();state('Prepare a fresh investigation using the shared model pool.','idle');sync();}
 function selectedModels(){return getModels().map(x=>({vendor:x.vendor,model:x.model}));}
 async function request(path,{method='GET',data,publicRequest=false}={}){
  const response=await fetch('/api/research/'+path,{method,cache:'no-store',credentials:'same-origin',headers:{...(publicRequest&&!token?{}:{'X-Sutra-Session':token}),...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});
  if(!response.headers.get('content-type')?.includes('application/json'))throw Error('HOST_UNAVAILABLE');
  const value=await response.json();if(!response.ok)throw Error(value?.error??'HOST_UNAVAILABLE');return value;
 }
 function showPlan(p){
  preview.hidden=false;preview.replaceChildren(E('h3','Exact approval preview'),E('p',p.objective),E('p','Selected model pool: '+p.models.map(m=>m.vendor+' / '+m.model).join(' · ')),E('p','Web access: on demand · '+(p.searchBackends.length?'search: '+p.searchBackends.join(', '):'general search unavailable')+' · direct public HTTPS retrieval'),E('p','Maximum '+p.budget.maxModelCalls+' model calls · '+p.budget.maxSearches+' searches · '+p.budget.maxDocuments+' document attempts · '+p.budget.maxDurationSeconds+' seconds'),E('p','Reserved estimated ceiling: USD '+(p.budget.maxCostMicros/1000000).toFixed(3)+' (not an invoice guarantee). Public objective and bounded evidence may be disclosed to the selected models.'),E('small',p.planPin,'mono'),E('small','Review configuration: '+p.reviewMode+' · '+(p.browserScheduled?'Browser chooses admitted queries and public source candidates and schedules host operations; host enforces the approved plan.':'Host scheduling'),'orb-muted'));
 }
 function render(r,pin){
  report=r;result.replaceChildren(E('h3','Investigation result'),E('p',r.terminationReason.replaceAll('_',' ')),E('p',r.qualification,'orb-muted'));
  if(r.modelOnlyAnswer){const a=E('article',undefined,'orb-event');a.append(E('h4','Answer without web research'),E('p',r.modelOnlyAnswer.text),E('small','No external evidence acquired or verified.','orb-muted'));result.append(a);}
  const findings=r.intelligence?.claims??[];
  const handoffButton=(id,label,sourceId,citation)=>{
   const stage=button(id,label),notice=E('p','Unverified source · explicit admission required.','orb-muted');notice.setAttribute('role','status');
   stage.onclick=async()=>{if(stage.disabled||report!==r||busy||running)return;const ticket=epoch;stage.disabled=true;try{
    const c=await prepareAutonomousSourceCandidate({report:r,reportPin:pin,sourceId,citation});
    if(ticket!==epoch||report!==r||busy||running)return;
    notice.textContent=stageSource(c)?'Exact extracted source staged'+(c.selection?' with citation selection':'')+'. Review lineage and explicitly add the source; no claim or quantity admitted.':'Not staged: workspace busy, occupied form, source collision or capacity.';
   }catch{if(ticket===epoch&&report===r)notice.textContent='Source handoff refused: integrity, size or text-format check failed. Export the report for inspection.';}finally{stage.disabled=false;}};
   return [stage,notice];
  };
  if(findings.length){result.append(E('h4','Citation-backed candidate findings'));for(const c of findings){const a=E('article',undefined,'orb-event');a.append(E('strong',c.publicationStatus.replaceAll('_',' ')),E('small',(c.kind==='reported'?'Reported source claim':'Model inference')+' · empirical truth and independence not established','orb-muted'),E('p',c.publicationStatus==='withheld_from_findings'?'Withheld candidate '+c.id:c.statement));for(const [index,cite] of (c.citations??[]).entries()){a.append(E('p','“'+cite.quote+'” — '+cite.sourceId+' · offsets '+cite.locator.startOffset+'–'+cite.locator.endOffset));if(typeof stageSource==='function'&&c.publicationStatus!=='withheld_from_findings')a.append(...handoffButton('orb-autonomous-cite-'+c.id+'-'+index,'Review this exact citation',cite.sourceId,{claimId:c.id,index}));}if(c.review)a.append(E('small','Reviewer: '+c.review.verdict+' · '+c.review.reason));result.append(a);}}
  if(r.documents?.length){result.append(E('h4','Acquired sources'));for(const d of r.documents){const a=E('article',undefined,'orb-event'),stage=button('orb-autonomous-stage-'+d.id,'Review exact source in evidence form'),handoff=E('p','Unverified extracted source · no automatic adoption.','orb-muted');handoff.setAttribute('role','status');const requested=E('p','Requested: ');requested.append(safeSourceLink(d.url));const retrieved=E('p','Retrieved: ');retrieved.append(safeSourceLink(d.finalUrl??d.url));const declaredDate=d.metadata?.['article:published_time']??d.metadata?.date;a.append(E('strong',d.id),requested,retrieved,E('p','Source-declared publication date: '+(typeof declaredDate==='string'?declaredDate:'unknown')+' · not independently verified'),E('small','Retrieved at '+d.retrievedAt+' · '+d.mediaType+' · '+d.textDigest),E('small','Freshness, authenticity, applicability and source definition not established.','orb-muted'),handoff);if(typeof stageSource==='function'){stage.onclick=async()=>{if(stage.disabled||report!==r||busy||running)return;const ticket=epoch;stage.disabled=true;try{const c=await prepareAutonomousSourceCandidate({report:r,reportPin:pin,sourceId:d.id});if(ticket!==epoch||report!==r||busy||running)return;const ok=stageSource(c);handoff.textContent=ok?'Exact extracted text staged. Review lineage and explicitly add the source. Keep the research report for its original URL and source identity.':'Not staged: workspace busy, occupied form, source collision or capacity.';}catch{if(ticket===epoch&&report===r)handoff.textContent='Source handoff refused: integrity, size or text-format check failed. Export the report for inspection.';}finally{stage.disabled=false;}};a.append(stage);}result.append(a);}}
  for(const gap of r.intelligence?.gaps??[])result.append(E('p','Model-proposed gap: '+gap,'orb-muted'));
  for(const conflict of r.intelligence?.conflicts??[]){const a=E('article',undefined,'orb-event');a.append(E('h4','Competing evidence — unresolved'),E('p',conflict.relation+' · '+conflict.status+' · '+conflict.reason),E('small','A model explanation does not settle the difference.','orb-muted'));for(const [index,cite] of (conflict.citations??[]).entries()){a.append(E('p','“'+cite.quote+'” — '+cite.sourceId+' · offsets '+cite.locator.startOffset+'–'+cite.locator.endOffset));if(typeof stageSource==='function')a.append(...handoffButton('orb-autonomous-conflict-'+conflict.id+'-'+index,'Review competing citation',cite.sourceId,{conflictId:conflict.id,index}));}result.append(a);}
  const index=r.evidenceIndex;
  if(index){const details=E('details',undefined,'orb-event');details.id='orb-evidence-index';details.append(E('summary','Deterministic evidence index — not factual verification'));for(const o of index.numericObservations??[])details.append(E('p',o.exactText+' · '+o.sourceId+' · period '+(o.period??'unknown')+' · unit '+(o.unit??'unknown')+' · denominator unknown'));for(const g of index.lineage?.exactTextGroups??[])details.append(E('p','Identical extracted text: '+g.sourceIds.join(', ')+' · independent origin not established'));for(const g of index.lineage?.nearDuplicates??[])details.append(E('p','Possible common origin: '+g.left+' / '+g.right));details.append(E('p','Definition, applicability, source independence and factual truth remain unverified.','orb-muted'));result.append(details);}
  if(r.usage)result.append(E('p','Model calls '+(r.usage.modelCalls??0)+' · searches '+r.usage.searches+' · document attempts '+r.usage.documents+' · estimated reserved USD '+(r.usage.reservedCostMicros/1000000).toFixed(4),'orb-muted'));
  if(pin)result.append(E('small','Report SHA-256: '+pin,'mono'));
 }
 async function poll(ticket){
  if(ticket!==epoch||!session)return;
  try{
   const r=await request('status?id='+encodeURIComponent(session.sessionId)+'&after='+cursor);
   if(ticket!==epoch||r.sessionId!==session.sessionId||r.planPin!==session.planPin)return;
   if(!Array.isArray(r.events)||!Number.isSafeInteger(r.nextCursor)||r.nextCursor!==cursor+r.events.length)throw Error('EVENT_SEQUENCE');
   for(const [i,e] of r.events.entries()){if(e.sessionId!==session.sessionId||e.sequence!==cursor+i+1)throw Error('EVENT_SEQUENCE');onEvent(e,r.mode);}
   cursor=r.nextCursor;reconnects=0;
   if(r.pendingOperation&&!cancelRequested){const op=r.pendingOperation;if(!Number.isSafeInteger(op.sequence)||op.sequence<scheduledSequence||op.sequence>scheduledSequence+1||!['model','search','document','select_document','select_query'].includes(op.kind)||!['bot','orb','spark','drone'].includes(op.role)||!/^[a-f0-9-]{36}$/.test(op.id))throw Error('OPERATION_SEQUENCE');if(op.sequence===scheduledSequence+1){scheduledSequence=op.sequence;const selectionId=op.kind==='select_document'?chooseBrowserFrontier(op.choices,session.approvedObjective):op.kind==='select_query'?chooseBrowserQuery(op.choices):undefined;const wave=await runTaskGraph({tasks:[{id:'operation',kind:'research_operation',agentId:op.role,dependsOn:[]}],handlers:{research_operation:{execute:()=>request('advance',{method:'POST',data:{sessionId:r.sessionId,planPin:r.planPin,operationId:op.id,sequence:op.sequence,...(selectionId?{selectionId}:{})}}),admit:v=>{if(v?.accepted!==true||v.operationId!==op.id||v.sequence!==op.sequence||v.selectionId!==selectionId)throw Error('OPERATION_ACK');return v;}}},runId:'browser_wave_'+op.sequence,version:r.planPin,timeoutMs:10000,concurrency:1,maxPerAgent:1});if(ticket!==epoch)return;if(wave.status!=='completed'){cancelRequested=true;try{await request('cancel',{method:'POST',data:{sessionId:r.sessionId}});}catch{}throw Error('OPERATION_ACK_UNKNOWN');}}}
   state((r.mode==='injected_fixture'?'TEST FIXTURE':'LOCAL HOST')+' · '+r.state+' · '+cursor+' recorded operation events',r.state);
   if(['running','cancelling'].includes(r.state)){timer=setTimeout(()=>void poll(ticket),600);return;}
   running=false;onState(false,{status:cancelRequested?'cancelled':r.state==='closed'&&r.report?'completed':r.state==='paused'?'paused':r.state==='cancelled'?'cancelled':'unknown'});if(cancelRequested){state('Cancellation requested · host reported '+r.state+'. Result withheld; dispatch and billing are not independently confirmed.','cancelled');}else if(r.state==='closed'&&r.report)render(r.report,r.reportPin);else if(r.reason)state(r.state+' · '+r.reason,r.state);sync();
  }catch(e){if(ticket!==epoch)return;state('Connection interrupted: '+reason(e)+'. Host status unknown; no completion claimed.','disconnected');if(++reconnects<=8)timer=setTimeout(()=>void poll(ticket),Math.min(8000,1600*reconnects));else{running=false;onState(false,{status:'unknown'});sync();state('Host disconnected. Execution status is unknown; no result or successful cancellation is claimed.','disconnected');}}
 }
 reviewToggle.addEventListener('change',reset);objective.addEventListener('input',reset);binding.addEventListener('input',reset);approve.addEventListener('change',sync);connect.onclick=openConnections;
 manual.onclick=()=>{
  if(manual.disabled||!canStart())return;
  const question=objective.value.trim();
  // Explicit local handoff only; never retry a refused model route, fetch,
  // import a proposed answer, or implicitly replace a working investigation.
  if(stageManualObjective?.(question)!==true){state('Existing investigation or draft input retained. Save or explicitly reset it before staging another question.','refused');return;}
  reset();state('Exact objective staged locally. Review evidence and interpretations before evaluating; no model or source contact.','manual_staged');
 };
 autoResearch.onclick=async()=>{
  if(autoResearch.disabled||!canStart()){state('Finish or cancel the other active workspace operation first.','refused');return;}
  reset();const ticket=epoch;busy=true;sync();state('Starting autonomous source discovery from your objective…','preparing');
  try{
   const caps=await request('capabilities',{publicRequest:true});
   if(caps?.schema!=='sutra-local-research-capabilities/v1'||!caps.autonomousModelFree||typeof caps.sessionToken!=='string'||!/^[a-f0-9]{64}$/.test(caps.sessionToken))throw Error('HOST_UNAVAILABLE');
   token=caps.sessionToken;mode=caps.mode;
   const s=await request('auto/start',{method:'POST',data:{objective:objective.value.trim().replace(/\s+/gu,' ')}});
   if(ticket!==epoch)return;
   session=s;cursor=0;scheduledSequence=0;reconnects=0;running=true;onState(true);
   state('SUTRA is searching and fetching sources autonomously within a bounded local runtime. No model or per-URL approval.','running');
   void poll(ticket);
  }catch(e){if(ticket===epoch)state('Autonomous research unavailable or refused: '+reason(e)+'. No research completion claimed.','refused');}
  finally{if(ticket===epoch){busy=false;sync();}}
 };
  prepare.onclick=async()=>{
  if(prepare.disabled)return;reset();const ticket=epoch;busy=true;sync();state('Reading local host capabilities…','preparing');
  try{
   const models=selectedModels();if(!models.length||models.length>3)throw Error('MODEL_SELECTION');
   const caps=await request('capabilities',{publicRequest:true});if(caps?.schema!=='sutra-local-research-capabilities/v1'||typeof caps.sessionToken!=='string'||!/^[a-f0-9]{64}$/.test(caps.sessionToken))throw Error('HOST_UNAVAILABLE');
   token=caps.sessionToken;mode=caps.mode;
   if(models.some(m=>!caps.configuredModelVendors.includes(m.vendor)))throw Error('MODEL_CREDENTIAL');
   const p=await request('preview',{method:'POST',data:{objective:objective.value.trim().replace(/\s+/gu,' '),models,reviewEnabled:reviewToggle.checked,browserScheduled:true}});
   if(ticket!==epoch)return;plan=p;showPlan(p);state('Review the shared model pool and scope. No provider request sent.','previewed');
  }catch(e){if(ticket===epoch)state(reason(e)==='MODEL_SELECTION'?'Select one to three model connections first. No avatar assignment is needed.':reason(e)==='MODEL_CREDENTIAL'?'One or more selected model providers are not configured in the local host.':'Local host unavailable or plan refused: '+reason(e)+'. No provider request made.','refused');}
  finally{if(ticket===epoch){busy=false;sync();}}
 };
 async function prepareBrowser(withEvidence,withPeer=false,preferOCR=false){
  if(browserPrepare.disabled)return;reset();const ticket=epoch;busy=true;sync();state('Loading published investigation network and publisher router status…','preparing');
  try{const sourceSelection=()=>getEvidenceSelection?.({preferOCR});const selection=withEvidence?sourceSelection():undefined;if(withEvidence&&!selection)throw Error('EVIDENCE_SELECTION');const p=await prepareBrowserInvestigation({origin:location.origin,objective:objective.value.trim(),selection,getSelection:sourceSelection,peer:withPeer,...(withPeer&&binding.value.trim()?{callerPeerUrl:binding.value.trim()}:{})});if(ticket!==epoch)return;plan={browser:p};const v=p.preview;preview.hidden=false;preview.replaceChildren(E('h3','Browser plan approval'),E('p',v.objective),E('p','Publisher-funded router: '+v.router+' · '+v.model+' · '+v.provider),E('p','Published graph: '+v.network+' / '+v.front+' · '+v.limits.maxModelCalls+' model calls, '+v.limits.maxAgents+' agent invocations, '+v.limits.maxToolCalls+' tool invocations, '+(v.limits.maxContextBytes/1024)+' KiB context per model request, depth '+v.limits.maxDepth+', up to 60 seconds.'),E('p','Site action registry: '+v.actionPolicy.registeredSiteActions+' irreversible actions · external writes disabled. Model output cannot enable them.'),E('small','Resolved graph SHA-256: '+v.graphPin,'mono'),E('small','Publication bytes SHA-256: '+v.artifactDigests.definition,'mono'),E('small','Pinned runtime: '+v.runtimeCommit,'mono'),E('small','Router configuration pin: '+v.inferenceContractId,'mono'),E('p',v.peerUrl?'Guide peer artifacts are fetched only after individual approval; the peer graph runs locally and uses this same model router. No private workspace evidence.':v.evidence?'Only the selected source span plus objective and derived messages may be disclosed; no other workspace evidence or writes.':'Only your objective and derived planning messages are disclosed. No web access, private workspace evidence, writes or verification. Publisher limits apply.'));if(v.peerUrl)preview.append(E('p','Exact guide network: '+v.peerUrl+' · '+v.peerBinding+' binding'));if(v.evidence)preview.append(E('p',v.evidence.sourceId+' · '+v.evidence.sourceDigest+' · UTF-16 offsets '+v.evidence.start+'–'+v.evidence.end),E('pre',v.evidence.quote));state('Review this browser-executed plan. No provider request sent.','previewed');}catch(e){if(ticket===epoch)state('Browser planning unavailable: '+reason(e)+'. No provider request made.','refused');}finally{if(ticket===epoch){busy=false;sync();}}
 }
 browserPrepare.onclick=()=>{const useLocalOCR=hasLocalOCR()===true;void prepareBrowser(useLocalOCR,false,useLocalOCR);};evidencePrepare.onclick=()=>prepareBrowser(true);peerPrepare.onclick=()=>prepareBrowser(false,true);
 start.onclick=async()=>{
  if(start.disabled||!canStart()){state('Finish or cancel the other active workspace operation first.','refused');return;}
  const ticket=epoch,p=plan;busy=true;approve.checked=false;sync();
  if(p.browser){
   if(objective.value.trim()!==p.browser.preview.objective||p.browser.preview.peerUrl&&(binding.value.trim()||'')!==(p.browser.preview.peerBinding==='caller'?p.browser.preview.peerUrl:'')){plan=null;busy=false;state('Objective changed; prepare a new browser plan.','refused');sync();return;}
   plan=null;running=true;browserController=new AbortController();const signal=browserController.signal;onState(true);state('Executing published network in this browser…','running');sync();
   try{const r=await p.browser.run({signal,decidePeer,onEvent:e=>onEvent({kind:'browser.'+e.kind,id:e.id,parent:e.parent,agent:e.agent,tool:e.tool,status:e.status,operation:e.phase},'browser_runtime')});if(ticket!==epoch)return;if(signal.aborted)throw Error('CANCELLED');browserReceipt=r.receipt;result.replaceChildren(E('h3',p.browser.preview.peerUrl?'Candidate peer critique':p.browser.preview.evidence?'Candidate evidence interpretation':'Candidate browser investigation plan'),E('p',r.text),E('p',r.qualification,'orb-muted'),E('small',r.agentCalls+' agent invocations · '+r.modelCalls+' model calls · '+r.graphPin,'mono'));state('Browser network completed · candidate plan only','closed');}catch(e){if(ticket===epoch){const d=e?.dispatch;const detail=d?d.attempted===0?' No model transport attempted.':' '+d.attempted+' model transport attempt(s), '+d.responses+' complete response(s). '+(d.outcome==='outcome_unknown'?'Dispatch outcome unknown. ':'')+'Billing unverified.':'';state((signal.aborted?'Browser execution cancelled; approvals revoked. No completed plan claimed.':'Browser execution refused or incomplete: '+(e?.code??reason(e)))+detail,signal.aborted?'cancelled':'refused');}}finally{if(ticket===epoch){browserController=null;running=false;busy=false;onState(false,{status:status.dataset.state==='closed'?'completed':status.dataset.state==='cancelled'?'cancelled':status.dataset.state==='refused'?'refused':'unknown'});sync();}}return;
  }
  try{
   // A changed pool or question invalidates the prepared request before dispatch.
   const current=selectedModels();if(JSON.stringify(current)!==JSON.stringify(p.models.map(({vendor,model})=>({vendor,model})))||objective.value.trim().replace(/\s+/gu,' ')!==p.objective)throw Error('PLAN_CHANGED');
   if(Date.now()>=p.expiresAt)throw Error('APPROVAL_EXPIRED');
   const s=await request('start',{method:'POST',data:{approvedPlanPin:p.planPin,approvalId:p.approvalId,approvePublicContact:true,approveEstimatedCost:true,approveModelDisclosure:true}});
   if(ticket!==epoch)return;session={...s,approvedObjective:p.objective};cursor=0;scheduledSequence=0;reconnects=0;plan=null;running=true;onState(true);state((mode==='injected_fixture'?'TEST FIXTURE':'LOCAL HOST')+' · investigation started','running');void poll(ticket);
  }catch(e){if(ticket===epoch){plan=null;state('Launch refused or status unknown: '+reason(e),'refused');}}
  finally{if(ticket===epoch){busy=false;sync();}}
 };
 cancel.onclick=async()=>{if(cancel.disabled)return;cancelRequested=true;if(browserController){browserController.abort();state('Browser cancellation and approval revocation requested.','cancelling');return;}if(!session)return;const ticket=epoch,s=session;busy=true;sync();try{await request('cancel',{method:'POST',data:{sessionId:s.sessionId}});if(ticket===epoch&&running)state('Cancellation requested; awaiting confirmed terminal state.','cancelling');}catch(e){if(ticket===epoch&&running)state('Cancellation status unknown: '+reason(e),'disconnected');}finally{if(ticket===epoch){busy=false;sync();}}};
 download.onclick=()=>{if(report&&saveFile)saveFile(JSON.stringify(report),'sutra-autonomous-research-report.json');};
 receiptDownload.onclick=()=>{if(browserReceipt&&saveFile)saveFile(JSON.stringify(browserReceipt,null,2),'sutra-browser-run-receipt.json');};
 const directWeb=createDirectWebPanel(root,{saveFile,stageSource});
 sync();return Object.freeze({invalidate(){if(!busy&&!running)reset();},close(){void ocr.destroy();directWeb.close();clearTimeout(timer);browserController?.abort();epoch++;},isRunning(){return running;}});
}
