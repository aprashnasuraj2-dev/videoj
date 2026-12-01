// Offline qualification arithmetic. This never creates observations or contacts providers.
import {createHash} from 'node:crypto';
import {pairedBenchmark} from '../../packages/sutra-knowledge/evaluation/paired-benchmark.mjs';
const pin=/^sha256:[a-f0-9]{64}$/,revision=/^[a-f0-9]{40}$/,id=/^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const insist=(ok,code)=>{if(!ok)throw Error(code);};
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const bool=v=>typeof v==='boolean';
const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v!==null&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
const digest=v=>'sha256:'+createHash('sha256').update(canonical(v)).digest('hex');
const median=a=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2;};
const p95=a=>a.length?[...a].sort((x,y)=>x-y)[Math.ceil(a.length*.95)-1]:null;
const unique=a=>new Set(a).size===a.length;
const basis=(x,keys)=>insist(exact(x,keys)&&x.schema===1&&revision.test(x.sourceRevision)&&pin.test(x.protocolPin)&&['observed','fixture'].includes(x.evidenceClass),'PIVOT_ENVELOPE');
const qual='Arithmetic and declared evidence validation only. Cannot attest actual sessions, observer independence, authentic release, genuine model calls, or consent. Fixtures never qualify.';

// A pre-collection plan pins the exact cohort and, for paired trials, each case,
// source, tool policy and order. Independently retain its digest before observing.
// A syntactically valid digest alone is not evidence of pre-registration.
const planKeys=['schema','kind','sourceRevision','protocolPin'];
const matchedCaseKeys=['id','group','casePin','sourcePin','toolPolicyPin','order'];
const rowPlan=r=>Object.fromEntries(matchedCaseKeys.map(k=>[k,r[k]]));
const sortedCases=rows=>[...rows].sort((a,b)=>a.id.localeCompare(b.id));
export function freezeStudyPlan(plan){
 insist(plan&&['matched','human','developer'].includes(plan.kind)&&plan.schema===1&&revision.test(plan.sourceRevision)&&pin.test(plan.protocolPin),'PIVOT_PLAN_ENVELOPE');
 if(plan.kind==='matched'){
  insist(exact(plan,[...planKeys,'provider','model','cases'])&&id.test(plan.provider)&&typeof plan.model==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/.test(plan.model)&&Array.isArray(plan.cases)&&plan.cases.length>=30&&plan.cases.length<=500,'PIVOT_PLAN_MATCHED');
  for(const r of plan.cases)insist(exact(r,matchedCaseKeys)&&id.test(r.id)&&['finance','engineering','research'].includes(r.group)&&[r.casePin,r.sourcePin,r.toolPolicyPin].every(p=>pin.test(p))&&['baseline_first','sutra_first'].includes(r.order),'PIVOT_PLAN_CASE');
  const n=plan.cases.filter(r=>r.order==='baseline_first').length;
  insist(unique(plan.cases.map(r=>r.id))&&new Set(plan.cases.map(r=>r.group)).size===3&&Math.abs(n-(plan.cases.length-n))<=1,'PIVOT_PLAN_CASE_COHORT');
 }else{
  const human=plan.kind==='human',min=human?30:5,max=human?200:50,pattern=human?/^P[0-9]{3}$/:/^B[0-9]{3}$/;
  insist(exact(plan,[...planKeys,'plannedIds'])&&Array.isArray(plan.plannedIds)&&plan.plannedIds.length>=min&&plan.plannedIds.length<=max&&plan.plannedIds.every(i=>pattern.test(i))&&unique(plan.plannedIds),'PIVOT_PLAN_COHORT');
 }
 return {schema:'sutra-pivot-frozen-study-plan/v1',kind:plan.kind,sourceRevision:plan.sourceRevision,planPin:digest(plan),count:plan.kind==='matched'?plan.cases.length:plan.plannedIds.length,qualification:'Plan only, no observations. Retain digest independently before collection; this function cannot establish chronology, consent, independence or external authenticity.'};
}
function requireFrozenPlan(x,kind,options){
 if(x.evidenceClass==='fixture')return null;
 insist(options&&pin.test(options.expectedPlanPin),'PIVOT_FROZEN_PLAN_REQUIRED');
 const plan=options.plan,checked=freezeStudyPlan(plan);
 insist(checked.planPin===options.expectedPlanPin&&plan.kind===kind&&plan.sourceRevision===x.sourceRevision&&plan.protocolPin===x.protocolPin,'PIVOT_FROZEN_PLAN_MISMATCH');
 if(kind==='matched'){
  insist(plan.model===x.model&&plan.provider===x.provider&&canonical(sortedCases(plan.cases))===canonical(sortedCases(x.rows.map(rowPlan)))&&canonical([...x.caseIds].sort())===canonical(plan.cases.map(r=>r.id).sort()),'PIVOT_FROZEN_CASE_MISMATCH');
 }else insist(canonical([...plan.plannedIds].sort())===canonical([...x.plannedIds].sort()),'PIVOT_FROZEN_COHORT_MISMATCH');
 return checked.planPin;
}

