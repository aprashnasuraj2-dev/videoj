import {mountDurableReview} from './durable-review.mjs';
import './style.css';
import {mountGuidedDemo} from './guided-demo.mjs';
import {mountDiscoveryDemo} from './discovery-demo.mjs';
import {arithmetic,display} from './local.mjs';
import {createDecisionWorkspace} from './decision.mjs';
import {executeSession} from './session.mjs';
import {createActivity,roles} from './activity.mjs';
import {mountConnections} from './connections.mjs';
import {mountPeerSelector,CURATED_PEERS,INDEPENDENT_CHALLENGE} from './peer.mjs';
import {suggestCapability} from './capability-suggestions.mjs';
import {reviewSourceDetails} from './fact-preservation.mjs';
import {createEvidenceLedger} from './evidence-ledger.mjs';
import {mountMcpSelector} from './mcp.mjs';
import {mountApprovalDialog} from './approval.mjs';
import {createExecutionRecord} from './execution-record.mjs';
import {mountOpenWeb} from './open-web.mjs';
import {mountStudio} from './studio.mjs';
import {mountTaskBrief,formatTaskBrief} from './task-brief.mjs';
import {mountLivingOutcome} from './living-outcome.mjs';
import {createOutcomeDependencies} from '../../../../packages/sutra-workspace/living-outcome.mjs';
import {describeTaskConfiguration} from './task-configuration.mjs';
import {isLocalPlanComparison} from './workspace-entry.mjs';
import {failureExplanation} from './failure-explanation.mjs';
import {checkPublicAvailability} from './public-status.mjs';
import {createRouteState,reduceRouteState} from './route-state.mjs';
import {runDeadlineComparison} from './controlled-comparison.mjs';
import {renderComparisonView} from './comparison-view.mjs';
import {reevaluateFixturePack} from '../../../../packages/sutra-workspace/offline-evaluation.mjs';
const $=id=>document.getElementById(id);let active=null,sequence=0,modeRevision=0;
let executionRecord=null,completedTask=null,composerBrief=null,publicCheck=null;
let routeState=createRouteState({selected:'public'}),comparisonIntent=null,comparisonArtifacts=null;
function clearExecutionRecord(){executionRecord=null;completedTask=null;$('sutra-receipt').hidden=true;$('sutra-receipt-sites').replaceChildren();$('sutra-receipt-summary').textContent='';$('outcome-capture').disabled=true;$('outcome-keep-question').checked=false;$('outcome-keep-answer').checked=false;$('execution-record').hidden=true;$('execution-record-summary').textContent='';$('export-execution').disabled=true;}
function showExecutionRecord(record){
 executionRecord=record;
 $('execution-record-summary').textContent=(record.localComposition?record.localComposition.network+' · local '+record.localComposition.source+' graph SHA-256: '+record.localComposition.digests.definition:record.publication.network+' · publication SHA-256: '+record.publication.digests.definition)+' · '+record.completedSpecialists.length+' completed external specialist(s).'+(record.boundRootGraphDigest?'\nBound root graph JSON SHA-256: '+record.boundRootGraphDigest:'');
 $('execution-record').hidden=false;$('export-execution').disabled=false;
 const receipt=$('sutra-receipt'),sites=$('sutra-receipt-sites');sites.replaceChildren();
 $('sutra-receipt-summary').textContent=record.completedSpecialists.length?record.completedSpecialists.length+' independent external specialist'+(record.completedSpecialists.length===1?'':'s')+' completed before synthesis.':'No external specialist participated in this run.';
 for(const p of record.completedSpecialists){const card=document.createElement('article'),name=document.createElement('b'),origin=document.createElement('span'),digest=document.createElement('small');name.textContent=p.front+' · '+p.name;origin.textContent=p.origin;digest.textContent='Graph '+p.digests.definition.slice(0,12)+'… · Manifest '+p.digests.manifest.slice(0,12)+'…';card.append(name,origin,digest);sites.append(card);}
 receipt.hidden=false;
}
let decisionWorkspace=createDecisionWorkspace(),decisionEpoch=0,lastDecision=null,comparing=false,pendingReview=null;
const setReviewEnabled=enabled=>{for(const b of document.querySelectorAll('[data-review-mode]'))b.disabled=!enabled;};
function clearReview(){pendingReview=null;$('review-context').hidden=true;$('review-summary').textContent='';}
function clearGroundedResult(){$('evidence-ledger').hidden=true;$('evidence-ledger-list').replaceChildren();$('fact-review').hidden=true;$('fact-review-list').replaceChildren();$('local-next').hidden=true;clearExecutionRecord();$('grounded-result').hidden=true;$('grounded-result').textContent='';$('peer-contributions').hidden=true;$('peer-contribution-list').replaceChildren();$('local-contributions').hidden=true;$('local-contribution-list').replaceChildren();$('mcp-observations').hidden=true;$('mcp-observation-list').replaceChildren();comparisonArtifacts=null;$('controlled-comparison').hidden=true;$('controlled-comparison').replaceChildren();}
function showContributions(rows){
 const target=$('peer-contribution-list');target.replaceChildren();$('peer-contributions').hidden=!rows?.length;
 for(const r of rows??[]){const card=document.createElement('article'),name=document.createElement('h4'),body=document.createElement('p'),source=document.createElement('p');name.textContent=r.front+' @ '+r.origin+' / '+r.name;body.textContent=r.text+(r.truncated?' … [excerpt truncated]':'');source.className='muted';source.textContent='Unverified model-generated contribution · Graph SHA-256: '+r.digests.definition;card.append(name,body,source);target.append(card);}
}
function showLocalContributions(rows){
 const target=$('local-contribution-list');target.replaceChildren();$('local-contributions').hidden=!rows?.length;
 for(const r of rows??[]){const card=document.createElement('article'),title=document.createElement('h4'),body=document.createElement('p'),label=document.createElement('p');title.textContent=r.role+' · local team';body.textContent=r.text+(r.truncated?' … [excerpt truncated]':'');label.className='muted';label.textContent='Completed role output · unverified model-generated text';card.append(title,body,label);target.append(card);}
}
function showMcpObservations(rows){
 const target=$('mcp-observation-list');target.replaceChildren();$('mcp-observations').hidden=!rows?.length;
 for(const r of rows??[]){
  const section=document.createElement('article'),heading=document.createElement('h4'),source=document.createElement('p');
  heading.textContent=r.origin+' · '+(r.toolProfile==='public_search'?'search':'read_public');
  source.className='muted';source.textContent=r.endpoint+' · MCP '+r.protocolVersion+' · unverified third-party material';
  section.append(heading,source);
  for(const item of r.items){const p=document.createElement('p');p.textContent=item.id+' — '+item.excerpt;section.append(p);}
  if(!r.items.length){const p=document.createElement('p');p.textContent='No records returned by the completed public read.';section.append(p);}
  target.append(section);
 }
}
const comparisonButton=()=>$('plans').querySelector('button[type=submit],button:not([type])');
function resetDecision(){decisionEpoch++;decisionWorkspace=createDecisionWorkspace();lastDecision=null;comparing=false;comparisonButton().disabled=false;$('export-decision').disabled=true;setReviewEnabled(false);$('comparison').textContent='';$('comparison-revision').textContent='';}
const mode=()=>document.querySelector('input[name=mode]:checked').value;
const status=t=>$('status').textContent=t,answer=t=>$('answer').textContent=t;
function syncMode(){
 $('question').placeholder=mode()==='local'?'Try 125 * 8 or “Compare two plans”':'What would you like to understand or decide?';
 $('submit').textContent=mode()==='local'?'Run local tool':'Run agents';$('local-workbench').hidden=mode()!=='local';
 modeRevision++;routeState=reduceRouteState(routeState,{type:'select',mode:mode()});if(mode()==='local')comparisonIntent=null;publicCheck?.abort();active?.controller.abort();clearReview();clearGroundedResult();answer('');status(active?'Cancelling previous task…':'Ready to explore.');$('run-mode').textContent='No run yet';$('route-observation').textContent='';$('stream-progress').textContent='';$('elapsed').textContent='0.0s';for(const key of ['agent-count','model-count','tool-count'])$(key).textContent='0';$('events').replaceChildren();showHandoffs([]);showNodes(mode()==='local'?['local']:['planner','analyst','critic']);$('key').value='';resetDecision();$('compare').hidden=true;$('byok').hidden=mode()!=='byok';$('public-route-panel').hidden=mode()!=='public';$('mode-note').textContent=mode()==='local'?'Local tools are deterministic, not a chatbot: calculate, compare plans, review text or prepare a task brief. Choose an AI mode for open-ended questions.':mode()==='byok'?'Your question goes directly to the selected provider.':'The developer supplies the AI connection. Your question goes to the selected provider. Avoid sensitive information.';}
