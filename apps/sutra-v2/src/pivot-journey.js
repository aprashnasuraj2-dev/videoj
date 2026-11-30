// Guided synthetic example; all calculations and replay use the existing Core.
import {executeCore,coreContract} from '../../../packages/sutra-knowledge/public-core.js';
const E=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
const input=(id,value)=>({id,kind:'input',value:String(value),dimension:[0,0,0],basis:'Synthetic declared support statistics'});
const op=(id,operation,a,b)=>({id,kind:'derive',op:operation,args:[a,b]});
export function supportGraph(grouped=false,alternate=false){
 const nodes=[input('before_ok',83),input('before_total',120),input('after_ok',120),input('after_total',150),op('before_rate','div','before_ok','before_total'),op('after_rate','div','after_ok','after_total'),op('aggregate_change','sub','after_rate','before_rate')];
 if(grouped){nodes.push(input('bu_ok',alternate?14:19),input('bu_total',20),input('br_ok',alternate?69:64),input('br_total',100),input('au_ok',alternate?80:90),input('au_total',100),input('ar_ok',alternate?40:30),input('ar_total',50),input('two',2));
 for(const prefix of ['bu','br','au','ar'])nodes.push(op(prefix+'_rate','div',prefix+'_ok',prefix+'_total'));
 nodes.push(op('before_sum','add','bu_rate','br_rate'),op('after_sum','add','au_rate','ar_rate'),op('before_adjusted','div','before_sum','two'),op('after_adjusted','div','after_sum','two'),op('adjusted_change','sub','after_adjusted','before_adjusted'));
 }
 return JSON.stringify({schemaVersion:1,nodes});
}
export function supportFrontier(){
 const world=(id,alternate)=>{const graph=JSON.parse(supportGraph(true,alternate));graph.nodes.push(input('zero',0),{id:'improvement',kind:'constraint',op:'gt',args:['adjusted_change','zero']});return {id,graphText:JSON.stringify(graph),constraintId:'improvement'};};
 return JSON.stringify({version:1,decisionId:'adjusted_improvement',costUnit:'observation',worlds:[world('reversal',false),world('improvement',true)],observations:[{id:'grouped_breakdown',cost:1,outcomes:{reversal:'reversal',improvement:'improvement'}}]});
}
const call=(operation,input)=>executeCore(JSON.stringify({profile:coreContract.profile,operation,input}));
function percent(report,id){const raw=report.receipts.find(r=>r.id===id)?.outcome.value;if(!raw)throw Error('Missing computed quantity');const [a,b]=raw.split('/').map(Number);return (100*a/b).toFixed(2);}
export function mountPivotJourney(parent){
 const section=E('section');section.id='pivot-journey';section.className='pivot-journey';section.append(E('h3','Guided investigation · Does service quality really improve?'),E('p','Synthetic fixture. Compare before and after support resolution rates, then examine a common urban/rural mix. No live provider or causal claim.'));
 const status=E('p','Start with aggregate observations.');status.setAttribute('role','status');status.id='pivot-journey-status';
 const result=E('p');result.id='pivot-journey-result';
 const detail=E('p');detail.id='pivot-journey-observations';
 const buttons=E('div');buttons.className='pivot-dev-links';
 const btn=(id,label,fn)=>{const el=E('button',label);el.id=id;el.type='button';el.addEventListener('click',fn);buttons.append(el);return el;};
 let snapshot=null,baseline=null;
 const wire=E('textarea');wire.id='pivot-journey-artifact';wire.readOnly=true;wire.rows=5;wire.hidden=true;wire.setAttribute('aria-label','Portable exact graph and report');
 async function run(grouped){
  start.disabled=true;adjust.disabled=true;replay.disabled=true;
  try{const graphText=supportGraph(grouped),r=await call('evaluate_graph',{graphText});if(r.status!=='completed')throw Error(r.code);
   const report=r.result.report;
   if(!grouped){
    baseline=percent(report,'aggregate_change');
    const planned=await call('plan_observations',{frontierText:supportFrontier()});
    if(planned.status!=='completed'||planned.result.status!=='conditional_observation_plan'||planned.result.plan.observationId!=='grouped_breakdown')throw Error('Observation plan refused');
    detail.textContent='Before: 83/120 resolved. After: 120/150. Two declared alternative group distributions have identical aggregate totals but opposite adjusted outcomes. Exact frontier: request grouped breakdown (cost 1 observation).';
   }else detail.textContent='Grouped fixture — before urban 19/20, rural 64/100; after urban 90/100, rural 30/50. Equal-weight standardized rates: '+percent(report,'before_adjusted')+'% → '+percent(report,'after_adjusted')+'%.';

   result.textContent='Aggregate change: '+baseline+' percentage points'+(grouped?' | Standardized change: '+percent(report,'adjusted_change')+' percentage points.':'');
   snapshot={graphText,reportText:r.result.reportText};wire.value=JSON.stringify(snapshot);wire.hidden=false;
   status.textContent=grouped?'The ranking reverses under the declared 50/50 mix. This does not establish causality.':'The aggregate improvement may reflect the customer mix. Inspect grouped observations next.';
   adjust.disabled=grouped;replay.disabled=false;
  }catch{status.textContent='The exact computation was refused. No result admitted.';snapshot=null;wire.value='';wire.hidden=true;result.textContent='';detail.textContent='';}
  finally{start.disabled=false;}
 }
 const start=btn('pivot-journey-start','1. Evaluate aggregate',()=>run(false));
 const adjust=btn('pivot-journey-adjust','2. Use grouped fixture',()=>run(true));adjust.disabled=true;
 const replay=btn('pivot-journey-replay','3. Replay result',async()=>{if(!snapshot)return;replay.disabled=true;try{const r=await call('replay_graph',snapshot);status.textContent=r.status==='completed'&&r.result===true?'Exact graph/report replay matched. Inputs remain synthetic.':'Replay refused or did not match.';}finally{replay.disabled=false;} });replay.disabled=true;
 section.append(buttons,status,detail,result,wire);parent.append(section);return section;
}