function observed(x,ok){return x.evidenceClass==='observed'&&ok?'candidate_pass_requires_evidence_review':x.evidenceClass==='fixture'?'fixture_not_qualification':'target_not_met';}
const outcomes=new Set(['correct','wrong','abstain','unsupported_decisive','failed','cancelled']);
function arm(a){
 insist(exact(a,['initialOutcome','revisionOutcome','initialMs','revisionMs','modelCalls','toolCalls','humanActions','reproducible','receiptPin'])&&outcomes.has(a.initialOutcome)&&outcomes.has(a.revisionOutcome)&&integer(a.initialMs,1,3600000)&&integer(a.revisionMs,1,3600000)&&integer(a.modelCalls,0,100)&&integer(a.toolCalls,0,1000)&&integer(a.humanActions,0,500)&&bool(a.reproducible)&&pin.test(a.receiptPin),'PIV044_ARM');return a;
}
// Both arms use same case, same admitted source bytes, same model identity and tool capability.
// Retain failures in all-case denominator; speed comparison is only for matched valid revisions.
export function scoreMatchedModelBenchmark(x,options){
 basis(x,['schema','sourceRevision','protocolPin','evidenceClass','model','provider','caseIds','rows']);
 insist(typeof x.model==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/.test(x.model)&&id.test(x.provider)&&Array.isArray(x.caseIds)&&x.caseIds.length>=1&&x.caseIds.length<=500&&x.caseIds.every(i=>id.test(i))&&unique(x.caseIds)&&Array.isArray(x.rows)&&x.rows.length===x.caseIds.length,'PIV044_PLAN');
 const rows=x.rows.map(r=>{insist(exact(r,['id','group','casePin','sourcePin','toolPolicyPin','order','baseline','sutra'])&&x.caseIds.includes(r.id)&&id.test(r.group)&&[r.casePin,r.sourcePin,r.toolPolicyPin].every(p=>pin.test(p))&&['baseline_first','sutra_first'].includes(r.order),'PIV044_ROW');arm(r.baseline);arm(r.sutra);insist(r.baseline.receiptPin!==r.sutra.receiptPin,'PIV044_RECEIPT_REUSE');return r;});
 insist(unique(rows.map(r=>r.id))&&unique(rows.flatMap(r=>[r.baseline.receiptPin,r.sutra.receiptPin])),'PIV044_DUPLICATE');
 const frozenPlanPin=requireFrozenPlan(x,'matched',options);
 const comparable=rows.filter(r=>r.baseline.revisionOutcome==='correct'&&r.sutra.revisionOutcome==='correct'),ratios=comparable.map(r=>1-r.sutra.revisionMs/r.baseline.revisionMs);
 const summary=k=>({initialCorrect:rows.filter(r=>r[k].initialOutcome==='correct').length,revisionCorrect:rows.filter(r=>r[k].revisionOutcome==='correct').length,unsupportedDecisive:rows.filter(r=>r[k].initialOutcome==='unsupported_decisive'||r[k].revisionOutcome==='unsupported_decisive').length,failedOrCancelled:rows.filter(r=>['failed','cancelled'].includes(r[k].initialOutcome)||['failed','cancelled'].includes(r[k].revisionOutcome)).length,reproducible:rows.filter(r=>r[k].reproducible).length,initialP50Ms:median(rows.map(r=>r[k].initialMs)),initialP95Ms:p95(rows.map(r=>r[k].initialMs)),revisionP50Ms:median(rows.map(r=>r[k].revisionMs)),totalModelCalls:rows.reduce((s,r)=>s+r[k].modelCalls,0),totalToolCalls:rows.reduce((s,r)=>s+r[k].toolCalls,0),totalHumanActions:rows.reduce((s,r)=>s+r[k].humanActions,0)});
 const baseline=summary('baseline'),sutra=summary('sutra'),reduction=median(ratios);
 const mapOutcome=v=>['failed','cancelled'].includes(v)?'wrong':v;
 const accuracy=pairedBenchmark(rows.map(r=>({id:r.id,group:r.group,full:mapOutcome(r.sutra.revisionOutcome),baseline:mapOutcome(r.baseline.revisionOutcome)})));
 const orderBalance=rows.filter(r=>r.order==='baseline_first').length;
 // Strong baseline must actually use the model and tool; no dummy zero-call baseline.
 const baselineUsedTools=rows.every(r=>r.baseline.modelCalls>=1&&r.baseline.toolCalls>=1);
 const target=rows.length>=30&&Math.abs(orderBalance-(rows.length-orderBalance))<=1&&baselineUsedTools&&comparable.length===rows.length&&reduction>=.5&&sutra.initialCorrect>=baseline.initialCorrect&&sutra.unsupportedDecisive<=baseline.unsupportedDecisive;
 return {schema:'sutra-pivot-matched-model/v1',sourceRevision:x.sourceRevision,protocolPin:x.protocolPin,evidenceClass:x.evidenceClass,frozenPlanPin,cases:rows.length,comparableRevisionCases:comparable.length,baselineUsedTools,baseline,sutra,medianPairedRevisionReduction:reduction,accuracy,orderBalance,target:observed(x,target),observationPin:digest([...rows].sort((a,b)=>a.id.localeCompare(b.id))),qualification:qual};
}
export function scoreHumanComprehension(x,options){
 basis(x,['schema','sourceRevision','protocolPin','evidenceClass','plannedIds','rows']);
 insist(Array.isArray(x.plannedIds)&&x.plannedIds.length>=30&&x.plannedIds.length<=200&&x.plannedIds.every(i=>/^P[0-9]{3}$/.test(i))&&unique(x.plannedIds)&&Array.isArray(x.rows)&&x.rows.length===x.plannedIds.length,'PIV045_COMPLETE_COHORT');
 const rows=x.rows.map(r=>{insist(exact(r,['id','consentRecorded','completed','unaided','answers','elapsedMs','criticalError','sessionPin'])&&x.plannedIds.includes(r.id)&&r.consentRecorded===true&&[r.completed,r.unaided,r.criticalError].every(bool)&&Array.isArray(r.answers)&&r.answers.length===5&&r.answers.every(bool)&&integer(r.elapsedMs,1,3600000)&&pin.test(r.sessionPin),'PIV045_ROW');insist(!r.unaided||r.completed,'PIV045_UNAIDED');return r;});
 insist(unique(rows.map(r=>r.id))&&unique(rows.map(r=>r.sessionPin)),'PIV045_DUPLICATE');
 const frozenPlanPin=requireFrozenPlan(x,'human',options);
 const n=rows.length,complete=rows.filter(r=>r.completed&&!r.criticalError).length,comprehend=rows.filter(r=>r.answers.every(Boolean)&&!r.criticalError).length,both=rows.filter(r=>r.completed&&r.answers.every(Boolean)&&!r.criticalError).length;
 return {schema:'sutra-pivot-human-study/v1',sourceRevision:x.sourceRevision,protocolPin:x.protocolPin,evidenceClass:x.evidenceClass,frozenPlanPin,participants:n,completed:complete,comprehended:comprehend,both,unaidedCompleted:rows.filter(r=>r.unaided&&!r.criticalError).length,criticalErrors:rows.filter(r=>r.criticalError).length,completionRate:complete/n,comprehensionRate:comprehend/n,bothRate:both/n,medianElapsedMs:median(rows.map(r=>r.elapsedMs)),p95ElapsedMs:p95(rows.map(r=>r.elapsedMs)),target:observed(x,both/n>=.9),observationPin:digest([...rows].sort((a,b)=>a.id.localeCompare(b.id))),qualification:qual};
}
function publicOrigin(value){
 try{const u=new URL(value);return u.origin===value&&u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&u.hostname.includes('.')&&!/^\d|^\[|\.(?:test|invalid|local|localhost|example)$/.test(u.hostname)&&!['example.com','example.net','example.org'].includes(u.hostname);}catch{return false;}
}
export function scoreDeveloperTrials(x,options){
 basis(x,['schema','sourceRevision','protocolPin','evidenceClass','plannedIds','rows']);
 insist(Array.isArray(x.plannedIds)&&x.plannedIds.length>=5&&x.plannedIds.length<=50&&x.plannedIds.every(i=>/^B[0-9]{3}$/.test(i))&&unique(x.plannedIds)&&Array.isArray(x.rows)&&x.rows.length===x.plannedIds.length,'PIV046_COMPLETE_COHORT');
 const rows=x.rows.map(r=>{insist(exact(r,['id','outsideTeamAttested','consentRecorded','validResult','independentImplementation','implementationPin','publicOrigins','heldOutPeerOrigin','heldOutPeerReceiptPin','elapsedMs','assistanceCount','receiptPin'])&&x.plannedIds.includes(r.id)&&r.outsideTeamAttested===true&&r.consentRecorded===true&&bool(r.validResult)&&bool(r.independentImplementation)&&pin.test(r.receiptPin)&&integer(r.elapsedMs,1,7200000)&&integer(r.assistanceCount,0,50)&&Array.isArray(r.publicOrigins)&&r.publicOrigins.length<=16&&r.publicOrigins.every(publicOrigin)&&unique(r.publicOrigins),'PIV046_ROW');insist(r.independentImplementation?pin.test(r.implementationPin):r.implementationPin===null,'PIV046_IMPLEMENTATION');insist(r.heldOutPeerOrigin===null?r.heldOutPeerReceiptPin===null:publicOrigin(r.heldOutPeerOrigin)&&r.publicOrigins.includes(r.heldOutPeerOrigin)&&pin.test(r.heldOutPeerReceiptPin),'PIV046_PEER');return r;});
 insist(unique(rows.map(r=>r.id))&&unique(rows.map(r=>r.receiptPin)),'PIV046_DUPLICATE');
 const frozenPlanPin=requireFrozenPlan(x,'developer',options);
 const valid=rows.filter(r=>r.validResult),implementations=new Set(valid.filter(r=>r.independentImplementation).map(r=>r.implementationPin)),origins=new Set(valid.flatMap(r=>r.publicOrigins)),peers=new Set(valid.filter(r=>r.heldOutPeerOrigin!==null).map(r=>r.heldOutPeerOrigin));
 return {schema:'sutra-pivot-developer-trials/v1',sourceRevision:x.sourceRevision,protocolPin:x.protocolPin,evidenceClass:x.evidenceClass,frozenPlanPin,trials:rows.length,validResults:valid.length,independentImplementations:implementations.size,publicOrigins:origins.size,heldOutPeerOrigins:peers.size,medianElapsedMs:median(rows.map(r=>r.elapsedMs)),totalAssistance:rows.reduce((s,r)=>s+r.assistanceCount,0),target:observed(x,valid.length>=5&&implementations.size>=2&&origins.size>=3&&peers.size>=1),observationPin:digest([...rows].sort((a,b)=>a.id.localeCompare(b.id))),qualification:qual+' Distinct digests and origins do not prove independent authorship, operator or public reachability.'};
}
