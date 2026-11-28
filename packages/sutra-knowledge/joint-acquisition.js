// A separate bounded decision profile. Joint outcome scenarios are declarations,
// not inferred correlations. No probability is invented, even on repeated labels.
import {casePin} from './pinned-investigation.js';
import {parseUniqueJson} from '../sutra-consent/strict-json.js';
import {planRobustAcquisition} from './robust-acquisition.js';
export const VERSION='sutra-joint-acquisition/v1';
const fail=c=>{throw TypeError('JOINT_ACQUISITION_'+c);};
const keys=(x,ks)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const id=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(x);
const integer=(x,max)=>Number.isSafeInteger(x)&&x>=0&&x<=max&&!Object.is(x,-0);
const parse=(s)=>parseUniqueJson(s,{maxChars:262144,maxDepth:12});
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const sort=(a,b)=>a<b?-1:a>b?1:0;
const bounded=s=>typeof s==='string'&&s.length<=262144&&new TextEncoder().encode(s).length<=262144;
const fraction=(n,d)=>{let a=BigInt(n),b=BigInt(d),x=a<0n?-a:a,y=b;while(y)[x,y]=[y,x%y];return (a/x).toString()+'/'+(b/x).toString();};
function admit(base,p,j){
 if(!keys(j,['version','policyPin','sourceCostLower','readCostLower','scenarios','weightBasis'])||j.version!==1)fail('SHAPE');
 const actions=p.actions.slice().sort((a,b)=>sort(a.id,b.id)),sources=p.sourceCosts.slice().sort((a,b)=>sort(a.id,b.id));
 const lower=(rows,expected,upper)=>{if(!Array.isArray(rows)||rows.length!==expected.length)fail('COSTS');const m=new Map();for(const r of rows){if(!keys(r,['id','lower'])||m.has(r.id)||!expected.some(x=>x.id===r.id&&integer(r.lower,x[upper])))fail('COSTS');m.set(r.id,r.lower);}return m;};
 const sl=lower(j.sourceCostLower,sources,'costUpper'),rl=lower(j.readCostLower,actions,'readCostUpper');
 const weighted=j.weightBasis!==null;
 if(weighted&&(!keys(j.weightBasis,['kind','description'])||j.weightBasis.kind!=='CALLER_DECLARED_JOINT_WEIGHTS'||typeof j.weightBasis.description!=='string'||!j.weightBasis.description.trim()||j.weightBasis.description.length>512))fail('WEIGHT_BASIS');
 if(!Array.isArray(j.scenarios)||!j.scenarios.length||j.scenarios.length>128)fail('SCENARIOS');
 const cells=new Map(base.cells.map(c=>[c.id,c])),rows=[],ids=new Set(),signatures=new Set(),covered=new Set(),marginals=new Map();
 for(const r of j.scenarios){
  if(!keys(r,['id','cellId','outcomes','weight'])||!id(r.id)||ids.has(r.id)||!cells.has(r.cellId)||!Array.isArray(r.outcomes)||r.outcomes.length!==actions.length||(weighted?(!integer(r.weight,1000000)||r.weight===0):r.weight!==null))fail('SCENARIO');
  const labels=new Map();for(const o of r.outcomes){
   if(!keys(o,['actionId','label'])||labels.has(o.actionId)||!base.availableActions.some(a=>a.id===o.actionId&&a.outcomeCells.some(x=>x.label===o.label&&x.cells.includes(r.cellId))))fail('OUTCOME');
   labels.set(o.actionId,o.label);marginals.set(JSON.stringify([r.cellId,o.actionId,o.label]),true);
  }
  const signature=JSON.stringify([r.cellId,actions.map(a=>labels.get(a.id))]);if(signatures.has(signature))fail('DUPLICATE_SCENARIO');
  signatures.add(signature);ids.add(r.id);covered.add(r.cellId);
  rows.push({id:r.id,cell:cells.get(r.cellId),labels,weight:r.weight??1});
 }
 if(covered.size!==cells.size)fail('MISSING_CELL');
 // Joint restrictions may remove combinations, but must not silently delete
 // an individually declared possible observation for any cell.
 for(const a of base.availableActions)for(const o of a.outcomeCells)for(const c of o.cells)if(!marginals.has(JSON.stringify([c,a.id,o.label])))fail('MISSING_MARGINAL');
 rows.sort((a,b)=>sort(a.id,b.id));
 return {rows,actions,sources,sl,rl,weighted};
}
function solve(p,m,criterion,bound,resume=null){
 const {rows,actions,sources,sl,rl}=m,weight=indices=>indices.reduce((s,i)=>s+rows[i].weight,0),memo=new Map();
 const sourceIndex=new Map(sources.map((s,i)=>[s.id,i]));
 const initial=resume?.acquired??p.initiallyAcquired.reduce((a,s)=>a|(1<<sourceIndex.get(s)),0);
 const loss=(i,d)=>d.loss[rows[i].cell.state]-(criterion==='regret'?Math.min(...p.decisions.map(x=>x.loss[rows[i].cell.state])):0);
 const indices=resume?.indices??rows.map((_,i)=>i),expected=criterion==='expected',mass=weight(indices);
 const aggregate=(indices,d)=>expected?indices.reduce((s,i)=>s+rows[i].weight*loss(i,d),0):Math.max(...indices.map(i=>loss(i,d)));
 const render=(indices)=>indices.map(i=>rows[i].id);
 function visit(indices,used,acquired,left){
  const key=indices.join(',')+'|'+used+'|'+acquired+'|'+left;if(memo.has(key))return memo.get(key);
  if(memo.size>=12000)fail('STATE_LIMIT');
  const choices=p.decisions.map(d=>({id:d.id,value:aggregate(indices,d)})).sort((a,b)=>a.value-b.value||Number(b.id==='abstain')-Number(a.id==='abstain')||sort(a.id,b.id));
  let best={kind:'stop',decision:choices[0].id,scenarioIds:render(indices),objective:choices[0].value,exposure:0};
  for(let i=0;i<actions.length;i++){
   const a=actions[i],bit=1<<i;if(used&bit||a.exposure>left)continue;
   const groups=new Map();for(const k of indices){const label=rows[k].labels.get(a.id);if(!groups.has(label))groups.set(label,[]);groups.get(label).push(k);}
   // An uninformative *marginal cell* observation may still reveal a shared
   // latent noise variable. Skip only a single scenario-preserving outcome.
   if(groups.size===1)continue;
   const si=sourceIndex.get(a.sourceId),sb=1<<si,sourceCost=acquired&sb?0:bound==='upper'?sources[si].costUpper:sl.get(a.sourceId),readCost=bound==='upper'?a.readCostUpper:rl.get(a.id);
   const branches=[...groups].sort(([a],[b])=>sort(a,b)).map(([outcome,subset])=>({outcome,next:visit(subset,used|bit,acquired|sb,left-a.exposure)}));
   const cost=sourceCost+readCost;
   const value=expected?cost*weight(indices)+branches.reduce((n,b)=>n+b.next.objective,0):cost+Math.max(...branches.map(b=>b.next.objective));
   if(!Number.isSafeInteger(value))fail('OBJECTIVE_LIMIT');
   if(value<best.objective)best={kind:'observe',actionId:a.id,sourceId:a.sourceId,scenarioIds:render(indices),sourceCost,readCost,objective:value,exposure:a.exposure+Math.max(...branches.map(b=>b.next.exposure)),branches};
  }
  memo.set(key,best);return best;
 }
 const plan=visit(indices,resume?.used??0,initial,resume?.left??p.exposureBudget),stack=[plan];let expanded=0;
 while(stack.length){const node=stack.pop();if(++expanded>4096)fail('PLAN_LIMIT');if(node.kind==='observe')stack.push(...node.branches.map(b=>b.next));}
 const noObservation=Math.min(...p.decisions.map(d=>aggregate(indices,d)));
 const oracle=expected?indices.reduce((n,i)=>n+rows[i].weight*Math.min(...p.decisions.map(d=>loss(i,d))),0):Math.max(...indices.map(i=>Math.min(...p.decisions.map(d=>loss(i,d)))));
 return {criterion,costBound:bound,objectiveDenominator:expected?mass:1,noObservation,perfectInformationLowerBound:oracle,netInformationValue:fraction(noObservation-plan.objective,expected?mass:1),plan,statesEvaluated:memo.size,expandedNodes:expanded};
}
export async function planJointAcquisition({versionText,versionPin,gridText,gridPin,policyText,policyPin,jointText,jointPin}={}){
 if(!bounded(jointText)||typeof jointPin!=='string'||await casePin(jointText)!==jointPin)fail('PIN');
 const j=parse(jointText);if(j?.policyPin!==policyPin)fail('POLICY_PIN');
 const base=await planRobustAcquisition(versionText,versionPin,gridText,gridPin,policyText,policyPin);
 if(base.status!=='FINITE_DECLARED_POLICY')fail('UNRESOLVED_GRID');
 const p=parse(policyText),m=admit(base,p,j),strategies=[];
 for(const criterion of ['minimax','regret',...(m.weighted?['expected']:[])])for(const bound of ['lower','upper'])strategies.push(solve(p,m,criterion,bound));
 const result={version:VERSION,versionPin,gridPin,policyPin,jointPin,status:'DECLARED_JOINT_SCENARIO_POLICY',scenarioCount:m.rows.length,weightBasis:j.weightBasis,unconstrainedUpperMinimax:base.plan.worstObjective,strategies,decisionAuthority:'NONE',qualification:'Finite caller-declared joint outcome support and nonnegative cost intervals. Regret is relative to a clairvoyant terminal decision, not a policy oracle. Expected value uses only explicitly declared joint weights; those weights are not calibrated probabilities. Cost endpoints optimize separately, not one fixed policy interval. No empirical validity or action authority.'};
 if(!bounded(JSON.stringify(result)))fail('RESULT_SIZE');return freeze(result);
}

