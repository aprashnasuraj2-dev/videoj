const finite=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const ratio=(numerator,denominator)=>finite(numerator)&&finite(denominator)&&denominator>0?Math.round((numerator/denominator)*1000)/1000:null;
const arm=(label,row,evaluation={})=>{
 const completed=row?.status==='completed',r=row?.result??{};
 return Object.freeze({label,status:row?.status??'missing',answer:completed&&typeof r.answer==='string'?r.answer:'',provider:completed?r.provider??'Unavailable':'Unavailable',model:completed?r.model??'Unavailable':'Unavailable',elapsed:finite(row?.elapsedMs)?Math.round(row.elapsedMs):null,modelCalls:completed&&Number.isSafeInteger(r.counts?.logicalModelCalls)?r.counts.logicalModelCalls:null,toolCalls:completed&&Number.isSafeInteger(r.counts?.observedToolCalls)?r.counts.observedToolCalls:null,tokens:completed&&Number.isSafeInteger(r.counts?.reportedTokens)?r.counts.reportedTokens:null,matched:Number.isSafeInteger(evaluation?.matched?.length)?evaluation.matched.length:null,partial:Number.isSafeInteger(evaluation?.partial?.length)?evaluation.partial.length:null,referenceCount:Number.isSafeInteger(evaluation?.referenceCount)?evaluation.referenceCount:null,reads:Array.isArray(r.peerReadReceipts)?r.peerReadReceipts.length:0,source:r.peerReadReceipts?.[0]?.origin??r.peer?.origin??null,events:Array.isArray(r.events)?r.events:[]});
};
export function comparisonOutcome(comparison,evaluations={}){
 if(!comparison?.comparable)return 'Insufficient evidence';
 const a=evaluations.a,b=evaluations.b,d=evaluations.direct;
 if(b?.dateState==='conflict'&&a?.dateState!=='conflict')return 'Date changed';
 if(Number.isSafeInteger(a?.matched?.length)&&Number.isSafeInteger(b?.matched?.length)){
  const delta=b.matched.length-a.matched.length;
  if(delta>0)return delta+' additional record'+(delta===1?'':'s')+' matched with collaboration';
  if(delta<0)return Math.abs(delta)+' fewer record'+(delta===-1?'':'s')+' matched with collaboration';
 }
 if(Number.isSafeInteger(d?.matched?.length)&&Number.isSafeInteger(a?.matched?.length)&&a.matched.length>d.matched.length)return (a.matched.length-d.matched.length)+' additional record'+(a.matched.length-d.matched.length===1?'':'s')+' matched by SUTRA alone';
 return 'No measurable gain';
}
export function comparisonViewModel({comparison,evaluations={},peerLabel='specialist'}={}){
 if(!comparison?.arms)throw Error('COMPARISON_VIEW_INPUT');if(typeof peerLabel!=='string'||!peerLabel.trim()||peerLabel.length>80)peerLabel='specialist';
 const direct=arm('Direct model',comparison.arms.direct,evaluations.direct),baseline=arm('SUTRA alone',comparison.arms.a,evaluations.a),peerArm=arm('With '+peerLabel,comparison.arms.b,evaluations.b);
 const overhead=Object.freeze({
  sutraTokensVsDirect:ratio(baseline.tokens,direct.tokens),
  sutraLatencyVsDirect:ratio(baseline.elapsed,direct.elapsed),
  specialistTokensVsDirect:ratio(peerArm.tokens,direct.tokens),
  specialistLatencyVsDirect:ratio(peerArm.elapsed,direct.elapsed)
 });
 return Object.freeze({outcome:comparisonOutcome(comparison,evaluations),comparable:!!comparison.comparable,direct,baseline,peer:peerArm,overhead});
}
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
const metric=(name,value)=>{const p=el('p','comparison-metric');p.append(el('b','',name+': '),document.createTextNode(value));return p;};
function panel(model){
 const article=el('article','comparison-arm'),h=el('h3','',model.label),facts=el('div','comparison-facts');
 facts.append(metric('Matched facts',model.matched===null?'Unknown':String(model.matched)),metric('Partial facts',model.partial===null?'Unknown':String(model.partial)),metric('Reference records',model.referenceCount===null?'Unknown':String(model.referenceCount)));
 const answer=el('pre','comparison-answer',model.answer||('Run '+model.status+'. No completed answer claimed.'));const meta=el('div','comparison-meta');
 meta.append(metric('Source read',model.reads?model.reads+' observed':model.label==='With specialist'?'No source read observed':'None expected'),metric('Source',model.source??'Unavailable'),metric('Provider',model.provider),metric('Model',model.model),metric('Elapsed',model.elapsed===null?'Unavailable':model.elapsed+' ms'),metric('Reported tokens',model.tokens===null?'Unavailable':String(model.tokens)),metric('Logical model calls',model.modelCalls===null?'Unavailable':String(model.modelCalls)),metric('Observed tool calls',model.toolCalls===null?'Unavailable':String(model.toolCalls)));
 const details=el('details','comparison-events'),summary=el('summary','Technical events');details.append(summary,el('pre','',model.events.length?JSON.stringify(model.events,null,2):'No event log available.'));
 article.append(h,facts,answer,meta,details);return article;
}
export function renderComparisonView(target,input){
 if(!(target instanceof HTMLElement))throw Error('COMPARISON_VIEW_TARGET');const model=comparisonViewModel(input);target.replaceChildren();
 const head=el('div','comparison-head'),label=el('p','section-label','CONTROLLED THREE-WAY COMPARISON'),title=el('h2','',model.outcome),note=el('p','muted',model.comparable?'Same task, physical provider/model and equal independent ceilings completed in all three arms.':'The experiment is incomplete or the effective route/model changed; do not compare quality.');
 const overhead=el('div','comparison-overhead');
 const fmt=value=>value===null?'Unavailable':value.toFixed(3).replace(/0+$/,'').replace(/\.$/,'')+'×';
 overhead.append(metric('SUTRA tokens / direct tokens',fmt(model.overhead.sutraTokensVsDirect)),metric('SUTRA latency / direct latency',fmt(model.overhead.sutraLatencyVsDirect)),metric('SUTRA + specialist tokens / direct tokens',fmt(model.overhead.specialistTokensVsDirect)),metric('SUTRA + specialist latency / direct latency',fmt(model.overhead.specialistLatencyVsDirect)));
 head.append(label,title,note,overhead);const grid=el('div','comparison-grid');grid.append(panel(model.direct),panel(model.baseline),panel(model.peer));target.append(head,grid);target.hidden=false;return model;
}
