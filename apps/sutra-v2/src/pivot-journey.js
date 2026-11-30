// Guided synthetic example; all arithmetic, observation planning and replay
// use the existing Core. A graph/report pair is not a full Proof Capsule.
import {executeCore,coreContract} from '../../../packages/sutra-knowledge/public-core.js';
import {parseUniqueJson} from '../../../packages/sutra-consent/strict-json.js';
const E=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
const input=(id,value,basis='Synthetic declared support statistics')=>({id,kind:'input',value:String(value),dimension:[0,0,0],basis});
const op=(id,operation,a,b)=>({id,kind:'derive',op:operation,args:[a,b]});
const MAX_IMPORT_BYTES=250000;
export function supportGraph(grouped=false,alternate=false,urbanPercent=50){
 if(!Number.isInteger(urbanPercent)||urbanPercent<0||urbanPercent>100)throw RangeError('COMMON_MIX_RANGE');
 const nodes=grouped?[
  input('bu_ok',alternate?14:19),input('bu_total',20),input('br_ok',alternate?69:64),input('br_total',100),
  input('au_ok',alternate?80:90),input('au_total',100),input('ar_ok',alternate?40:30),input('ar_total',50),
  op('before_ok','add','bu_ok','br_ok'),op('before_total','add','bu_total','br_total'),
  op('after_ok','add','au_ok','ar_ok'),op('after_total','add','au_total','ar_total')
 ]:[input('before_ok',83),input('before_total',120),input('after_ok',120),input('after_total',150)];
 nodes.push(op('before_rate','div','before_ok','before_total'),op('after_rate','div','after_ok','after_total'),op('aggregate_change','sub','after_rate','before_rate'));
 if(grouped){
  nodes.push(input('urban_weight',urbanPercent+'/100','User-selected common urban share'),input('one',1,'Definition of total common share'),op('rural_weight','sub','one','urban_weight'));
  for(const prefix of ['bu','br','au','ar']){
   nodes.push(op(prefix+'_rate','div',prefix+'_ok',prefix+'_total'));
   nodes.push(op(prefix+'_weighted','mul',prefix+'_rate',prefix.endsWith('u')?'urban_weight':'rural_weight'));
  }
  nodes.push(op('before_adjusted','add','bu_weighted','br_weighted'),op('after_adjusted','add','au_weighted','ar_weighted'),op('adjusted_change','sub','after_adjusted','before_adjusted'));
 }
 return JSON.stringify({schemaVersion:1,nodes});
}
export function supportFrontier(urbanPercent=50){
 const world=(id,alternate)=>{const graph=JSON.parse(supportGraph(true,alternate,urbanPercent));graph.nodes.push(input('zero',0),{id:'improvement',kind:'constraint',op:'gt',args:['adjusted_change','zero']});return {id,graphText:JSON.stringify(graph),constraintId:'improvement'};};
 return JSON.stringify({version:1,decisionId:'adjusted_improvement',costUnit:'observation',worlds:[world('reversal',false),world('improvement',true)],observations:[{id:'grouped_breakdown',cost:1,outcomes:{reversal:'reversal',improvement:'improvement'}}]});
}
const call=(operation,input)=>executeCore(JSON.stringify({profile:coreContract.profile,operation,input}));
function quantity(report,id){const raw=report.receipts.find(r=>r.id===id)?.outcome.value;if(!raw)throw Error('Missing computed quantity');return raw;}
function percent(report,id){const [a,b]=quantity(report,id).split('/').map(Number);return (100*a/b).toFixed(2);}
async function evaluate(graphText){
 const r=await call('evaluate_graph',{graphText});
 if(r.status!=='completed')throw Error(r.code);
 return {graphText,reportText:r.result.reportText,report:r.result.report};
}
const wirePair=s=>({graphText:s.graphText,reportText:s.reportText});
export async function verifyGraphReportImport(text){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>MAX_IMPORT_BYTES)return false;
 try{
  const pair=parseUniqueJson(text,{maxChars:MAX_IMPORT_BYTES,maxDepth:4});
  if(!pair||typeof pair!=='object'||Array.isArray(pair)||Object.keys(pair).length!==2||typeof pair.graphText!=='string'||typeof pair.reportText!=='string')return false;
  const r=await call('replay_graph',{graphText:pair.graphText,reportText:pair.reportText});
  return r.status==='completed'&&r.result===true;
 }catch{return false;}
}
function compareReceipts(original,current){
 const prior=new Map(original.receipts.map(r=>[r.id,r]));
 const changed=[],unchanged=[],introduced=[];
 for(const r of current.receipts){
  const old=prior.get(r.id);
  if(!old)introduced.push(r.id);
  else if(old.receiptDigest!==r.receiptDigest)changed.push(r.id);
  else unchanged.push(r.id);
 }
 return {changed,unchanged,introduced};
}
function downloadPair(snapshot,name){
 const url=URL.createObjectURL(new Blob([JSON.stringify(wirePair(snapshot))],{type:'application/json'}));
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
 let snapshot=null,baseline=null,referenceGrouped=null,busy=false;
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
 const importStatus=E('p','Imported files are replayed locally only; no evidence, permissions or workspace state are adopted.');importStatus.id='pivot-journey-import-status';importStatus.setAttribute('role','status');
 function sync(){
  start.disabled=busy;adjust.disabled=busy||!baseline;replay.disabled=busy||!snapshot;mix.disabled=busy;scenario.disabled=busy;
  exportCurrent.disabled=busy||!snapshot;exportOriginal.disabled=busy||!baseline;file.disabled=busy;verify.disabled=busy||!file.files?.length;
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
  const change=compareReceipts(referenceGrouped.report,current.report),fromAggregate=compareReceipts(baseline.report,current.report);
  impactBody.replaceChildren(E('p','Compared with original grouped fixture A at 50/50: '+change.changed.length+' changed receipt identities, '+change.unchanged.length+' unchanged, '+change.introduced.length+' introduced. Compared with aggregate graph: '+fromAggregate.introduced.length+' added receipt identities. Digest changes include dependent receipts; these are not measured incremental cache savings.'));
  const graph=JSON.parse(current.graphText),byId=new Map(graph.nodes.map(n=>[n.id,n]));
  const list=E('ul');for(const id of ['aggregate_change','before_adjusted','after_adjusted','adjusted_change']){
   const node=byId.get(id);if(node)list.append(E('li',id+': '+quantity(current.report,id)+' ← '+node.args.join(' + dependency ')));
  }impactBody.append(list);if(change.changed.length)impactBody.append(E('p','Changed receipt IDs: '+change.changed.join(', ')));impacts.hidden=false;
 }
 async function run(grouped){
  if(busy)return;busy=true;sync();
  try{
   if(!grouped){
    const candidate=await evaluate(supportGraph());
    const planned=await call('plan_observations',{frontierText:supportFrontier()});
    if(planned.status!=='completed'||planned.result.status!=='conditional_observation_plan'||planned.result.plan.observationId!=='grouped_breakdown')throw Error('Observation plan refused');
    baseline=candidate;snapshot=candidate;referenceGrouped=null;mix.value='50';scenario.value='reversal';controls.hidden=false;comparison.hidden=true;impacts.hidden=true;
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
    referenceGrouped=original;snapshot=candidate;
    detail.textContent=(chosen==='reversal'?'Grouped fixture A — before urban 19/20, rural 64/100; after urban 90/100, rural 30/50.':'Grouped fixture B — before urban 14/20, rural 69/100; after urban 80/100, rural 40/50.')+' Common-mix rates: '+percent(candidate.report,'before_adjusted')+'% → '+percent(candidate.report,'after_adjusted')+'%.';
    result.textContent='Aggregate change: '+percent(baseline.report,'aggregate_change')+' percentage points | Standardized change: '+percent(candidate.report,'adjusted_change')+' percentage points.';
    renderComparison(a,b,chosen,weight);renderImpact(candidate);
    status.textContent='Both synthetic scenarios computed. The original aggregate and grouped reference remain preserved. Standardization does not establish causality.';
   }
   wire.value=JSON.stringify(wirePair(snapshot));wire.hidden=false;
  }catch{status.textContent='The proposed calculation was refused. Enter a whole common share from 0 to 100. Any previous valid result is preserved.';}
  finally{busy=false;sync();}
 }
 const start=btn('pivot-journey-start','1. Evaluate aggregate',()=>run(false));
 const adjust=btn('pivot-journey-adjust','2. Evaluate grouped scenarios',()=>run(true));
 const replay=btn('pivot-journey-replay','3. Replay result',async()=>{if(!snapshot||busy)return;busy=true;sync();try{const r=await call('replay_graph',wirePair(snapshot));status.textContent=r.status==='completed'&&r.result===true?'Exact graph/report replay matched. Inputs remain synthetic.':'Replay refused or did not match.';}finally{busy=false;sync();}});
 const exportCurrent=btn('pivot-journey-download','Download selected graph/report',()=>{if(snapshot&&!busy)downloadPair(snapshot,'sutra-support-graph-report.json');},artifactActions);
 const exportOriginal=btn('pivot-journey-original','Download original aggregate',()=>{if(baseline&&!busy)downloadPair(baseline,'sutra-support-aggregate-original.json');},artifactActions);
 const verify=btn('pivot-journey-import-verify','Verify imported graph/report',async()=>{
  const selected=file.files?.[0];if(!selected||busy)return;busy=true;sync();
  try{const valid=selected.size<=MAX_IMPORT_BYTES&&await verifyGraphReportImport(new TextDecoder('utf-8',{fatal:true}).decode(await selected.arrayBuffer()));importStatus.textContent=valid?'Imported graph/report replay matched. No source truth or execution permissions established. Current investigation unchanged.':'Import refused or replay did not match. Current investigation unchanged.';}
  catch{importStatus.textContent='Import refused. Current investigation unchanged.';}
  finally{busy=false;sync();}
 },artifactPanel);
 file.addEventListener('change',()=>{importStatus.textContent='File selected. Explicitly verify to replay it locally.';sync();});
 artifactPanel.prepend(artifactActions,wire,importLabel,file);artifactPanel.append(importStatus);
 section.append(buttons,controls,status,detail,result,comparison,impacts,artifactPanel);parent.append(section);sync();return section;
}
