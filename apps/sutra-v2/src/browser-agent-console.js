import './browser-agent-console.css';
import {makeQualificationReceipt} from './model-qualification-receipt.js';
import {prepareBrowserInvestigation} from './browser-investigation.js';
import {qualifyBrowserModelTool,MODEL_TOOL_QUALIFICATION} from './model-tool-qualification.js';
import {createBrowserByokAdapter,inspectBrowserModelConfig} from '../../../packages/sutra-inference/browser-byok.js';
import {createSiteMcp} from '../../../packages/sutra-runtime/site-tools.js';
import {runInvestigationReview} from '../../../packages/sutra-knowledge/investigation-role-review.js';
import {readBrowserAgentWorkspace} from './reviewed-workspace.js';
const by=id=>document.getElementById(id);
const panel=document.createElement('section');panel.id='browser-agent-console';panel.className='browser-agent-console panel';panel.setAttribute('aria-labelledby','bac-title');
panel.innerHTML='<p class="eyebrow">OPEN AGENTIC WEB / CANONICAL BROWSER NETWORK</p><h2 id="bac-title">Run SUTRA agents in this browser</h2><p>The browser loads <code>agent-manifest.json</code> and <code>sutra.network.json</code>, owns adaptive orchestration with an optional full six-role conformance exercise, and contacts only the model endpoint you approve. Model assistance is optional: bring your own key; deterministic Core needs no key. API keys are kept in memory for the prepared run and are never persisted by SUTRA. Direct endpoints must permit browser CORS; if a provider blocks preflight, use a CORS-capable route or the custom endpoint option.</p><div class="bac-grid"><label>Provider<select id="bac-provider"><option value="otari">Mozilla Otari</option><option value="openrouter">OpenRouter</option><option value="groq">Groq</option><option value="gemini">Google Gemini (OpenAI API)</option><option value="custom">Custom CORS endpoint</option><option value="local_ollama">Local Ollama</option></select></label><label>API base URL<input id="bac-base" type="url" autocomplete="off" spellcheck="false" value="https://api.otari.ai/api/v1" placeholder="https://provider.example/v1"></label><label>Model name<input id="bac-model" autocomplete="off" spellcheck="false" maxlength="120" value="alibaba/qwen-3.5-35b-a3b" placeholder="model/name"></label><label>API key (memory only)<input id="bac-key" type="password" autocomplete="off" spellcheck="false" maxlength="4096" placeholder="Optional for local endpoints"></label></div><label>Execution profile<select id="bac-profile"><option value="ordinary">Ordinary · max 3 calls</option><option value="complex">Complex · max 10 calls</option><option value="conformance">Full conformance · max 20 calls</option></select></label><label>Output tokens requested per call<input id="bac-output-cap" type="number" min="16" max="2048" value="512"></label><p>Connection testing sends only a synthetic prompt once, may be billed, and never reads the workspace. Prepare and approve separately from any investigation.</p><div class="bac-controls"><button id="bac-test-prepare" type="button">Prepare connection test</button><button id="bac-test-run" type="button" disabled>Approve one connection test</button><button id="bac-tool-prepare" type="button">Prepare two-call tool test</button><button id="bac-tool-run" type="button" disabled>Approve bounded tool test</button></div><label>Investigation objective<textarea id="bac-objective" rows="3" maxlength="1000">Inspect the current SUTRA investigation, challenge its assumptions, and explain what should be checked next.</textarea></label><label><input id="bac-peer" type="checkbox"> Permit this run to ask for separate one-time approval before each SUTRA Guide manifest or graph GET.</label><dialog id="bac-peer-consent" aria-labelledby="bac-peer-consent-title"><h3 id="bac-peer-consent-title">Approve exact peer contact?</h3><dl><dt>Contact</dt><dd id="bac-peer-kind">—</dd><dt>Origin</dt><dd id="bac-peer-origin">—</dd><dt>Exact resource</dt><dd id="bac-peer-resource">—</dd><dt>Purpose</dt><dd id="bac-peer-purpose">—</dd><dt>Disclosed fields</dt><dd id="bac-peer-disclosure">—</dd></dl><p>This approval is valid for this exact GET once. The next peer artifact requires a new approval.</p><div class="bac-controls"><button id="bac-peer-allow" type="button">Allow this GET once</button><button id="bac-peer-deny" type="button" class="secondary">Deny</button></div></dialog><div class="bac-controls"><button id="bac-prepare" type="button">Prepare exact browser run</button><button id="bac-run" type="button" disabled>Run approved plan</button><button id="bac-cancel" type="button" class="secondary" disabled>Cancel run</button></div><p id="bac-status" role="status" aria-live="polite">No plan prepared.</p><details><summary>Exact plan preview</summary><pre id="bac-preview" role="region" aria-label="Prepared model request preview" tabindex="0">—</pre></details><details open><summary>Agent activity</summary><pre id="bac-activity" role="region" aria-label="Browser agent activity" tabindex="0">—</pre></details><details><summary>Result</summary><pre id="bac-result" role="region" aria-label="Browser agent result" tabindex="0">—</pre><button id="bac-receipt-export" type="button" disabled>Download synthetic qualification receipt</button><p id="bac-receipt-status" role="status">Only synthetic connection/tool tests can be exported here; no credentials or workspace content.</p></details><div id="bac-proposal" class="bac-proposal" hidden><strong>Local website action proposal</strong><pre id="bac-proposal-json" role="region" aria-label="Proposed action JSON" tabindex="0"></pre><p>This proposal has not changed the page. Confirming applies only the exact displayed question draft in this browser tab.</p><div class="bac-controls"><button id="bac-proposal-confirm" type="button">Confirm exact local change</button><button id="bac-proposal-cancel" type="button" class="secondary">Reject proposal</button></div></div>';
(document.getElementById('agent-studio')??document.querySelector('main')?.firstElementChild)?.before(panel);
let prepared=null,running=null,site=null,currentProposal=null,peerDecision=null,events=[],configEpoch=0,preparing=false,qualificationReceipt=null;
const status=(state,text)=>{by('bac-status').dataset.state=state;by('bac-status').textContent=text;};
const providerPresets=Object.freeze({
 otari:{base:'https://api.otari.ai/api/v1',model:'alibaba/qwen-3.5-35b-a3b'},
 openrouter:{base:'https://openrouter.ai/api/v1',model:''},
 groq:{base:'https://api.groq.com/openai/v1',model:''},
 gemini:{base:'https://generativelanguage.googleapis.com/v1beta/openai',model:''},
 custom:{base:'',model:''},
 local_ollama:{base:'http://localhost:11434/v1',model:''}
});
function readState(){
 const state=readBrowserAgentWorkspace(),current=state.current;
 return {question:state.question,investigationDigest:current?.versionPin??null,triage:current?.triage??'NO_CURRENT_VERSION',visibleStatus:state.visibleStatus,sourceCount:state.sourceCount,bindingCount:state.bindingCount,proposalCount:state.proposalCount,authority:'NONE'};
}
async function reviewLivingVersion(){
 const state=readBrowserAgentWorkspace(),current=state.current;
 if(!current)return {status:'NO_CURRENT_LIVING_VERSION',authority:'NONE',qualification:'Create and evaluate a reviewed investigation version before deterministic role review.'};
 const pin=current.versionPin,runId='browserreview_'+crypto.randomUUID().replaceAll('-','').slice(0,24);
 const result=await runInvestigationReview({versionText:current.versionText,versionPin:pin,runId,timeoutMs:30000,assertCurrent:()=>{
  if(readBrowserAgentWorkspace().current?.versionPin!==pin)throw Error('BROWSER_LIVING_VERSION_STALE');
 }});
 const coordinate=result.artifacts.find(a=>a.kind==='coordinate')?.value;
 if(result.status!=='completed'||!coordinate)throw Error('BROWSER_LIVING_REVIEW_INCOMPLETE');
 return {status:'COMPLETED',versionDigest:pin,tasks:result.tasks.map(t=>({id:t.id,agentId:t.agentId,status:t.status})),coordinate,authority:'NONE',qualification:'Deterministic local role review of the exact current version; no model call, new evidence, truth claim or workspace mutation.'};
}
async function applyQuestion(question){
 const input=by('review-question');if(!input)throw Error('SITE_QUESTION_UNAVAILABLE');
 input.value=question;input.dispatchEvent(new Event('input',{bubbles:true}));input.focus({preventScroll:true});
 return {status:'APPLIED_TO_EDITABLE_DRAFT',field:'review-question',questionLength:question.length,authority:'HUMAN_CONFIRMED_LOCAL'};
}
Object.defineProperty(globalThis,'__SUTRA_AGENT_ACTIONS__',{value:Object.freeze({
 readWorkspace:()=>structuredClone(readState()),
 reviewLivingVersion,
 proposeQuestion:stageQuestionProposal
}),writable:false,configurable:false,enumerable:false});
function proposal(p,handlers){
 currentProposal={proposal:p,confirm:handlers?.confirm??(async()=>site.confirm(p.id)),cancel:handlers?.cancel??(()=>site.cancel(p.id))};
 by('bac-proposal').hidden=false;by('bac-proposal-json').textContent=JSON.stringify(p,null,2);
}
function stageQuestionProposal(question){
 const p={id:'page-proposal-'+crypto.randomUUID(),name:'set_question_draft',effect:'write_local',destination:'SUTRA reviewed workspace question draft',description:'Replace the editable investigation question in this browser tab only after this exact proposal is confirmed.',args:{question},authority:'NONE'};
 proposal(p,{confirm:()=>applyQuestion(question),cancel:()=>true});
 return {status:'REQUIRES_HUMAN_CONFIRMATION',proposal:p,authority:'NONE'};
}
function requestPeerApproval(contact,{signal}={}){
 if(peerDecision||signal?.aborted)return Promise.resolve({decision:'deny',scope:'once'});
 const dialog=by('bac-peer-consent'),allow=by('bac-peer-allow'),deny=by('bac-peer-deny');
 by('bac-peer-kind').textContent=contact.kind==='peer_manifest'?'Peer manifest GET':contact.kind==='peer_graph'?'Peer graph GET':contact.kind;
 by('bac-peer-origin').textContent=contact.origin;by('bac-peer-resource').textContent=contact.resource??'—';by('bac-peer-purpose').textContent=contact.purpose;
 by('bac-peer-disclosure').textContent=contact.disclosure.join(', ');
 return new Promise(resolve=>{
  let done=false;
  const finish=decision=>{if(done)return;done=true;allow.removeEventListener('click',onAllow);deny.removeEventListener('click',onDeny);dialog.removeEventListener('cancel',onCancel);signal?.removeEventListener('abort',onAbort);if(dialog.open)dialog.close();peerDecision=null;resolve({decision,scope:'once'});};
  const onAllow=()=>finish('allow'),onDeny=()=>finish('deny'),onCancel=event=>{event.preventDefault();finish('deny');},onAbort=()=>finish('deny');
  allow.addEventListener('click',onAllow);deny.addEventListener('click',onDeny);dialog.addEventListener('cancel',onCancel);signal?.addEventListener('abort',onAbort,{once:true});
  peerDecision={finish};dialog.showModal();deny.focus();
 });
}
function invalidate(){configEpoch++;prepared?.adapter?.revoke();prepared=null;by('bac-run').disabled=true;by('bac-test-run').disabled=true;by('bac-tool-run').disabled=true;by('bac-preview').textContent='—';if(!running)status('idle','Configuration changed. Prepare a fresh exact run.');}
for(const id of ['bac-provider','bac-base','bac-model','bac-objective','bac-peer','bac-profile','bac-output-cap'])by(id).addEventListener('input',invalidate);
by('bac-provider').addEventListener('change',()=>{
 const preset=providerPresets[by('bac-provider').value];if(!preset)return;
 by('bac-key').value='';by('bac-base').value=preset.base;by('bac-model').value=preset.model;invalidate();
});
by('bac-base').addEventListener('input',()=>{by('bac-key').value='';});
by('bac-key').addEventListener('input',invalidate);
const settings=()=>({baseUrl:by('bac-base').value.trim(),model:by('bac-model').value.trim(),providerLabel:by('bac-provider').value,profile:by('bac-profile').value,output:Number(by('bac-output-cap').value),objective:by('bac-objective').value.trim(),peer:by('bac-peer').checked});
const busyControls=busy=>{by('bac-prepare').disabled=busy;by('bac-test-prepare').disabled=busy;by('bac-tool-prepare').disabled=busy;};
const clearPrepared=()=>{prepared?.adapter?.revoke();prepared=null;by('bac-run').disabled=true;by('bac-test-run').disabled=true;by('bac-tool-run').disabled=true;};
const clearReceipt=()=>{qualificationReceipt=null;by('bac-receipt-export').disabled=true;by('bac-receipt-status').textContent='No current synthetic qualification receipt.';};
const recordReceipt=async(current,kind,result,observedAt,runId)=>{try{qualificationReceipt=await makeQualificationReceipt({config:current.config,kind,result,observedAt,runId});by('bac-receipt-export').disabled=false;by('bac-receipt-status').textContent='Receipt ready. SHA-256 '+qualificationReceipt.pin+' · browser observation only; not proof of live provider or billing.';}catch{clearReceipt();by('bac-receipt-status').textContent='Qualification receipt unavailable: unpinned build or invalid evidence.';}};
by('bac-receipt-export').onclick=()=>{if(!qualificationReceipt||running)return;const url=URL.createObjectURL(new Blob([JSON.stringify(qualificationReceipt,null,2)+'\n'],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='sutra-provider-qualification.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
const prepare=async kind=>{
 if(running||preparing)return;clearReceipt();clearPrepared();preparing=true;busyControls(true);const ticket=++configEpoch,snapshot=settings();events=[];by('bac-activity').textContent='—';by('bac-result').textContent='—';let adapter;
 try{
  const preset=providerPresets[snapshot.providerLabel];if(!preset||snapshot.providerLabel!=='custom'&&snapshot.baseUrl!==preset.base)throw Error('PRESET_ENDPOINT_MISMATCH');
  const config={...inspectBrowserModelConfig(snapshot),authMode:by('bac-key').value?'bearer':'none'},maxCalls=kind==='test'?1:kind==='tool'?2:({ordinary:3,complex:10,conformance:20})[snapshot.profile];
  adapter=createBrowserByokAdapter({...snapshot,apiKey:by('bac-key').value,maxCalls,maxOutputTokens:kind==='test'?32:kind==='tool'?128:snapshot.output,...(kind==='tool'?{maxInputBytes:8192}:{})});
  by('bac-key').value='';
  let plan;
  if(kind==='run'){site=createSiteMcp({readState,reviewLivingVersion,applyQuestion,onProposal:proposal});plan=await prepareBrowserInvestigation({origin:location.origin,objective:snapshot.objective,networkName:'sutra',modelAdapter:adapter,siteTools:site,executionProfile:snapshot.profile});}
  if(ticket!==configEpoch||JSON.stringify(snapshot)!==JSON.stringify(settings())){adapter.revoke();return;}
  prepared={kind,plan,config,adapter,snapshot,peer:snapshot.peer};by('bac-preview').parentElement.open=true;by('bac-preview').textContent=JSON.stringify(kind==='tool'?{...config,...MODEL_TOOL_QUALIFICATION,credential:'memory-only; omitted'}:kind==='test'?{...config,request:'Synthetic connectivity check only',limits:adapter.limits,credential:'memory-only; omitted',billing:'May be billed; actual usage unverified'}:{...plan.preview,credential:'memory-only; omitted',billing:'May be billed; actual usage unverified'},null,2);
  by(kind==='tool'?'bac-tool-run':kind==='test'?'bac-test-run':'bac-run').disabled=false;status('ready','Exact '+(kind==='tool'?'synthetic tool test':kind==='test'?'connection test':'graph, endpoint and model')+' prepared. No model or peer request has been sent.');
 }catch(e){adapter?.revoke();if(ticket===configEpoch){clearPrepared();status('refused','Preparation refused: '+(e?.code??(e?.message==='PRESET_ENDPOINT_MISMATCH'?'PRESET_ENDPOINT_MISMATCH':'INVALID_CONFIGURATION')));}}
 finally{preparing=false;busyControls(false);}
};
by('bac-prepare').onclick=()=>prepare('run');
by('bac-test-prepare').onclick=()=>prepare('test');
by('bac-tool-prepare').onclick=()=>prepare('tool');
function consume(kind){if(!prepared||running||preparing||prepared.kind!==kind)return null;const current=prepared;if(JSON.stringify(current.snapshot)!==JSON.stringify(settings())||by('bac-key').value){invalidate();status('refused','Configuration changed. Prepare and approve again.');return null;}prepared=null;by('bac-run').disabled=true;by('bac-test-run').disabled=true;by('bac-tool-run').disabled=true;by('bac-cancel').disabled=false;busyControls(true);return current;}
by('bac-test-run').onclick=async()=>{
 const current=consume('test');if(!current)return;const controller=new AbortController();running=controller;status('running','Sending one approved synthetic connection test.');const started=performance.now(),observedAt=new Date().toISOString(),runId=crypto.randomUUID();let receipt;
 try{const result=await current.adapter.chat({messages:[{role:'user',content:'Reply with OK only.'}],signal:controller.signal});if(controller.signal.aborted)throw Error('CANCELLED');if(result.toolCalls.length||result.content.trim()!=='OK')throw Error('CONNECTION_RESPONSE');receipt={status:'response_received',elapsedMs:Math.round(performance.now()-started),attemptedCalls:1,requestedMaxOutputTokens:32,reportedModel:result.reportedModel??null,usage:result.usage??null,authority:'NONE'};by('bac-result').parentElement.open=true;by('bac-result').textContent=JSON.stringify({...receipt,provider:current.config.providerLabel,endpoint:current.config.endpoint,model:current.config.model,qualification:'One browser-observed response; no tool compatibility or provider billing attestation.'},null,2);status('completed','Connection test returned OK. Prepare a separate investigation with your credential again.');}
 catch(e){const code=e?.code??(controller.signal.aborted?'CANCELLED':'CONNECTION_RESPONSE');receipt={status:'refused',elapsedMs:Math.round(performance.now()-started),attemptedCalls:current.adapter.budget().attemptedCalls,requestedMaxOutputTokens:32,reportedModel:null,usage:null,code,authority:'NONE'};status('refused','Connection test stopped: '+code);by('bac-result').parentElement.open=true;by('bac-result').textContent='No completed connection test claimed.';}
 finally{current.adapter.revoke();await recordReceipt(current,'connection',receipt,observedAt,runId);running=null;by('bac-cancel').disabled=true;busyControls(false);}
};
by('bac-tool-run').onclick=async()=>{
 const current=consume('tool');if(!current)return;const controller=new AbortController();running=controller;const observedAt=new Date().toISOString(),runId=crypto.randomUUID();let receipt;status('running','Running approved two-call synthetic tool compatibility test.');
 try{receipt=await qualifyBrowserModelTool(current.adapter,{signal:controller.signal});by('bac-result').parentElement.open=true;by('bac-result').textContent=JSON.stringify({...receipt,provider:current.config.providerLabel,endpoint:current.config.endpoint,approvedModel:current.config.model},null,2);status('completed','Tool proposal, local calculation and dependent answer matched. No source truth or provider billing asserted.');}
 catch(e){receipt=e.receipt;by('bac-result').parentElement.open=true;by('bac-result').textContent=JSON.stringify({...receipt,provider:current.config.providerLabel,endpoint:current.config.endpoint,approvedModel:current.config.model},null,2);status('refused','Tool test stopped: '+(e.code??'QUALIFICATION_REFUSED'));}
 finally{current.adapter.revoke();await recordReceipt(current,'tool',receipt,observedAt,runId);running=null;by('bac-cancel').disabled=true;busyControls(false);}
};
by('bac-run').onclick=async()=>{
 const current=consume('run');if(!current)return;
 const controller=new AbortController();running=controller;status('running','Browser-owned '+current.snapshot.profile+' agent run in progress.');
 try{
  const result=await current.plan.run({signal:controller.signal,onEvent:event=>{events.push(event);by('bac-activity').textContent=events.slice(-120).map(e=>[e.kind,e.phase,e.agent??e.tool??'',e.status??''].filter(Boolean).join(' · ')).join('\n')||'—';},decidePeer:(contact,options)=>current.peer?requestPeerApproval(contact,options):'deny'});
  by('bac-result').textContent=result.text+'\n\n'+result.qualification+'\n\nReceipt:\n'+JSON.stringify(result.receipt,null,2);
  status('completed','Completed in-browser orchestration. Model/peer output remains candidate information; local writes still require human confirmation.');
 }catch(e){status('refused','Run stopped: '+(e?.code??e?.message??'BROWSER_RUN_FAILED'));by('bac-result').textContent='No completed result claimed.';}
 finally{current.adapter.revoke();running=null;by('bac-cancel').disabled=true;busyControls(false);}
};
by('bac-cancel').onclick=()=>running?.abort();
by('bac-proposal-confirm').onclick=async()=>{
 if(!currentProposal)return;const pending=currentProposal;currentProposal=null;
 try{const result=await pending.confirm();by('bac-proposal-json').textContent=JSON.stringify({proposal:pending.proposal,result},null,2);status('applied','Human-confirmed local question draft applied. Reseal/re-evaluate the investigation before treating any prior result as current.');}
 catch(e){status('refused','Local proposal refused: '+(e?.code??e?.message??'SITE_PROPOSAL'));}
 finally{by('bac-proposal').hidden=true;}
};
by('bac-proposal-cancel').onclick=()=>{if(currentProposal)currentProposal.cancel?.();currentProposal=null;by('bac-proposal').hidden=true;status('idle','Local proposal rejected; website state unchanged.');};