$('modes').addEventListener('change',syncMode);syncMode();
for(const [button,question] of [['local-calc-example','125 * 8'],['local-plan-example','Compare two internet plans']]){
 $(button).addEventListener('click',()=>{if(active||mode()!=='local')return;$('question').value=question;$('question').dispatchEvent(new Event('input',{bubbles:true}));$('ask').requestSubmit();});
}
$('local-verify-open').addEventListener('click',()=>{$('local-verification').open=true;$('local-verify-source').focus();});
$('local-verify-sample').addEventListener('click',()=>{$('local-verify-source').value='Deadline: 20 December 2026. Maximum 15% margin.';$('local-verify-answer').value='Deadline: 21 December 2026. Maximum 20% margin.';$('local-verify-status').textContent='Sample ready. Run the check to compare values.';$('local-verify-findings').replaceChildren();});
$('local-verify-run').addEventListener('click',()=>{
 const source=$('local-verify-source').value.trim(),candidate=$('local-verify-answer').value.trim(),list=$('local-verify-findings');list.replaceChildren();
 if(!source||!candidate){$('local-verify-status').textContent='Enter both original and rewritten text.';return;}
 const review=reviewSourceDetails('Rewrite: '+source,candidate);
 if(!review){$('local-verify-status').textContent='No supported source detail was detected. This does not establish correctness.';return;}
 $('local-verify-status').textContent=review.sourceCount+' source details detected · '+review.conflicts.length+' possible conflicts · '+review.reviews.length+' items to review. Text comparison only; no independent verification.';
 for(const finding of review.findings){const li=document.createElement('li');li.textContent=finding.state+' · '+finding.label+' '+finding.value+' — '+finding.reason;list.append(li);}
});

