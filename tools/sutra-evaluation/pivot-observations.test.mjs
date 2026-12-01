import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {scoreMatchedModelBenchmark,scoreHumanComprehension,scoreDeveloperTrials,freezeStudyPlan} from './pivot-observations.mjs';
const p=s=>'sha256:'+createHash('sha256').update(s).digest('hex'),base={schema:1,sourceRevision:'a'.repeat(40),protocolPin:p('fixture protocol'),evidenceClass:'fixture'};
const arm=(key,ms)=>({initialOutcome:'correct',revisionOutcome:'correct',initialMs:100,revisionMs:ms,modelCalls:2,toolCalls:1,humanActions:2,reproducible:true,receiptPin:p(key)});
const model=()=>({...base,provider:'fixture',model:'fixture/model',caseIds:Array.from({length:30},(_,i)=>'case'+i),rows:Array.from({length:30},(_,i)=>({id:'case'+i,group:'group'+i%3,casePin:p('c'+i),sourcePin:p('s'+i),toolPolicyPin:p('t'),order:i%2?'baseline_first':'sutra_first',baseline:arm('b'+i,1000),sutra:arm('s'+i,400)}))});
test('matched revisions retain case identity, failures and timing; fixture never qualifies',()=>{let x=model(),r=scoreMatchedModelBenchmark(x);assert.equal(r.medianPairedRevisionReduction,.6);assert.equal(r.target,'fixture_not_qualification');assert.equal(r.comparableRevisionCases,30);x.rows[0].sutra.revisionOutcome='failed';r=scoreMatchedModelBenchmark(x);assert.equal(r.comparableRevisionCases,29);assert.equal(r.sutra.failedOrCancelled,1);assert.equal(r.sutra.revisionCorrect,29);x.rows.pop();assert.throws(()=>scoreMatchedModelBenchmark(x),/PLAN/);});
test('paired scorer refuses reused receipts, detects weak comparator and unfavorable timing',()=>{let x=model();x.rows[0].sutra.receiptPin=x.rows[0].baseline.receiptPin;assert.throws(()=>scoreMatchedModelBenchmark(x),/RECEIPT_REUSE/);x=model();x.rows[0].baseline.toolCalls=0;assert.equal(scoreMatchedModelBenchmark(x).baselineUsedTools,false);x=model();for(const r of x.rows)r.sutra.revisionMs=2000;assert.equal(scoreMatchedModelBenchmark(x).medianPairedRevisionReduction,-1);});
const study=()=>({...base,plannedIds:Array.from({length:30},(_,i)=>'P'+String(i+1).padStart(3,'0')),rows:Array.from({length:30},(_,i)=>({id:'P'+String(i+1).padStart(3,'0'),consentRecorded:true,completed:true,unaided:true,answers:[true,true,true,true,true],elapsedMs:1000,criticalError:false,sessionPin:p('session'+i)}))});
test('human scorer uses 30-person denominator and joint completion/comprehension; refuses consent and duplicate gaps',()=>{let x=study();x.rows[0].completed=false;x.rows[0].unaided=false;x.rows[1].answers[0]=false;let r=scoreHumanComprehension(x);assert.equal(r.completed,29);assert.equal(r.comprehended,29);assert.equal(r.both,28);assert.equal(r.target,'fixture_not_qualification');x.rows[2].consentRecorded=false;assert.throws(()=>scoreHumanComprehension(x),/ROW/);x=study();x.rows[0].sessionPin=x.rows[1].sessionPin;assert.throws(()=>scoreHumanComprehension(x),/DUPLICATE/);});
const builders=()=>({...base,plannedIds:['B001','B002','B003','B004','B005'],rows:Array.from({length:5},(_,i)=>({id:'B00'+(i+1),outsideTeamAttested:true,consentRecorded:true,validResult:true,independentImplementation:i<2,implementationPin:i<2?p('code'+i):null,publicOrigins:['https://fixture-a.pages.dev','https://fixture-b.pages.dev','https://fixture-c.pages.dev'],heldOutPeerOrigin:i===0?'https://fixture-c.pages.dev':null,heldOutPeerReceiptPin:i===0?p('peer'):null,elapsedMs:1000,assistanceCount:0,receiptPin:p('builder'+i)}))});
test('developer trial distinguishes implementations, origins, held-out peer and fixture',()=>{let x=builders(),r=scoreDeveloperTrials(x);assert.equal(r.independentImplementations,2);assert.equal(r.publicOrigins,3);assert.equal(r.heldOutPeerOrigins,1);assert.equal(r.target,'fixture_not_qualification');x.rows[1].implementationPin=x.rows[0].implementationPin;assert.equal(scoreDeveloperTrials(x).independentImplementations,1);x.rows[0].publicOrigins=['http://localhost'];assert.throws(()=>scoreDeveloperTrials(x),/ROW/);});

test('observed matched evaluation cannot change pre-frozen cases, source, order or route',()=>{
 const x=model();x.evidenceClass='observed';for(let i=0;i<x.rows.length;i++)x.rows[i].group=['finance','engineering','research'][i%3];
 const plan={schema:1,kind:'matched',sourceRevision:x.sourceRevision,protocolPin:x.protocolPin,provider:x.provider,model:x.model,cases:x.rows.map(({baseline,sutra,...r})=>({...r}))};
 const {planPin}=freezeStudyPlan(plan),options={plan,expectedPlanPin:planPin};
 assert.throws(()=>scoreMatchedModelBenchmark(x),/FROZEN_PLAN_REQUIRED/);
 assert.equal(scoreMatchedModelBenchmark(x,options).target,'candidate_pass_requires_evidence_review');
 assert.equal(scoreMatchedModelBenchmark(x,options).frozenPlanPin,planPin);
 const changed=structuredClone(x);changed.rows[0].sourcePin=p('replacement');assert.throws(()=>scoreMatchedModelBenchmark(changed,options),/FROZEN_CASE_MISMATCH/);
 const changedPlan=structuredClone(plan);changedPlan.cases[0].sourcePin=p('replacement');assert.throws(()=>scoreMatchedModelBenchmark(changed,{plan:changedPlan,expectedPlanPin:planPin}),/FROZEN_PLAN_MISMATCH/);
 const route=structuredClone(x);route.model='other/model';assert.throws(()=>scoreMatchedModelBenchmark(route,options),/FROZEN_CASE_MISMATCH/);
});
test('observed human and developer cohorts cannot be silently replaced',()=>{
 for(const [kind,x,score] of [['human',study(),scoreHumanComprehension],['developer',builders(),scoreDeveloperTrials]]){
  x.evidenceClass='observed';const plan={schema:1,kind,sourceRevision:x.sourceRevision,protocolPin:x.protocolPin,plannedIds:[...x.plannedIds]},options={plan,expectedPlanPin:freezeStudyPlan(plan).planPin};
  assert.throws(()=>score(x),/FROZEN_PLAN_REQUIRED/);
  assert.equal(score(x,options).target,'candidate_pass_requires_evidence_review');
  x.plannedIds[0]=kind==='human'?'P999':'B999';x.rows[0].id=x.plannedIds[0];
  assert.throws(()=>score(x,options),/FROZEN_COHORT_MISMATCH/);
 }
});