// Every attempt is charged once at its declared upper ceiling, regardless of
// outcome. A transport failure is NOT an observed label and cannot filter
// worlds, even if a caller thinks it is correlated with the result. A retry
// must be a distinct, predeclared action and consume its own exposure budget.
export async function replanJointAcquisition(input={}){
 const {versionText,versionPin,gridText,gridPin,policyText,policyPin,jointText,jointPin,attemptText,attemptPin}=input;
 if(!bounded(jointText)||typeof jointPin!=='string'||await casePin(jointText)!==jointPin||!bounded(attemptText)||typeof attemptPin!=='string'||await casePin(attemptText)!==attemptPin)fail('PIN');
 const j=parse(jointText),trace=parse(attemptText);
 if(j?.policyPin!==policyPin||!keys(trace,['version','jointPin','attempts'])||trace.version!==1||trace.jointPin!==jointPin||!Array.isArray(trace.attempts)||trace.attempts.length>6)fail('TRACE');
 const base=await planRobustAcquisition(versionText,versionPin,gridText,gridPin,policyText,policyPin);
 if(base.status!=='FINITE_DECLARED_POLICY')fail('UNRESOLVED_GRID');
 const p=parse(policyText),m=admit(base,p,j),{rows,actions,sources}=m;
 const sourceIndex=new Map(sources.map((s,i)=>[s.id,i]));
 let indices=rows.map((_,i)=>i),used=0,acquired=p.initiallyAcquired.reduce((a,s)=>a|(1<<sourceIndex.get(s)),0),left=p.exposureBudget,committedUpperCost=0;
 const steps=[];
 for(const a of trace.attempts){
  if(!keys(a,['actionId','status','outcome'])||!['OBSERVED','FAILED_UNKNOWN'].includes(a.status)||a.status==='FAILED_UNKNOWN'&&a.outcome!==null||a.status==='OBSERVED'&&!id(a.outcome))fail('ATTEMPT');
  const i=actions.findIndex(x=>x.id===a.actionId),bit=1<<i;if(i<0||used&bit)fail('ATTEMPT_REUSE');
  const action=actions[i];if(action.exposure>left)fail('EXPOSURE');
  const before=indices.map(i=>rows[i].id),si=sourceIndex.get(action.sourceId),sb=1<<si;
  committedUpperCost+=(acquired&sb?0:sources[si].costUpper)+action.readCostUpper;left-=action.exposure;used|=bit;
  if(a.status==='OBSERVED'){
   indices=indices.filter(i=>rows[i].labels.get(action.id)===a.outcome);if(!indices.length)fail('INCOMPATIBLE_OBSERVATION');
   acquired|=sb;
  }
  // A failed acquisition may have incurred cost but cannot prove source reuse.
  steps.push({...a,beforeScenarioIds:before,afterScenarioIds:indices.map(i=>rows[i].id),committedUpperCost,remainingExposure:left});
 }
 const strategies=[];
 for(const criterion of ['minimax','regret',...(m.weighted?['expected']:[])])for(const bound of ['lower','upper'])strategies.push(solve(p,m,criterion,bound,{indices,used,acquired,left}));
 const result={version:'sutra-joint-acquisition-replan/v1',versionPin,gridPin,policyPin,jointPin,attemptPin,status:'DECLARED_REPLAN',steps,survivingScenarioIds:indices.map(i=>rows[i].id),committedUpperCost,remainingExposure:left,consumedActions:actions.filter((_,i)=>used&(1<<i)).map(a=>a.id),confirmedAcquiredSources:sources.filter((_,i)=>acquired&(1<<i)).map(s=>s.id),strategies,decisionAuthority:'NONE',qualification:'Recorded attempts are caller declarations, not authenticated measurements. Failed or unknown contact never narrows scenarios or establishes source reuse. Prior upper cost and exposure are committed conservatively; plan objectives cover additional cost only. Every retry is a distinct declared action with fresh consent outside this planner.'};
 if(!bounded(JSON.stringify(result)))fail('RESULT_SIZE');return freeze(result);
}