const publicMessages={'setup-required':'Developer-provided AI needs a configuration update. You can use Your keys or try the local demo.',admitted:'Developer-provided AI is available. No personal key is needed.',degraded:'Developer-provided AI is available with limited capacity.',cooldown:'Developer-provided AI routes are temporarily cooling down. Use your own account or Local tools, or check again later.','health-unavailable':'Developer-provided AI is temporarily unavailable because shared provider health could not be verified. No provider request will be sent. Use your own account or Local tools, or check again later.',disabled:'Developer-provided AI is disabled on this deployment. Use your own account or Local tools below.',unqualified:'Developer-provided AI is unavailable until the developer verifies the provider configuration. Use your own account or Local tools.',unreachable:'Developer-provided AI status could not be reached. Retry the check or choose another mode.'};
function showPublicAvailability(state){$('public-availability').textContent=publicMessages[state]??publicMessages.unqualified;$('public-alternatives').hidden=state==='admitted'||state==='degraded';}
async function refreshPublicAvailability(){if(active||mode()!=='public')return;publicCheck?.abort();routeState=reduceRouteState(routeState,{type:'public_check_start'});const checkRevision=routeState.publicCheckRevision,controller=new AbortController();publicCheck=controller;$('public-check').disabled=true;$('public-availability').textContent='Checking developer-provided AI availability…';try{const result=await checkPublicAvailability({origin:location.origin,signal:controller.signal,timeoutMs:15000});if(controller.signal.aborted)return;routeState=reduceRouteState(routeState,{type:'public_check_result',revision:checkRevision,value:result});if(routeState.selected==='public'&&routeState.publicAvailability===result)showPublicAvailability(result);}finally{if(publicCheck===controller){publicCheck=null;$('public-check').disabled=false;}}}
$('public-check').addEventListener('click',refreshPublicAvailability);
function showPublicPanel(){const selected=mode();$('public-route-panel').hidden=selected!=='public';if(selected!=='public')publicCheck?.abort();}
$('modes').addEventListener('change',()=>{showPublicPanel();if(mode()==='public')void refreshPublicAvailability();});
for(const button of document.querySelectorAll('[data-public-alternative]'))button.addEventListener('click',()=>{if(active)return;if(button.dataset.publicAlternative==='local'){startLocalDemo();return;}document.querySelector('input[name=mode][value='+button.dataset.publicAlternative+']').checked=true;syncMode();showPublicPanel();$(button.dataset.publicAlternative==='byok'?'connect-otari':'question').focus();});
showPublicPanel();
function reveal(target){
 target.focus({preventScroll:true});
 target.scrollIntoView({block:'start'});
}
function startLocalDemo(){
 if(active)return;
 document.querySelector('input[name=mode][value=local]').checked=true;
 syncMode();
 document.querySelector('.proof-demos').open=true;
 $('demo-run').click();
 reveal(matchMedia('(max-width:640px)').matches?$('demo-run'):$('demo-title'));
}
$('demo-edit').addEventListener('click',()=>{
 if(active)return;
 document.querySelector('input[name=mode][value=local]').checked=true;
 syncMode();
 $('compare').hidden=false;
 $('run-mode').textContent='Deterministic · zero model calls';
 reveal($('compare'));
 void calc();
});
for(const button of document.querySelectorAll('[data-start-action]'))button.addEventListener('click',async()=>{
 if(active)return;
 const action=button.dataset.startAction;
 if(action==='public'){
  comparisonIntent=null;document.querySelector('input[name=mode][value=public]').checked=true;syncMode();showPublicPanel();$('question').focus();status('Developer-provided AI selected. Availability will be checked before a task runs.');void refreshPublicAvailability();
 }else if(action==='openweb'||action==='openweb-evidence'){
  comparisonIntent=null;document.querySelector('input[name=mode][value=public]').checked=true;syncMode();showPublicPanel();
  $('question').value=INDEPENDENT_CHALLENGE.question;refreshSuggestion();$('peer-panel').open=true;reveal($('peer-panel'));
  status('Preparing two independently operated agentic websites. Approve each live manifest and graph inspection.');
  try{await peerSelector.prepareIndependentPair();status('Two independent sites are pinned and selected. Press Run agents to run both specialists; their live publications will be revalidated before inference.');$('question').focus();void refreshPublicAvailability();}
  catch(e){const code=/^[A-Z_]{1,80}$/.test(e?.code??e?.message??'')?(e.code??e.message):'PEER_UNAVAILABLE';status('Independent two-site preparation stopped: '+code);}
 }else if(action==='deadlines'){
  document.querySelector('input[name=mode][value=public]').checked=true;syncMode();showPublicPanel();comparisonIntent='deadline';
  $('question').value='Find relevant opportunities that close in the next 28 days. Include explicit deadline dates, record identity and public source links.';refreshSuggestion();
  document.querySelector('[data-peer-example=deadlinedesk]')?.click();$('peer-panel').open=true;$('question').focus();status('Deadline comparison prepared. Inspect Deadline Desk, enable it, then run the same task with and without that specialist.');void refreshPublicAvailability();
 }else if(action==='byok'){comparisonIntent=null;
  document.querySelector('input[name=mode][value=byok]').checked=true;syncMode();showPublicPanel();$('connect-otari').focus();
 }else if(action==='discovery'||action==='proof'){
  document.querySelector('.proof-demos').open=true;
  reveal($('discovery-title'));
  // The first-run button explicitly discloses the four snapshot reads. It must
  // not inherit the seven-read recheck option or trigger another active run.
  if(action==='proof'&&!$('discovery-run').disabled){$('discovery-refresh').checked=false;$('discovery-run').click();}
 }else if(action==='local')startLocalDemo();
});
$('comparison-replay-run').addEventListener('click',async()=>{
 const target=$('comparison-replay-result'),file=$('comparison-replay-file').files?.[0];target.textContent='';
 if(!file){target.textContent='Choose a fixture pack first.';return;}
 $('comparison-replay-run').disabled=true;
 try{if(file.size<2||file.size>262144)throw Error('FIXTURE_SIZE');const pack=JSON.parse(await file.text()),answerText=$('comparison-replay-answer').value;const result=await reevaluateFixturePack(pack,{answerText:answerText.trim()?answerText:null});target.textContent=JSON.stringify(result,null,2);}
 catch(e){target.textContent='Offline replay stopped: '+(/^[A-Z_]{2,80}$/.test(e?.message??'')?e.message:'FIXTURE_INVALID');}
 finally{$('comparison-replay-run').disabled=false;}
});
const approvals=mountApprovalDialog();
mountGuidedDemo();
mountDiscoveryDemo();
const connections=mountConnections({onBusy:()=>!!active,requestApproval:approvals.request,onConnected:()=>{document.querySelector('input[name=mode][value=byok]').checked=true;syncMode();}});
void connections.finish();
const peerSelector=mountPeerSelector({onBusy:()=>!!active,decide:approvals.decide,getQuestion:()=>$('question').value});
const mcpSelector=mountMcpSelector({decide:approvals.decide});
mountOpenWeb({selector:peerSelector,onBusy:()=>!!active,getQuestion:()=>$('question').value});
const studio=mountStudio({onBusy:()=>!!active});
const outcome=mountLivingOutcome({onBusy:()=>!!active,getCompleted:()=>completedTask,onUse:(text,brief)=>{clearReview();composerBrief=brief;$('question').value=text;refreshSuggestion();$('question').focus();status('Saved question copied for a new task. Nothing submitted.');},onEditBrief:brief=>{taskBrief.editFromOutcome(brief);$('task-brief-panel').open=true;$('brief-goal').focus();}});
const taskBrief=mountTaskBrief({onBusy:()=>!!active,onUse:(text,brief)=>{clearReview();composerBrief=brief;$('question').value=text;refreshSuggestion();$('question').focus();status('Task brief copied to the composer. Nothing submitted.');},onRetain:brief=>{outcome.prepareLocal(brief);$('living-outcome').open=true;$('outcome-notes').focus();}});
let suggestedCapability=null;
function showFactReview(question,answer){
 const review=reviewSourceDetails(question,answer),panel=$('fact-review'),list=$('fact-review-list');
 list.replaceChildren();panel.hidden=!review;
 if(!review)return null;
 if(!review.findings.length){const li=document.createElement('li');li.textContent='No deterministic source-detail discrepancy found. Semantic correctness and external truth were not verified.';list.append(li);return review;}
 for(const finding of review.findings){const li=document.createElement('li');li.textContent=(finding.state==='conflict'?'Possible conflict':'Review')+' · '+finding.label+' · '+finding.value+' — '+finding.reason;list.append(li);}
 return review;
}
function renderEvidenceLedger(value){
 const panel=$('evidence-ledger'),target=$('evidence-ledger-list');target.replaceChildren();panel.hidden=!value;
 if(!value)return;
 for(const row of value.entries){const card=document.createElement('article'),title=document.createElement('h4'),status=document.createElement('p'),body=document.createElement('p');title.textContent=row.label;status.className='muted';status.textContent=row.kind+' · '+row.status+(row.executionOutcome?' · '+row.executionOutcome:'')+(row.origin?' · '+row.origin:'')+(row.authorizationBoundary?' · '+row.authorizationBoundary:'')+(row.artifactDigest?' · artifact '+row.artifactDigest:'')+(row.resultDigest?' · '+(row.resultDigestKind==='peer-read-observation'?'peer read':row.resultDigestKind==='mcp-read-result'?'MCP read result':'result')+' '+row.resultDigest:'');body.textContent=row.detail;card.append(title,status,body);if(row.sourceReference){try{const url=new URL(row.sourceReference);if(url.protocol==='https:'&&!url.username&&!url.password&&!url.search&&!url.hash){const link=document.createElement('a');link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Open public source or artifact';card.append(link);}}catch{}}target.append(card);}
}
function refreshSuggestion(){
 suggestedCapability=suggestCapability($('question').value,CURATED_PEERS);
 $('capability-suggestion').hidden=!suggestedCapability;
 $('capability-reason').textContent=suggestedCapability?('Useful external capability: '+suggestedCapability.label+' — '+suggestedCapability.reason):'';
}
$('question').addEventListener('input',()=>{composerBrief=null;refreshSuggestion();});
$('capability-review').addEventListener('click',()=>{
 if(active||!suggestedCapability)return;
 const id=suggestedCapability.id;
 // Only select a URL from the local curated directory; inspection and execution remain separate approvals.
 const button=[...document.querySelectorAll('[data-peer-example]')].find(el=>el.dataset.peerExample===id);
 if(!button)return;
 button.click();$('peer-panel').open=true;$('peer-inspect').focus();
});
refreshSuggestion();
function reviewConfiguration(){
 const selected=mode(),target=$('task-configuration-result');
 try{
  const decision=pendingReview?.mode===selected;
  const local=selected==='local'?null:studio.forRun();
  const peer=selected==='local'||decision?null:peerSelector.forRun();
  const mcp=selected==='local'?null:mcpSelector.forRun();
  target.textContent=describeTaskConfiguration({mode:selected,local,peers:peer?.selection??[],workspaceTool:!decision&&$('workspace-tool').checked,mcp,decision,account:connections.preview()}).join('\n');
 }catch(e){target.textContent=failureExplanation(e,selected).message+' Configuration review is not an approval.';}
}
$('review-task-configuration').addEventListener('click',()=>{if(!active)reviewConfiguration();});
const openPanel=(panel,focus)=>{$(panel).open=true;$(focus).focus();};
for(const [button,field] of [['discover-other-manifest','peer-directory-url'],['discover-other-network','peer-url']])$(button).addEventListener('click',()=>{if(!active)openPanel('peer-panel',field);});
for(const [button,panel,focus] of [['start-brief','task-brief-panel','brief-goal'],['start-team','peer-panel','peer-directory-url'],['start-network','studio-panel','studio-name'],['start-outcome','living-outcome','outcome-notes']])$(button).addEventListener('click',()=>{if(!active)openPanel(panel,focus);});
$('brief-from-question').addEventListener('click',()=>{if(active)return;const q=$('question').value.trim();if(!q||q.length>300){status('Enter a goal of up to 300 characters in the brief. Your question remains unchanged.');openPanel('task-brief-panel','brief-goal');return;}$('brief-goal').value=q;$('brief-goal').dispatchEvent(new Event('input',{bubbles:true}));openPanel('task-brief-panel','brief-outcome');status('Question copied into the brief goal. Add your desired outcome; nothing submitted.');});
function showNodes(names=[],states=[]){const map=new Map(states);$('nodes').replaceChildren(...names.map(name=>{const node=document.createElement('div');node.className='node';node.dataset.state=map.get(name)??'idle';const orb=document.createElement('span');orb.className='orb';orb.setAttribute('aria-hidden','true');orb.textContent=roles[name.split(' @ ')[0]]??'✦';const label=document.createElement('b');label.textContent=name;const state=document.createElement('small');state.textContent=node.dataset.state==='idle'?'Not invoked':node.dataset.state==='ok'?'Completed':node.dataset.state;node.append(orb,label,state);return node;}));}
function showHandoffs(edges){$('handoffs').replaceChildren(...edges.map(e=>{const li=document.createElement('li');li.textContent=e.from+' → '+e.to+(e.invocations>1?' · '+e.invocations+' invocations':'');return li;}));$('handoff-empty').hidden=edges.length>0;}
function timeline(event){if($('events').children.length>=150)return;const li=document.createElement('li'),icon=document.createElement('span'),body=document.createElement('span');icon.setAttribute('aria-hidden','true');icon.textContent=event.phase==='start'?'↗':event.state==='ok'?'✓':'!';body.textContent=(event.parent&&event.kind==='agent'?event.parent+' → ':'')+event.who+' · '+event.label;li.append(icon,body);$('events').append(li);}
async function calc(){
 if(mode()!=='local'||$('compare').hidden||comparing)return;
 const epoch=decisionEpoch,workspace=decisionWorkspace;
 const p=Object.fromEntries(new FormData($('plans')));
 comparing=true;comparisonButton().disabled=true;$('export-decision').disabled=true;setReviewEnabled(false);
 status('Calculating with the exact Core…');showNodes(['local'],[['local','running']]);
 try{
  const r=await workspace.compare(p);
  if(epoch!==decisionEpoch||mode()!=='local'||$('compare').hidden)return;
  const old=lastDecision;
  $('comparison').textContent='A total: '+display(r.a)+'\nB total: '+display(r.b)+'\n'+(r.winner==='Tie'?'Equal cost.':'Plan '+r.winner+' saves '+display(r.savings));
  $('comparison-revision').textContent=old?'Previous: A '+display(old.a)+', B '+display(old.b)+' ('+old.winner+'). Core reused '+r.stats.reused.length+' receipts; '+r.stats.executed.length+' evaluated.':'Exact Core receipt generated. Inputs are caller-declared, not independently sourced.';
  lastDecision=r;$('export-decision').disabled=false;setReviewEnabled(true);
  status('Comparison completed locally.');$('comparison').scrollIntoView({block:'nearest'});showNodes(['local'],[['local','ok']]);timeline({who:'Local Core',kind:'local',phase:'end',state:'ok',label:'Exact plan totals and receipts generated'});
 }catch(e){
  if(epoch!==decisionEpoch)return;
  $('comparison').textContent=e instanceof Error?e.message:'Comparison failed.';
  $('comparison-revision').textContent=lastDecision?'Previous valid record retained; correct the input before exporting.':'';
  status('Check the comparison inputs.');showNodes(['local'],[['local','error']]);
 }finally{if(epoch===decisionEpoch){comparing=false;comparisonButton().disabled=false;}}
}
function downloadJson(name,value){const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('export-execution').addEventListener('click',()=>{
 if(!executionRecord||active||$('export-execution').disabled)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(executionRecord,null,2)+'\n'],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='sutra-execution-record.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
$('export-decision').addEventListener('click',()=>{
 if(!lastDecision||comparing||mode()!=='local'||$('export-decision').disabled)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(lastDecision.record,null,2)+'\n'],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='sutra-decision.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
$('plans').addEventListener('input',()=>{
 if($('compare').hidden)return;
 decisionEpoch++;
 comparing=false;
 comparisonButton().disabled=false;
 $('export-decision').disabled=true;
 setReviewEnabled(false);
 $('comparison').textContent='';
 $('comparison-revision').textContent='Prices or duration changed. Recalculate to update your result.';
 status('Recalculate to apply changes.');
});
$('plans').addEventListener('submit',e=>{e.preventDefault();calc();});
$('clear-review').addEventListener('click',clearReview);
for(const b of document.querySelectorAll('[data-review-mode]'))b.addEventListener('click',()=>{
 if(active||comparing||mode()!=='local'||!lastDecision||b.disabled)return;
 const inputs=lastDecision.record.inputs,target=b.dataset.reviewMode;
 if(!['public','byok'].includes(target))return;
 document.querySelector('input[name=mode][value='+target+']').checked=true;syncMode();
 pendingReview=Object.freeze({mode:target,inputs});
 $('review-summary').textContent='Months '+inputs.months+' · A monthly '+inputs.a+', setup '+inputs.setup+' · B monthly '+inputs.b+' for '+inputs.intro+' months, then '+inputs.renewal+'. Same currency; no B setup or other charges.';
 $('review-context').hidden=false;$('question').value='Review my approved plan comparison and identify important missing assumptions.';refreshSuggestion();$('question').focus();
});
for(const b of document.querySelectorAll('[data-example]'))b.addEventListener('click',()=>{if(active)return;comparisonIntent=null;const k=b.dataset.example;if(['math','compare'].includes(k)){document.querySelector('input[value=local]').checked=true;syncMode();}$('question').value=k==='math'?'125 * 8':k==='compare'?'Compare two internet plans':k==='learn'?'Explain how satellites stay in orbit, using an analogy and a critical review.':k==='plan'?'Help me plan a small community library project.':'What makes an open network of AI agents useful?';refreshSuggestion();$('question').focus();});
$('cancel').addEventListener('click',()=>active?.controller.abort());
showNodes(['planner','analyst','critic']);
$('ask').addEventListener('submit',async e=>{e.preventDefault();if(active)return;const question=$('question').value.trim();if(!question){status('Enter a question.');return;}publicCheck?.abort();const controller=new AbortController(),id=++sequence,selected=mode(),revision=modeRevision,activity=createActivity(),started=performance.now();const approvedInputs=pendingReview?.mode===selected?pendingReview.inputs:undefined;const submittedBrief=composerBrief&&formatTaskBrief(composerBrief)===question?composerBrief:null;let names=selected==='local'?['local']:['planner','analyst','critic'];active={controller,id};const render=()=>{const s=activity.snapshot();$('agent-count').textContent=s.agents;$('model-count').textContent=s.models;$('tool-count').textContent=s.tools;$('stream-progress').textContent=s.stream.events?'SSE transport · '+s.stream.events+' data events · '+s.stream.contentChars+' response characters · '+s.stream.toolFragments+' tool fragments':'';showNodes([...new Set([...names,...s.nodes.map(n=>n[0])])],s.nodes);showHandoffs(s.edges);};const tick=()=>{if(revision===modeRevision)$('elapsed').textContent=((performance.now()-started)/1000).toFixed(1)+'s';};const timer=setInterval(tick,200);
 $('submit').disabled=true;$('cancel').disabled=false;$('events').replaceChildren();$('route-observation').textContent='';clearGroundedResult();resetDecision();$('compare').hidden=true;$('run-mode').textContent=selected==='local'?'Deterministic · zero model calls':selected==='byok'?'BYOK · live inference':'Developer-provided AI · live inference when available';answer('');status('Request received.');render();tick();
 try{if(selected==='local'){reveal($('status'));showNodes(names,[['local','running']]);if(submittedBrief){outcome.prepareLocal(submittedBrief,{allowCurrentRun:true});$('living-outcome').open=true;answer('Your task brief is ready as a local outcome. Add human-authored notes, revise it or download it. No model-generated answer was produced.');status('Task brief prepared locally.');showNodes(names,[['local','ok']]);return;}let result=await arithmetic(question);if(controller.signal.aborted||id!==sequence)return;if(result!==null){answer(result);status('Completed locally.');timeline({who:'Local calculator',kind:'local',phase:'end',state:'ok',label:'Exact calculation completed'});}else if(isLocalPlanComparison(question)){$('compare').hidden=false;answer('Enter actual values in the comparison form. The example inputs are not extracted from your question.');status('Local comparison ready.');reveal($('compare'));showNodes(names,[['local','idle']]);return;}else{answer('Local mode supports public agent directory and graph inspection, task briefs and bounded arithmetic. Choose Developer-provided AI or Your keys for a model-generated answer, or turn this question into a task brief below.');$('local-next').hidden=false;status('Unsupported local request.');showNodes(names,[['local','error']]);return;}showNodes(names,[['local','ok']]);return;}
 if(comparisonIntent==='deadline'){
  const selectedPeer=peerSelector.forRun();if(!selectedPeer)throw Error('PEER_REQUIRED');
  status('Running controlled comparison · SUTRA alone first…');$('run-mode').textContent='Controlled comparison · same route and task';
  const comparison=await runDeadlineComparison({origin:location.origin,mode:selected,question,connections,peer:selectedPeer,signal:controller.signal,onArmReady:(arm,r)=>{if(controller.signal.aborted)return;status(arm==='baseline'?'SUTRA alone is running on '+r.provider+' / '+r.model+'…':'Running the same task with the selected specialist on '+r.provider+' / '+r.model+'…');},onEvent:(arm,event)=>{if(controller.signal.aborted||event.phase==='update')return;timeline({who:(arm==='baseline'?'A · ':'B · ')+(event.who??'runtime'),kind:event.kind??'run',phase:event.phase??'end',state:event.status==='error'?'error':event.phase==='end'?'ok':'running',label:event.label??'controlled run event'});}});
  if(controller.signal.aborted)return;comparisonArtifacts=Object.freeze({record:comparison.record,fixturePack:comparison.fixturePack});
  const model=renderComparisonView($('controlled-comparison'),{comparison:comparison.comparison,evaluations:comparison.evaluations,peerLabel:comparison.peerLabel});
  const controls=document.createElement('div');controls.className='examples comparison-downloads';
  const metadata=document.createElement('button');metadata.type='button';metadata.className='chip';metadata.textContent='Download comparison metadata';metadata.addEventListener('click',()=>downloadJson('sutra-comparison-record.json',comparisonArtifacts.record));
  const fixture=document.createElement('button');fixture.type='button';fixture.className='chip';fixture.textContent='Download public fixture pack';fixture.disabled=!comparisonArtifacts.fixturePack;fixture.addEventListener('click',()=>{if(comparisonArtifacts?.fixturePack)downloadJson('sutra-comparison-fixture.json',comparisonArtifacts.fixturePack);});
  controls.append(metadata,fixture);$('controlled-comparison').append(controls);
  const arms=[comparison.comparison.arms.direct,comparison.comparison.arms.a,comparison.comparison.arms.b],sum=key=>arms.reduce((n,a)=>n+(Number.isSafeInteger(a?.result?.counts?.[key])?a.result.counts[key]:0),0);
  $('model-count').textContent=String(sum('logicalModelCalls'));$('tool-count').textContent=String(sum('observedToolCalls'));
  answer('Controlled comparison completed. Review what the specialist added, the observed source read, extra work and any unverified claims below.');
  status(comparison.comparison.comparable?'Controlled comparison completed · '+model.outcome+'.':'Controlled comparison incomplete · evidence is not comparable.');
  return;
 }
 const byok=selected==='byok'?{createAdapter:({signal,localComposition,composedPeer})=>connections.adapterForRun({signal,localComposition,composedPeer,onAttempt:r=>{if(controller.signal.aborted||id!==sequence)return;const name=r.provider+' / '+r.requestedModel;const label=r.phase==='switch'?(r.reason==='QUOTA'?'Initial quota rejection; switching to approved ':'Initial model unavailable; switching to approved ')+name:r.phase==='start'?'Selected route '+name+' (attempt reserved)':r.status==='ok'?'Response completed · requested '+name+' · '+(r.reportedModel?'provider reported '+r.reportedModel:'served model unreported')+(r.usage?' · '+r.usage.totalTokens+' reported tokens':''):'Provider attempt stopped · '+r.code;$('route-observation').textContent='Model attempt reservations: '+r.attempts+' · '+label;timeline({who:r.role,kind:'route',phase:r.phase,state:r.status==='ok'?'ok':r.phase==='end'?'error':'running',label});}})}:undefined;
 reviewConfiguration();
 const localSelection=studio.forRun();
 const peer=approvedInputs===undefined?peerSelector.forRun():null,workspaceTool=approvedInputs===undefined&&$('workspace-tool').checked;
 const mcp=mcpSelector.forRun();if(mcp&&approvedInputs!==undefined)throw Error('MCP_REQUIRES_GENERAL_TASK');
 status(localSelection?'Revalidating selected local network…':'Loading the published network…');const result=await executeSession({origin:location.origin,mode:selected,question,byok,approvedInputs,peer,workspaceTool,offerWorkspaceTool:true,mcp,localSelection,includePeerContributions:$('show-peer-contributions').checked,includeLocalContributions:$('show-local-contributions').checked,signal:controller.signal,onReady:r=>{if(controller.signal.aborted)return;names=r.roles;render();$('run-mode').textContent=(selected==='byok'?'BYOK':'Developer-provided AI')+' · '+(r.model==='sutra/byok-pool'?'approved caller route pool':'selected '+(r.provider?r.provider+' / ':'')+r.model);status('Agents working…');},onEvent:event=>{if(controller.signal.aborted||id!==sequence)return;const view=activity.accept(event);if(view){if(view.phase!=='update')timeline(view);render();}}});if(controller.signal.aborted)return;answer(result.text);const sourceReview=showFactReview(question,result.text);renderEvidenceLedger(createEvidenceLedger({question,answer:result.text,result,sourceReview}));showContributions(result.peerContributions);showLocalContributions(result.localContributions);showMcpObservations(result.mcpObservations);if(result.groundedDecision){const g=result.groundedDecision;$('grounded-result').textContent='Observed exact Core result: A '+g.planA+' · B '+g.planB+' · '+(g.winner==='Tie'?'Equal cost':'Plan '+g.winner+' saves '+g.savings)+'\n'+g.qualification;$('grounded-result').hidden=false;status('Completed · agent review with exact local result; model interpretation is not independently verified.');}else if(result.localComposition)status(result.completedPeerInvocations?.length?'Completed · selected local team and external specialist participated; model output is unverified.':'Completed · selected local team participated; model output is unverified.');else if(result.peerArtifacts?.length)status('Completed · external agent participated; its claims are not independently verified.');else if(result.mcpRead)status('Completed · public MCP read observed; records are unverified.');else status('Completed · model-generated answer; no external sources verified.');if(result.workspaceMetadata){$('grounded-result').textContent='Observed public workspace action: '+result.workspaceMetadata.network+' · '+result.workspaceMetadata.agents.join(', ')+'\nPublication graph SHA-256: '+result.workspaceMetadata.artifactDigests.definition;$('grounded-result').hidden=false;}if(result.peerArtifacts?.length){const namesFromPeer=result.peerArtifacts.map(p=>p.front+' @ '+p.origin);$('grounded-result').textContent+=($('grounded-result').textContent?'\n':'')+'Observed external agents: '+namesFromPeer.join(', ');$('grounded-result').hidden=false;}if(result.mcpRead){$('grounded-result').textContent+=($('grounded-result').textContent?'\n':'')+'Observed MCP source: '+result.mcpRead.endpoint+' · completed reads '+result.mcpRead.reads+' · MCP '+result.mcpRead.protocolVersion+' · third-party records unverified';$('grounded-result').hidden=false;}$('agent-count').textContent=result.agentCalls;$('model-count').textContent=result.modelCalls;activity.finish('ok');const finalActivity=activity.snapshot();showNodes([...new Set([...names,...finalActivity.nodes.map(n=>n[0])])],finalActivity.nodes);
 // Optional evidence display must not erase a valid answer if projection fails.
 try{showExecutionRecord(createExecutionRecord({mode:selected,graph:result.publication,result,activity:finalActivity}));completedTask=Object.freeze({question,brief:submittedBrief,answer:result.text,record:executionRecord,dependencies:createOutcomeDependencies(result)});$('outcome-capture').disabled=false;}catch{clearExecutionRecord();}
 }catch(err){activity.finish(controller.signal.aborted?'cancelled':'error');if(revision===modeRevision)render();if(!controller.signal.aborted){if(selected==='local'){reveal($('status'));showNodes(names,[['local','error']]);status('Local calculation could not complete.');answer(err instanceof Error&&err.message==='Division by zero is undefined.'?err.message:'Check the calculation and use a supported expression.');return;}const code=typeof err?.code==='string'?err.code:typeof err?.message==='string'&&/^[A-Z_]{1,80}$/.test(err.message)?err.message:'RUN_FAILED';status('Unable to complete: '+code);if(selected==='public'&&code==='PUBLIC_ROUTE_UNAVAILABLE'){showPublicAvailability('unqualified');}answer(failureExplanation(err,selected).message+' No simulated answer was generated.');}}
 finally{clearInterval(timer);tick();if(id===sequence){if(controller.signal.aborted){activity.finish('cancelled');if(revision===modeRevision){render();status('Cancelled.');}else status('Ready to explore.');}active=null;connections.refresh();$('submit').disabled=false;$('cancel').disabled=true;}}});

mountDurableReview(document);
