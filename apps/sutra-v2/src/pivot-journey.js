// Guided synthetic example; all arithmetic, observation planning and replay
// use the existing Core. A graph/report pair is not a full Proof Capsule.
import {executeCore,coreContract} from '../../../packages/sutra-knowledge/public-core.js';
import {compareProofs,dependencyTrace,exportProof,inspectProofArchive} from './event-horizon/proof-model.js';
const E=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
import {supportGraph,supportFrontier,admitSupportObservation,SUPPORT_SCOPE} from '../../../packages/sutra-knowledge/examples/support-comparison.mjs';
import {inspectCoreProvider} from '../../../packages/sutra-knowledge/core-provider.js';
import {createComputationalCapsule,createComputationalRevisionHost,verifyComputationalCapsule} from '../../../packages/sutra-knowledge/proof-capsule.js';
export {supportGraph,supportFrontier};
const MAX_IMPORT_BYTES=250000;
const call=(operation,input)=>executeCore(JSON.stringify({profile:coreContract.profile,operation,input}));
function quantity(report,id){const raw=report.receipts.find(r=>r.id===id)?.outcome.value;if(!raw)throw Error('Missing computed quantity');return raw;}
function percent(report,id){const [a,b]=quantity(report,id).split('/').map(Number);return (100*a/b).toFixed(2);}
async function evaluate(graphText){
 const r=await call('evaluate_graph',{graphText});
 if(r.status!=='completed')throw Error(r.code);
 const pair={graphText,reportText:r.result.reportText};const replay=await call('replay_graph',pair);
 if(replay.status!=='completed'||replay.result!==true)throw Error('REPLAY_REFUSED');
 return {...pair,report:r.result.report,replayed:true};
}
const wirePair=s=>({graphText:s.graphText,reportText:s.reportText});
export async function verifyGraphReportImport(text){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>MAX_IMPORT_BYTES)return false;
 try{return (await inspectProofArchive(text)).replayed===true;}catch{return false;}
}
function downloadPair(snapshot,name){
 const url=URL.createObjectURL(new Blob([exportProof(snapshot)],{type:'application/json'}));
 const a=E('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function mountPivotJourney(parent){
 const section=E('section');section.id='pivot-journey';section.className='pivot-journey';
 const title=E('h3','Guided investigation · Does service quality really improve?');title.id='pivot-journey-title';section.setAttribute('aria-labelledby',title.id);
 section.append(title,E('p','Synthetic fixture. Compare before and after support resolution rates, then examine a common urban/rural mix. No live provider or causal claim.'));
 const status=E('p','Start with aggregate observations.');status.setAttribute('role','status');status.id='pivot-journey-status';
 const result=E('p');result.id='pivot-journey-result';
 const detail=E('p');detail.id='pivot-journey-observations';
 const buttons=E('div');buttons.className='pivot-dev-links';
 const btn=(id,label,fn,where=buttons)=>{const el=E('button',label);el.id=id;el.type='button';el.addEventListener('click',fn);where.append(el);return el;};
 let snapshot=null,baseline=null,referenceGrouped=null,busy=false,provider=null,externalParent=null,externalPreview=null,externalController=null,externalReceipts=[];
 const external=E('details');external.id='pivot-provider';external.append(E('summary','Connect a compatible observation publisher'));
 const controls=E('fieldset');controls.id='pivot-journey-controls';controls.hidden=true;controls.append(E('legend','Compare declared scenarios'));
 const mixLabel=E('label','Common urban share (%)');mixLabel.htmlFor='pivot-journey-mix';
 const mix=E('input');mix.id='pivot-journey-mix';mix.type='number';mix.min='0';mix.max='100';mix.step='1';mix.value='50';
 const scenarioLabel=E('label','Grouped evidence to examine');scenarioLabel.htmlFor='pivot-journey-scenario';
 const scenario=E('select');scenario.id='pivot-journey-scenario';for(const [value,label] of [['reversal','Fixture A · within-group decline'],['improvement','Fixture B · within-group improvement']]){const opt=E('option',label);opt.value=value;scenario.append(opt);}
 const controlGrid=E('div');controlGrid.className='pivot-journey-control-grid';for(const [label,field] of [[mixLabel,mix],[scenarioLabel,scenario]]){const group=E('div');group.append(label,field);controlGrid.append(group);}controls.append(controlGrid,E('p','The rural share is the complement. Both periods use the same declared weights; neither fixture is acquired evidence. Select an assumption, then explicitly evaluate it.'));
 const comparison=E('div');comparison.id='pivot-journey-comparison';comparison.hidden=true;
 const impacts=E('details');impacts.id='pivot-journey-impact';impacts.hidden=true;
 const impactSummary=E('summary','Receipt dependencies and changes');const impactBody=E('div');impacts.append(impactSummary,impactBody);
 const wire=E('textarea');wire.id='pivot-journey-artifact';wire.readOnly=true;wire.rows=5;wire.hidden=true;wire.setAttribute('aria-label','Portable exact graph and report');
 const artifactPanel=E('div');artifactPanel.className='pivot-artifact-panel';
 const artifactActions=E('div');artifactActions.className='pivot-dev-links';
 const importLabel=E('label','Inspect a local graph/report JSON file (maximum 250 KB)');importLabel.htmlFor='pivot-journey-import';
 const file=E('input');file.id='pivot-journey-import';file.type='file';file.accept='.json,application/json';
 const importStatus=E('p','Existing SUTRA local proof archive or raw graph/report pair. Replay inspects it locally; no evidence, permissions or workspace state are adopted.');importStatus.id='pivot-journey-import-status';importStatus.setAttribute('role','status');
 function sync(){
  start.disabled=busy;adjust.disabled=busy||!baseline;replay.disabled=busy||!snapshot;mix.disabled=busy;scenario.disabled=busy;
  exportCurrent.disabled=busy||!snapshot;exportOriginal.disabled=busy||!baseline;file.disabled=busy;verify.disabled=busy||!file.files?.length;
  syncProvider();
 }
 function renderComparison(a,b,chosen,weight){
  const table=E('table');table.className='pivot-journey-table';table.append(E('caption','Computed comparison · '+weight+'% urban / '+(100-weight)+'% rural'));
  const head=E('thead'),hr=E('tr');for(const label of ['Basis','Before','After','Change (pp)']){const th=E('th',label);th.scope='col';hr.append(th);}head.append(hr);table.append(head);
  const body=E('tbody');for(const [label,s,adjusted] of [['Original aggregate',baseline,false],['Fixture A'+(chosen==='reversal'?' (selected)':''),a,true],['Fixture B'+(chosen==='improvement'?' (selected)':''),b,true]]){
   const row=E('tr'),th=E('th',label);th.scope='row';row.append(th);
   for(const key of adjusted?['before_adjusted','after_adjusted','adjusted_change']:['before_rate','after_rate','aggregate_change'])row.append(E('td',percent(s.report,key)+(key.endsWith('change')?'':'%')));
   body.append(row);
  }table.append(body);comparison.replaceChildren(table);comparison.hidden=false;
 }
 function renderImpact(current){
  const change=compareProofs(referenceGrouped,current),fromAggregate=compareProofs(baseline,current);
  const changed=change.changes.filter(r=>r.relation==='receipt_changed'||r.relation==='outcome_changed').map(r=>r.id);
  const unchanged=change.changes.filter(r=>r.relation==='unchanged').length;
  impactBody.replaceChildren(E('p','Compared with retained reference: '+changed.length+' changed receipt identities, '+unchanged+' unchanged; '+change.closure.affected.length+' affected and '+change.closure.unaffected.length+' unaffected declarations. Compared with aggregate graph: '+fromAggregate.closure.added.length+' added declarations. Existing Proof Workbench structural closure; these are not measured incremental cache savings.'));
  const graph=JSON.parse(current.graphText),byId=new Map(graph.nodes.map(n=>[n.id,n]));
  const list=E('ul');for(const id of ['aggregate_change','before_adjusted','after_adjusted','adjusted_change']){
   const node=byId.get(id);if(node){const trace=dependencyTrace(graph.nodes,id);list.append(E('li',id+': '+quantity(current.report,id)+' ← '+trace.direct.join(', ')+' · '+trace.upstream.length+' upstream declarations'));}
  }impactBody.append(list);if(changed.length)impactBody.append(E('p','Changed receipt IDs: '+changed.join(', ')));impacts.hidden=false;
 }
 async function run(grouped){
  if(busy)return;const trigger=grouped?adjust:start,restoreFocus=document.activeElement===trigger;busy=true;sync();
  try{
   if(!grouped){
    const candidate=await evaluate(supportGraph());
    const planned=await call('plan_observations',{frontierText:supportFrontier()});
    if(planned.status!=='completed'||planned.result.status!=='conditional_observation_plan'||planned.result.plan.observationId!=='grouped_breakdown')throw Error('Observation plan refused');
    resetExternal();baseline=candidate;snapshot=candidate;referenceGrouped=null;mix.value='50';scenario.value='reversal';controls.hidden=false;comparison.hidden=true;impacts.hidden=true;
    detail.textContent='Before: 83/120 resolved. After: 120/150. Two declared alternative group distributions have identical aggregate totals but opposite adjusted outcomes. Exact frontier: request grouped breakdown (cost 1 observation).';
    result.textContent='Aggregate change: '+percent(candidate.report,'aggregate_change')+' percentage points';
    status.textContent='The aggregate improvement may reflect the customer mix. Inspect grouped observations next.';
   }else{
    if(!baseline||mix.value===''||!mix.checkValidity())throw Error('COMMON_MIX_RANGE');
    const weight=Number(mix.value),chosen=scenario.value;
    if(!['reversal','improvement'].includes(chosen))throw Error('SCENARIO');
    const a=await evaluate(supportGraph(true,false,weight)),b=await evaluate(supportGraph(true,true,weight));
    const original=referenceGrouped??(weight===50?a:await evaluate(supportGraph(true,false,50)));
    for(const item of [a,b])for(const id of ['before_ok','before_total','after_ok','after_total','aggregate_change'])if(quantity(item.report,id)!==quantity(baseline.report,id))throw Error('AGGREGATE_MISMATCH');
    const candidate=chosen==='improvement'?b:a;
    resetExternal();referenceGrouped=original;snapshot=candidate;
    detail.textContent=(chosen==='reversal'?'Grouped fixture A — before urban 19/20, rural 64/100; after urban 90/100, rural 30/50.':'Grouped fixture B — before urban 14/20, rural 69/100; after urban 80/100, rural 40/50.')+' Common-mix rates: '+percent(candidate.report,'before_adjusted')+'% → '+percent(candidate.report,'after_adjusted')+'%.';
    result.textContent='Aggregate change: '+percent(baseline.report,'aggregate_change')+' percentage points | Standardized change: '+percent(candidate.report,'adjusted_change')+' percentage points.';
    renderComparison(a,b,chosen,weight);renderImpact(candidate);
    status.textContent='Both synthetic scenarios computed. The original aggregate and grouped reference remain preserved. Standardization does not establish causality.';
   }
   wire.value=JSON.stringify(wirePair(snapshot));wire.hidden=false;
  }catch{status.textContent='The proposed calculation was refused. Enter a whole common share from 0 to 100. Any previous valid result is preserved.';}
  finally{busy=false;sync();if(restoreFocus&&document.activeElement===document.body)trigger.focus({preventScroll:true});}
 }
 const providerUrl=E('input');providerUrl.id='pivot-provider-url';providerUrl.type='url';providerUrl.maxLength=240;
 const providerLabel=E('label','Exact public provider manifest URL');providerLabel.htmlFor=providerUrl.id;
 const providerStatus=E('p','No provider contacted.');providerStatus.id='pivot-provider-status';providerStatus.setAttribute('role','status');
 const providerInfo=E('p');providerInfo.id='pivot-provider-info';
 const providerApproval=E('input');providerApproval.id='pivot-provider-approve';providerApproval.type='checkbox';
 const approvalLabel=E('label','I approve retaining the exact previewed correction');approvalLabel.htmlFor=providerApproval.id;
 const providerButtons=E('div');providerButtons.className='pivot-dev-links';
 const host=createComputationalRevisionHost({currentPin:()=>externalParent?.expectedDigest??null,decide:()=>providerApproval.checked?'allow':'deny'});
 function resetExternal(){host.revoke();externalParent=null;externalPreview=null;externalReceipts=[];providerApproval.checked=false;}
 function clearProvider(){externalController?.abort();provider?.revoke();provider=null;externalPreview=null;host.revoke();providerApproval.checked=false;providerInfo.textContent='';}
 function syncProvider(){
  providerUrl.disabled=busy;inspectProvider.disabled=busy||!providerUrl.value.trim();fetchObservation.disabled=busy||!provider||!baseline;approveCorrection.disabled=busy||!externalPreview||!providerApproval.checked;providerApproval.disabled=busy||!externalPreview;cancelProvider.disabled=!externalController;downloadCapsule.disabled=downloadCapsulePin.disabled=busy||!externalParent;downloadReceipts.disabled=busy||!externalReceipts.length;
 }
 async function externalWork(fn){
  if(busy)return;busy=true;externalController=new AbortController();const controller=externalController;sync();
  try{await fn(controller.signal);}catch(e){providerStatus.textContent=controller.signal.aborted?'Provider operation cancelled; current result unchanged.':'Provider operation refused: '+(/^[A-Z_]{1,80}$/.test(e?.message??'')?e.message:'invalid, denied, unavailable or mismatched artifact')+'. Current result unchanged.';}
  finally{if(externalController===controller)externalController=null;busy=false;sync();}
 }
 const inspectProvider=btn('pivot-provider-inspect','Inspect provider manifest and contract',()=>externalWork(async signal=>{
  provider?.revoke();provider=null;externalPreview=null;host.revoke();providerApproval.checked=false;providerInfo.textContent='';
  provider=await inspectCoreProvider({manifestUrl:providerUrl.value.trim(),signal,decide:c=>window.confirm(c.purpose+'\n'+c.resource+(c.preview?.expected_digest?'\nExpected digest: '+c.preview.expected_digest:'')+'\nAllow this one credentialless GET?')?'allow':'deny'});
  providerInfo.textContent=provider.description.origin+' · manifest '+provider.description.manifestDigest+' · contract '+provider.description.contractDigest+' · permission NONE · caller-local.';
  providerStatus.textContent='Compatible provider inspected. No observation adopted.';
 }),providerButtons);
 const fetchObservation=btn('pivot-provider-fetch','Fetch grouped observation and preview',()=>externalWork(async signal=>{
  if(!baseline||!provider||mix.value===''||!mix.checkValidity())throw Error('SUPPORT_SCOPE');
  externalPreview=null;host.revoke();providerApproval.checked=false;
  const receipt=await provider.readObservation('grouped_breakdown',SUPPORT_SCOPE,{signal}),nodes=admitSupportObservation(receipt);
  if(signal.aborted)throw Error('CANCELLED');
  const graphText=supportGraph(true,false,Number(mix.value),nodes),candidate=await evaluate(graphText);
  for(const id of ['before_ok','before_total','after_ok','after_total','aggregate_change'])if(quantity(candidate.report,id)!==quantity(baseline.report,id))throw Error('AGGREGATE_MISMATCH');
  if(!externalParent)externalParent=await createComputationalCapsule(JSON.stringify({kind:'exact_graph',graphText:snapshot.graphText}));
  const p=await host.preview(externalParent.capsuleText,externalParent.expectedDigest,JSON.stringify({kind:'correct',graphText}));
  if(signal.aborted)throw Error('CANCELLED');
  externalPreview={p,candidate,receipt};
  providerInfo.textContent=receipt.origin+' · '+receipt.resourceDigest+' · '+nodes.map(n=>n.id+'='+n.value).join(', ')+' · '+p.impact.affected.length+' affected, '+p.impact.unaffected.length+' unaffected. Preview standardized change '+percent(candidate.report,'adjusted_change')+' pp. Source truth unverified.';
  providerStatus.textContent='Exact observation replay and correction preview ready. Current result unchanged until approval.';
 }),providerButtons);
 const approveCorrection=btn('pivot-provider-adopt','Approve and retain observation correction',()=>externalWork(async signal=>{
  const x=externalPreview;if(!x||!providerApproval.checked)throw Error('APPROVAL');
  const token=await host.approve(x.p);if(!token||signal.aborted)throw Error('APPROVAL');
  const child=host.apply(token),verified=await verifyComputationalCapsule(child.capsuleText,child.expectedDigest);if(verified.status!=='VERIFIED'||signal.aborted)throw Error('CAPSULE');
  externalReceipts.push({parentDigest:externalParent.expectedDigest,childDigest:child.expectedDigest,observation:x.receipt,qualification:'Local explicit correction; source identity and truth not established.'});externalParent=child;externalPreview=null;providerApproval.checked=false;const previous=snapshot;snapshot=x.candidate;
  result.textContent='Aggregate change: '+percent(baseline.report,'aggregate_change')+' percentage points | Standardized change: '+percent(snapshot.report,'adjusted_change')+' percentage points.';
  detail.textContent='Approved external synthetic grouped observation · '+x.receipt.origin+' · '+x.receipt.resourceDigest+'. Conditional standardization only; no actual ISP or causal claim.';
  comparison.hidden=true;referenceGrouped=previous;renderImpact(snapshot);
  wire.value=JSON.stringify(wirePair(snapshot));wire.hidden=false;
  providerStatus.textContent='Approved child capsule retained. Original aggregate preserved; replay is deterministic.';
 }),providerButtons);
 const cancelProvider=btn('pivot-provider-cancel','Cancel provider operation',()=>{externalController?.abort();provider?.revoke();provider=null;externalPreview=null;host.revoke();providerApproval.checked=false;},providerButtons);
 const downloadCapsule=btn('pivot-provider-capsule','Download retained capsule',()=>{if(!externalParent||busy||!window.confirm('This capsule includes declared graph data. Review before sharing. Download exact bytes?'))return;const url=URL.createObjectURL(new Blob([externalParent.capsuleText],{type:'application/json'})),a=E('a');a.href=url;a.download='sutra-support-capsule.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);},providerButtons);
 const downloadCapsulePin=btn('pivot-provider-pin','Download capsule digest',()=>{if(!externalParent||busy)return;const url=URL.createObjectURL(new Blob([externalParent.expectedDigest+'\n'],{type:'text/plain'})),a=E('a');a.href=url;a.download='sutra-support-capsule.sha256';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);},providerButtons);
 const downloadReceipts=btn('pivot-provider-receipts','Download observation receipts',()=>{if(busy||!externalReceipts.length||!window.confirm('Download the retained synthetic source receipts and revision pins?'))return;const url=URL.createObjectURL(new Blob([JSON.stringify(externalReceipts)],{type:'application/json'})),a=E('a');a.href=url;a.download='sutra-support-observation-receipts.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);},providerButtons);
 providerUrl.addEventListener('input',()=>{clearProvider();providerStatus.textContent='Manifest changed. Inspect again.';sync();});
 providerApproval.addEventListener('change',sync);mix.addEventListener('input',()=>{externalPreview=null;host.revoke();providerApproval.checked=false;sync();});
 external.append(E('p','Fixed synthetic grouped counts only. No customer-level data, arbitrary filtering or privacy guarantee. Each GET needs fresh consent; a separate explicit approval retains the correction. Unknown providers are not pretrusted.'),providerLabel,providerUrl,providerButtons,providerInfo,approvalLabel,providerApproval,providerStatus);
 const start=btn('pivot-journey-start','1. Evaluate aggregate',()=>run(false));
 const adjust=btn('pivot-journey-adjust','2. Evaluate grouped scenarios',()=>run(true));
 const replay=btn('pivot-journey-replay','3. Replay result',async()=>{if(!snapshot||busy)return;const restoreFocus=document.activeElement===replay;busy=true;sync();try{const r=await call('replay_graph',wirePair(snapshot));status.textContent=r.status==='completed'&&r.result===true?'Exact graph/report replay matched. Inputs remain synthetic.':'Replay refused or did not match.';}finally{busy=false;sync();if(restoreFocus&&document.activeElement===document.body)replay.focus({preventScroll:true});}});
 const exportCurrent=btn('pivot-journey-download','Download selected replayable proof',()=>{if(snapshot&&!busy)downloadPair(snapshot,'sutra-support-graph-report.json');},artifactActions);
 const exportOriginal=btn('pivot-journey-original','Download original aggregate',()=>{if(baseline&&!busy)downloadPair(baseline,'sutra-support-aggregate-original.json');},artifactActions);
 const verify=btn('pivot-journey-import-verify','Verify imported graph/report',async()=>{
  const selected=file.files?.[0];if(!selected||busy)return;busy=true;sync();
  try{const valid=selected.size<=MAX_IMPORT_BYTES&&await verifyGraphReportImport(new TextDecoder('utf-8',{fatal:true}).decode(await selected.arrayBuffer()));importStatus.textContent=valid?'Imported graph/report replay matched. No source truth or execution permissions established. Current investigation unchanged.':'Import refused or replay did not match. Current investigation unchanged.';}
  catch{importStatus.textContent='Import refused. Current investigation unchanged.';}
  finally{busy=false;sync();}
 },artifactPanel);
 file.addEventListener('change',()=>{importStatus.textContent='File selected. Explicitly verify to replay it locally.';sync();});
 artifactPanel.prepend(artifactActions,wire,importLabel,file);artifactPanel.append(importStatus);
 section.append(buttons,controls,status,detail,result,comparison,impacts,external,artifactPanel);parent.append(section);sync();return section;
}
