import test from 'node:test';
import assert from 'node:assert/strict';
import {casePin} from '../pinned-investigation.js';
import {sealReviewedDraft,draftComparisonProposal} from '../reviewed-draft.js';
import {sealInvestigationVersion} from '../investigation-revision.js';
import {FACETS} from '../semantic-investigation.js';
import {planRobustAcquisition} from '../robust-acquisition.js';
async function fixture(){
 const question='Does the supplied quantity exceed the limit?',source='Quantity: 2; Limit: 3;',type={kind:'ratio',unit:'one',scope:'synthetic',dimension:[0,0,0]};
 const {contractText,pin}=await sealReviewedDraft(JSON.stringify({version:1,question,sources:[{id:'source',lineage:'synthetic',text:source}],bindings:[['x',source.indexOf('2')],['limit',source.indexOf('3')]].map(([id,start])=>({id,sourceId:'source',start,end:start+1,type}))}));
 const proposal=await draftComparisonProposal(contractText,pin,'x','limit','gt');
 const candidates=['a','b'].map(id=>({id,meaning:id,facets:Object.fromEntries(FACETS.map(k=>[k,null]))}));
 const batchText=JSON.stringify({version:1,contractDigest:pin,proposals:candidates.map(c=>({id:c.id,proposalText:proposal}))});
 const annotationText=JSON.stringify({version:1,contractDigest:pin,batchDigest:await casePin(batchText),candidates});
 const v=await sealInvestigationVersion({contractText,contractPin:pin,batchText,annotationText,annotationPin:await casePin(annotationText)});
 const grid={version:1,versionDigest:v.digest,axes:[{bindingId:'x',values:['2/1','4/1']}],maxAssignments:16},gridText=JSON.stringify(grid),gridPin=await casePin(gridText);
 const policy={version:1,versionDigest:v.digest,gridDigest:gridPin,costUnit:'loss_units',exposureUnit:'abstract_units',exposureBudget:1,sourceCosts:[{id:'source',costUpper:1}],initiallyAcquired:[],
 decisions:[{id:'choose_true',loss:{constraint_satisfied:0,constraint_refuted:10}},{id:'choose_false',loss:{constraint_satisfied:10,constraint_refuted:0}},{id:'abstain',loss:{constraint_satisfied:6,constraint_refuted:6}}],
 actions:[{id:'read',sourceId:'source',bindingId:'x',readCostUpper:1,exposure:1,outcomes:[{value:'2/1',labels:['low']},{value:'4/1',labels:['high']}]}]};
 return {v,grid,gridText,gridPin,policy};
}
async function run(f,pin){const text=JSON.stringify(f.policy);return planRobustAcquisition(f.v.versionText,f.v.digest,f.gridText,f.gridPin,text,pin??await casePin(text));}
test('perfect observation reduces declared worst objective but exposure cap can force abstention',async()=>{
 const f=await fixture(),r=await run(f);
 assert.equal(r.status,'FINITE_DECLARED_POLICY');assert.equal(r.noObservation.decision,'abstain');assert.equal(r.noObservation.worstObjective,6);assert.equal(r.plan.kind,'observe');assert.equal(r.plan.worstObjective,2);assert.equal(r.worstCaseImprovement,4);
 assert.equal(r.perfectInformationLowerBound,0);assert.equal(r.plan.worstExposure,1);assert.equal(r.decisionAuthority,'NONE');
 f.policy.exposureBudget=0;const capped=await run(f);assert.equal(capped.plan.kind,'stop');assert.equal(capped.worstCaseImprovement,0);
});
test('failure outcome and overlapping noisy labels defeat worst-case value despite informative readings',async()=>{
 const f=await fixture();for(const o of f.policy.actions[0].outcomes)o.labels.push('failed');
 const r=await run(f);assert.equal(r.plan.kind,'stop');assert.equal(r.worstCaseImprovement,0);
 assert.equal(r.availableActions[0].outcomeCells.find(x=>x.label==='failed').cells.length,4);
 assert.equal(r.availableActions[0].outcomeCells.find(x=>x.label==='low').cells.length,2);
});
test('exact bounded objective equals independent one-read exhaustive oracle under varying costs and losses',async()=>{
 const f=await fixture();
 for(const acquisition of [0,2,5])for(const read of [0,2])for(const failure of [false,true]){
  f.policy.sourceCosts[0].costUpper=acquisition;f.policy.actions[0].readCostUpper=read;
  f.policy.actions[0].outcomes=[{value:'2/1',labels:failure?['low','failed']:['low']},{value:'4/1',labels:failure?['high','failed']:['high']}];
  const r=await run(f),expected=Math.min(6,acquisition+read+(failure?6:0));
  assert.equal(r.plan.worstObjective,expected);if(expected===6)assert.equal(r.plan.kind,'stop');
 }
});
test('truncation, stale pin and fabricated costs/labels fail closed',async()=>{
 const f=await fixture(),pin=await casePin(JSON.stringify(f.policy));f.policy.exposureBudget=0;await assert.rejects(run(f,pin),/ACQUISITION_PIN/);
 for(const edit of [p=>p.actions[0].sourceId='forged',p=>p.actions[0].outcomes[0].labels=[],p=>p.actions[0].outcomes[0].probability=.9,p=>p.decisions.pop(),p=>p.actions[0].readCostUpper=-1]){
  const s=await fixture();edit(s.policy);await assert.rejects(run(s),/ACQUISITION_/);
 }
 const s=await fixture();s.grid.maxAssignments=1;s.gridText=JSON.stringify(s.grid);s.gridPin=await casePin(s.gridText);s.policy.gridDigest=s.gridPin;
 const r=await run(s);assert.equal(r.status,'UNRESOLVED_OR_EXCESSIVE_GRID');assert.equal(r.plan,undefined);
});

async function twoAxisFixture(){
 const question='Does the synthetic product exceed the limit?',source='X: 2; Y: 2; Limit: 9;',type={kind:'ratio',unit:'one',scope:'synthetic',dimension:[0,0,0]};
 const {contractText,pin}=await sealReviewedDraft(JSON.stringify({version:1,question,sources:[{id:'source',lineage:'synthetic',text:source}],bindings:[['x',source.indexOf('2')],['y',source.lastIndexOf('2')],['limit',source.indexOf('9')]].map(([id,start])=>({id,sourceId:'source',start,end:start+1,type}))}));
 const proposal=JSON.stringify({version:1,contractDigest:pin,questionSpan:{sourceId:'question',start:0,end:question.length,quote:question},claims:[],nodes:[...['x','y','limit'].map(id=>({id,kind:'input',bindingId:id})),{id:'product',kind:'derive',op:'mul',args:['x','y']},{id:'target',kind:'constraint',op:'gt',args:['product','limit']}],targetId:'target'});
 const candidates=['a','b'].map(id=>({id,meaning:id,facets:Object.fromEntries(FACETS.map(k=>[k,null]))}));
 const batchText=JSON.stringify({version:1,contractDigest:pin,proposals:candidates.map(c=>({id:c.id,proposalText:proposal}))});
 const annotationText=JSON.stringify({version:1,contractDigest:pin,batchDigest:await casePin(batchText),candidates});
 const v=await sealInvestigationVersion({contractText,contractPin:pin,batchText,annotationText,annotationPin:await casePin(annotationText)});
 const grid={version:1,versionDigest:v.digest,axes:['x','y'].map(bindingId=>({bindingId,values:['2/1','4/1']})),maxAssignments:16},gridText=JSON.stringify(grid),gridPin=await casePin(gridText);
 const policy={...(await fixture()).policy,versionDigest:v.digest,gridDigest:gridPin,exposureBudget:2,sourceCosts:[{id:'source',costUpper:2}],
 actions:['x','y'].map(bindingId=>({id:'read_'+bindingId,sourceId:'source',bindingId,readCostUpper:1,exposure:1,outcomes:[{value:'2/1',labels:['low']},{value:'4/1',labels:['high']}]}))};
 return {v,grid,gridText,gridPin,policy};
}
// Independent brute-force recursion on arrays, no masks or memoization.
function oracle(worlds,actions,decisions,acquired,cost,budget){
 const stop=Math.min(...decisions.map(d=>Math.max(...worlds.map(w=>d.loss[w.state]))));
 let best=stop;
 for(const a of actions){
  if(a.exposure>budget)continue;
  const outcomes=new Set(worlds.flatMap(w=>a.outcomes.find(o=>o.value===w[a.bindingId]).labels));
  const branch=[...outcomes].map(label=>oracle(worlds.filter(w=>a.outcomes.find(o=>o.value===w[a.bindingId]).labels.includes(label)),actions.filter(x=>x!==a),decisions,true,cost,budget-a.exposure));
  best=Math.min(best,(acquired?0:cost)+a.readCostUpper+Math.max(...branch));
 }
 return best;
}
test('adaptive two-axis acquisition, shared cost, and noisy outcomes match independent exhaustive oracle',async()=>{
 const f=await twoAxisFixture(),worlds=[2,4].flatMap(x=>[2,4].map(y=>({x:x+'/1',y:y+'/1',state:x*y>9?'constraint_satisfied':'constraint_refuted'})));
 const baseline=await run(f);assert.equal(baseline.plan.worstObjective,4);assert.equal(baseline.plan.kind,'observe');assert.ok(baseline.plan.branches.some(b=>b.next.kind==='observe'&&b.next.acquisitionCostUpper===0));assert.ok(baseline.plan.branches.some(b=>b.next.kind==='stop'));
 for(const cost of [0,2,5])for(const budget of [0,1,2])for(const failed of [false,true]){
  f.policy.sourceCosts[0].costUpper=cost;f.policy.exposureBudget=budget;
  for(const a of f.policy.actions)a.outcomes=[{value:'2/1',labels:failed?['low','failed']:['low']},{value:'4/1',labels:failed?['high','failed']:['high']}];
  const r=await run(f);assert.equal(r.plan.worstObjective,oracle(worlds,f.policy.actions,f.policy.decisions,false,cost,budget));
  assert.ok(r.plan.worstExposure<=budget);
 }
});

async function branchingFixture(){
 const question='Does the explicitly selected synthetic quantity exceed the limit?',source='Selector: 0; One: 1; Y: 2; Z: 2; Limit: 3;',type={kind:'ratio',unit:'one',scope:'synthetic',dimension:[0,0,0]};
 const markers={x:'Selector: 0',one:'One: 1',y:'Y: 2',z:'Z: 2',limit:'Limit: 3'};
 const bindings=Object.entries(markers).map(([id,m])=>{const start=source.indexOf(m)+m.length-1;return {id,sourceId:'source',start,end:start+1,type};});
 const {contractText,pin}=await sealReviewedDraft(JSON.stringify({version:1,question,sources:[{id:'source',lineage:'synthetic',text:source}],bindings}));
 // x is a declared 0/1 selector, not an empirically inferred causal relation.
 // selected = (1-x)*y + x*z. Both alternative programs are deliberately identical.
 const proposal=JSON.stringify({version:1,contractDigest:pin,questionSpan:{sourceId:'question',start:0,end:question.length,quote:question},claims:[],nodes:[...Object.keys(markers).map(id=>({id,kind:'input',bindingId:id})),
 {id:'complement',kind:'derive',op:'sub',args:['one','x']},{id:'left',kind:'derive',op:'mul',args:['complement','y']},{id:'right',kind:'derive',op:'mul',args:['x','z']},
 {id:'selected',kind:'derive',op:'add',args:['left','right']},{id:'target',kind:'constraint',op:'gt',args:['selected','limit']}],targetId:'target'});
 const candidates=['a','b'].map(id=>({id,meaning:id,facets:Object.fromEntries(FACETS.map(k=>[k,null]))}));
 const batchText=JSON.stringify({version:1,contractDigest:pin,proposals:candidates.map(c=>({id:c.id,proposalText:proposal}))});
 const annotationText=JSON.stringify({version:1,contractDigest:pin,batchDigest:await casePin(batchText),candidates});
 const v=await sealInvestigationVersion({contractText,contractPin:pin,batchText,annotationText,annotationPin:await casePin(annotationText)});
 const axes=[{bindingId:'x',values:['0/1','1/1']},...['y','z'].map(bindingId=>({bindingId,values:['2/1','4/1']}))];
 const grid={version:1,versionDigest:v.digest,axes,maxAssignments:16},gridText=JSON.stringify(grid),gridPin=await casePin(gridText);
 const policy={...(await fixture()).policy,versionDigest:v.digest,gridDigest:gridPin,exposureBudget:2,sourceCosts:[{id:'source',costUpper:0}],
 actions:axes.map(a=>({id:'read_'+a.bindingId,sourceId:'source',bindingId:a.bindingId,readCostUpper:1,exposure:1,outcomes:a.values.map((value,i)=>({value,labels:[i?'high':'low']}))}))};
 return {v,grid,gridText,gridPin,policy};
}
// Independent fixed-subset baseline: enumerate every subset and every outcome
// partition from the declared truth table. No production plan is read.
function fixedSubsetObjective(worlds,actions,budget){
 let best=6;
 for(let mask=1;mask<(1<<actions.length);mask++){
  const chosen=actions.filter((_,i)=>mask&(1<<i)),exposure=chosen.reduce((s,a)=>s+a.exposure,0);
  if(exposure>budget)continue;
  let parts=[worlds];
  for(const a of chosen){
   const next=[];
   for(const group of parts){
    const labels=new Set(group.flatMap(w=>a.outcomes.find(o=>o.value===w[a.bindingId]).labels));
    for(const label of labels)next.push(group.filter(w=>a.outcomes.find(o=>o.value===w[a.bindingId]).labels.includes(label)));
   }
   parts=next;
  }
  const terminal=Math.max(...parts.map(g=>new Set(g.map(w=>w.state)).size===1?0:6));
  best=Math.min(best,chosen.reduce((s,a)=>s+a.readCostUpper,0)+terminal);
 }
 return best;
}
test('branch-dependent evidence acquisition strictly beats matched fixed subsets on declared selector model',async()=>{
 const f=await branchingFixture(),worlds=[0,1].flatMap(x=>[2,4].flatMap(y=>[2,4].map(z=>({x:x+'/1',y:y+'/1',z:z+'/1',state:(x===0?y:z)>3?'constraint_satisfied':'constraint_refuted'}))));
 for(const budget of [1,2,3]){
  f.policy.exposureBudget=budget;const r=await run(f),fixed=fixedSubsetObjective(worlds,f.policy.actions,budget);
  assert.equal(r.cells.length,16);assert.equal(r.coverage.truncated,false);assert.equal(r.decisionAuthority,'NONE');
  for(const c of r.cells){const a=Object.fromEntries(c.assignment.map(x=>[x.bindingId,x.value]));assert.equal(c.state,worlds.find(w=>w.x===a.x&&w.y===a.y&&w.z===a.z).state);}
  assert.equal(r.plan.worstObjective,oracle(worlds,f.policy.actions,f.policy.decisions,false,0,budget));
  assert.equal(r.plan.worstObjective,budget===1?6:2);assert.equal(fixed,budget===3?3:6);
  if(budget>=2){
   assert.equal(r.plan.actionId,'read_x');assert.equal(r.plan.worstExposure,2);
   assert.deepEqual(r.plan.branches.map(b=>[b.outcome,b.next.actionId]),[['high','read_z'],['low','read_y']]);
  }
 }
 f.policy.exposureBudget=3;f.policy.actions[0].outcomes.forEach(o=>o.labels.push('failed'));
 const failed=await run(f);assert.equal(failed.plan.kind,'stop');assert.equal(failed.plan.worstObjective,6);
});

import {replayAcquisitionPath,replaySourceBoundAcquisitionPath} from '../acquisition-path.js';
async function path(f,events){const policyText=JSON.stringify(f.policy),policyPin=await casePin(policyText),traceText=JSON.stringify({version:1,policyPin,events});return replayAcquisitionPath({versionText:f.v.versionText,versionPin:f.v.digest,gridText:f.gridText,gridPin:f.gridPin,policyText,policyPin,traceText,tracePin:await casePin(traceText)});}
test('replay an explicitly declared observation path, preserve surviving worlds and charge shared costs',async()=>{
 const f=await fixture(),initial=await path(f,[]),r=await path(f,[{actionId:'read',outcome:'high'}]);
 assert.equal(initial.status,'AWAITING_DECLARED_OBSERVATION');assert.equal(r.status,'DECLARED_TERMINAL');assert.equal(r.declaredDecision,'choose_true');assert.equal(r.survivingCells.length,2);assert.equal(r.costUpper,2);assert.equal(r.exposure,1);assert.equal(r.decisionAuthority,'NONE');
 for(const events of [[{actionId:'read',outcome:'unknown'}],[{actionId:'forged',outcome:'high'}],[{actionId:'read',outcome:'high'},{actionId:'read',outcome:'low'}]])await assert.rejects(path(f,events),/ACQUISITION_PATH_/);
 const g=await fixture();g.policy.exposureBudget=0;await assert.rejects(path(g,[{actionId:'read',outcome:'high'}]),/ACQUISITION_PATH_/);
});

test('observation receipt binds exact Unicode source span without claiming measurement authenticity',async()=>{
 const f=await fixture(),policyText=JSON.stringify(f.policy),policyPin=await casePin(policyText),traceText=JSON.stringify({version:1,policyPin,events:[{actionId:'read',outcome:'high'}]}),tracePin=await casePin(traceText),sourceText='測定: high';
 const receipt={actionId:'read',outcome:'high',sourceId:'source',sourceText,sourcePin:await casePin(sourceText),start:4,end:8};
 const wire={version:1,tracePin,receipts:[receipt]};
 const run=async w=>{const receiptsText=JSON.stringify(w);return replaySourceBoundAcquisitionPath({versionText:f.v.versionText,versionPin:f.v.digest,gridText:f.gridText,gridPin:f.gridPin,policyText,policyPin,traceText,tracePin,receiptsText,receiptsPin:await casePin(receiptsText)});};
 const result=await run(wire);assert.equal(result.path.declaredDecision,'choose_true');assert.equal(result.observationAuthentication,'NOT_ESTABLISHED');assert.equal(result.decisionAuthority,'NONE');
 await assert.rejects(run({...wire,receipts:[{...receipt,sourceText:'測定: high amended'}]}),/ACQUISITION_PATH_RECEIPT_SOURCE_PIN/);
 await assert.rejects(run({...wire,receipts:[{...receipt,start:3}]}),/ACQUISITION_PATH_RECEIPT_MAPPING/);
 await assert.rejects(run({...wire,receipts:[]}),/ACQUISITION_PATH_RECEIPT_SHAPE/);
 await assert.rejects(run({...wire,receipts:[{...receipt,sourceId:'measurement'}]}),/ACQUISITION_PATH_RECEIPT_MAPPING/);
});

import {planJointAcquisition} from '../joint-acquisition.js';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
async function jointFixture({weighted=false,correlated=true}={}){
 const f=await fixture();
 // Two individually uninformative noisy channels. Their parity encodes
 // the declared world only in the correlated model; neither label alone does.
 f.policy.sourceCosts[0].costUpper=1;f.policy.exposureBudget=2;
 f.policy.actions=['first','second'].map(id=>({id,sourceId:'source',bindingId:'x',readCostUpper:1,exposure:1,outcomes:[{value:'2/1',labels:['low','high']},{value:'4/1',labels:['low','high']}]}));
 const policyText=JSON.stringify(f.policy),policyPin=await casePin(policyText),base=await run(f),scenarios=[];
 for(const cell of base.cells)for(const a of ['low','high'])for(const b of ['low','high']){
  if(correlated&&((a===b)!==(cell.state==='constraint_satisfied')))continue;
  scenarios.push({id:'s'+scenarios.length,cellId:cell.id,outcomes:[{actionId:'first',label:a},{actionId:'second',label:b}],weight:weighted?(cell.state==='constraint_satisfied'?3:1):null});
 }
 const joint={version:1,policyPin,sourceCostLower:[{id:'source',lower:0}],readCostLower:[{id:'first',lower:0},{id:'second',lower:0}],scenarios,weightBasis:weighted?{kind:'CALLER_DECLARED_JOINT_WEIGHTS',description:'Synthetic asymmetric prior and equal conditional noise patterns.'}:null};
 return {input:{versionText:f.v.versionText,versionPin:f.v.digest,gridText:f.gridText,gridPin:f.gridPin,policyText,policyPin},joint};
}
async function jointRun(f){const jointText=JSON.stringify(f.joint),jointPin=await casePin(jointText),input={...f.input,jointText,jointPin};return {...input,result:await planJointAcquisition(input)};}
test('joint noise correlation makes two marginally useless reads jointly valuable; independent product support does not',async()=>{
 const c=(await jointRun(await jointFixture())).result,u=(await jointRun(await jointFixture({correlated:false}))).result;
 const upper=r=>r.strategies.find(s=>s.criterion==='minimax'&&s.costBound==='upper');
 assert.equal(c.unconstrainedUpperMinimax,6);assert.equal(upper(c).plan.objective,3);assert.equal(upper(c).plan.kind,'observe');assert.equal(upper(c).plan.exposure,2);
 assert.equal(upper(u).plan.kind,'stop');assert.equal(upper(u).plan.objective,6);
 assert.equal(c.strategies[0].plan.objective,0);assert.equal(c.strategies.length,4);
});
test('joint probability/VOI is opt-in, weighted exactly, and distinguishes minimax from regret',async()=>{
 const f=await jointFixture({weighted:true}),r=(await jointRun(f)).result;
 const expected=r.strategies.find(s=>s.criterion==='expected'&&s.costBound==='upper');
 assert.equal(expected.objectiveDenominator,16);assert.equal(expected.noObservation,40);
 assert.equal(expected.plan.kind,'stop');assert.equal(expected.netInformationValue,'0/1');
 // Offset one state's best achievable loss without altering its regret.
 const p=JSON.parse(f.input.policyText);for(const d of p.decisions)d.loss.constraint_refuted+=20;
 f.input.policyText=JSON.stringify(p);f.input.policyPin=await casePin(f.input.policyText);f.joint.policyPin=f.input.policyPin;
 const changed=(await jointRun(f)).result;
 assert.notEqual(changed.strategies[1].plan.objective,changed.strategies[3].plan.objective);
 assert.equal(changed.strategies[3].plan.objective,3);
});
test('joint profile refuses hidden cell/marginal removal, undeclared labels, weights, duplicate scenarios and invalid intervals',async()=>{
 for(const edit of [j=>j.scenarios.shift(),j=>j.scenarios[0].outcomes[0].label='forged',j=>j.scenarios[0].weight=1,j=>j.scenarios.push({...j.scenarios[0],id:'duplicate'}),j=>j.sourceCostLower[0].lower=2,j=>j.readCostLower=[],j=>j.policyPin='sha256:'+'0'.repeat(64)]){
  const f=await jointFixture();edit(f.joint);await assert.rejects(jointRun(f),/JOINT_ACQUISITION_/);
 }
});
test('independent Python joint scenario oracle verifies exact plans and rejects repinned derived mutations',async()=>{
 const cases=[];
 for(const weighted of [false,true])for(const correlated of [false,true]){
  const bundle=await jointRun(await jointFixture({weighted,correlated}));cases.push({bundle,expected:'VERIFIED'});
  for(const change of [x=>x.result.strategies[0].plan.objective++,x=>x.result.strategies[1].objectiveDenominator++,x=>x.result.decisionAuthority='APPROVED',x=>x.result.strategies[0].plan.scenarioIds.pop()]){
   const mutant=structuredClone(bundle);change(mutant);cases.push({bundle:mutant,expected:'REFUSED'});
  }
 }
 const script='import json,sys\nfrom verify_joint_acquisition import verify\nrows=json.load(sys.stdin)\nresults=[verify(x["bundle"]) for x in rows]\nprint(json.dumps(results))\nsys.exit(0 if results==[x["expected"] for x in rows] else 1)';
 const proc=spawnSync('python3',['-c',script],{cwd:fileURLToPath(new URL('../reference/',import.meta.url)),input:JSON.stringify(cases),encoding:'utf8',timeout:30000,maxBuffer:1048576});assert.equal(proc.status,0,proc.stderr||proc.stdout||String(proc.error));
});

import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('joint profile builds an isolated standard-library verifier and requires independently retained pins',async()=>{
 const cwd=mkdtempSync(join(tmpdir(),'sutra-joint-verifier-'));
 try{
  const bundle=await jointRun(await jointFixture({weighted:true})),wire=JSON.stringify(bundle),pin=await casePin(wire),path=join(cwd,'report.json');
  writeFileSync(path,wire);
  const build=spawnSync('python3',['-I','-S',fileURLToPath(new URL('../reference/build_offline_verifier.py',import.meta.url)),cwd],{cwd,encoding:'utf8',timeout:30000});assert.equal(build.status,0,build.stderr);
  const args=['-I','-S',join(cwd,'sutra-proof-verifier.pyz'),path,'--joint-acquisition','--pin',pin,'--version-pin',bundle.versionPin,'--plan-pin',bundle.gridPin,'--policy-pin',bundle.policyPin,'--joint-pin',bundle.jointPin];
  const run=args=>spawnSync('python3',args,{cwd,encoding:'utf8',timeout:30000,maxBuffer:1048576});
  const good=run(args);assert.equal(good.status,0,good.stderr||good.stdout);assert.equal(JSON.parse(good.stdout).status,'VERIFIED');
  for(const i of [6,8,10,12,14]){const altered=args.slice();altered[i]='sha256:'+'0'.repeat(64);const r=run(altered);assert.equal(r.status,1,r.stderr||r.stdout);}
  writeFileSync(path,'x'.repeat(262145));const oversized=run(args);assert.equal(oversized.status,1);assert.equal(JSON.parse(oversized.stdout).reason,'SIZE');
  if(process.env.SUTRA_JOINT_RESOURCE_OUTPUT){
   const out=process.env.SUTRA_JOINT_RESOURCE_OUTPUT,stem='joint-resource';
   writeFileSync(join(out,stem+'.json'),wire);writeFileSync(join(out,stem+'.sha256'),pin+'\n');
   for(const [key,value] of Object.entries({version:bundle.versionPin,plan:bundle.gridPin,policy:bundle.policyPin,joint:bundle.jointPin}))writeFileSync(join(out,stem+'-'+key+'.sha256'),value+'\n');
  }
 }finally{rmSync(cwd,{recursive:true,force:true});}
});

import {replanJointAcquisition} from '../joint-acquisition.js';
test('failed unknown attempt preserves every world, charges full upper cost and cannot reuse a consumed action',async()=>{
 const f=await jointFixture(),base=await jointRun(f),{result,...input}=base;
 const run=async attempts=>{const attemptText=JSON.stringify({version:1,jointPin:input.jointPin,attempts});return replanJointAcquisition({...input,attemptText,attemptPin:await casePin(attemptText)});};
 const failed={actionId:'first',status:'FAILED_UNKNOWN',outcome:null},r=await run([failed]);
 assert.equal(r.survivingScenarioIds.length,result.scenarioCount);assert.deepEqual(r.steps[0].beforeScenarioIds,r.steps[0].afterScenarioIds);
 assert.equal(r.committedUpperCost,2);assert.equal(r.remainingExposure,1);assert.deepEqual(r.confirmedAcquiredSources,[]);assert.deepEqual(r.consumedActions,['first']);
 assert.ok(r.strategies.every(s=>s.plan.kind==='stop'));
 await assert.rejects(run([failed,failed]),/ATTEMPT_REUSE/);
 await assert.rejects(run([{...failed,outcome:'high'}]),/ATTEMPT/);
 await assert.rejects(run([{actionId:'first',status:'OBSERVED',outcome:'unlisted'}]),/INCOMPATIBLE_OBSERVATION/);
 const observed=await run([{actionId:'first',status:'OBSERVED',outcome:'high'}]);
 assert.equal(observed.survivingScenarioIds.length,result.scenarioCount/2);assert.deepEqual(observed.confirmedAcquiredSources,['source']);
 assert.equal(observed.strategies[1].plan.actionId,'second');assert.equal(observed.strategies[1].plan.sourceCost,0);
 const done=await run([{actionId:'first',status:'OBSERVED',outcome:'high'},{actionId:'second',status:'OBSERVED',outcome:'high'}]);
 assert.equal(done.committedUpperCost,3);assert.equal(done.remainingExposure,0);assert.ok(done.strategies.every(s=>s.plan.decision==='choose_true'));
});
test('declared distinct retry can recover a failed reading without pretending the failure was evidence',async()=>{
 const f=await jointFixture();const p=JSON.parse(f.input.policyText);
 p.actions.push({...p.actions[0],id:'retry'});p.exposureBudget=3;f.input.policyText=JSON.stringify(p);f.input.policyPin=await casePin(f.input.policyText);
 f.joint.policyPin=f.input.policyPin;f.joint.readCostLower.push({id:'retry',lower:0});
 for(const s of f.joint.scenarios)s.outcomes.push({actionId:'retry',label:s.outcomes[0].label});
 const base=await jointRun(f),{result,...input}=base;
 const trace={version:1,jointPin:input.jointPin,attempts:[{actionId:'first',status:'FAILED_UNKNOWN',outcome:null}]},attemptText=JSON.stringify(trace);
 const r=await replanJointAcquisition({...input,attemptText,attemptPin:await casePin(attemptText)});
 assert.equal(r.survivingScenarioIds.length,result.scenarioCount);assert.equal(r.remainingExposure,2);
 const next=r.strategies.find(s=>s.criterion==='minimax'&&s.costBound==='upper');
 assert.equal(next.plan.objective,3);assert.notEqual(next.plan.actionId,'first');
 assert.equal(next.plan.sourceCost,1);assert.equal(r.decisionAuthority,'NONE');
});

test('independent replan oracle checks prior cost, unknown non-evidence, posterior weights and forged retry mutations',async()=>{
 const f=await jointFixture({weighted:true}),base=await jointRun(f),{result,...input}=base,cases=[];
 for(const attempts of [[],[{actionId:'first',status:'FAILED_UNKNOWN',outcome:null}],[{actionId:'first',status:'OBSERVED',outcome:'high'}],[{actionId:'first',status:'OBSERVED',outcome:'high'},{actionId:'second',status:'OBSERVED',outcome:'low'}]]){
  const attemptText=JSON.stringify({version:1,jointPin:input.jointPin,attempts}),attemptPin=await casePin(attemptText),b={...input,attemptText,attemptPin};
  const bundle={...b,result:await replanJointAcquisition(b)};cases.push({bundle,expected:'VERIFIED'});
  for(const change of [x=>x.result.committedUpperCost++,x=>x.result.survivingScenarioIds.pop(),x=>x.result.strategies[0].plan.objective++,x=>x.result.remainingExposure++,x=>x.result.confirmedAcquiredSources.push('forged')]){
   const mutant=structuredClone(bundle);change(mutant);cases.push({bundle:mutant,expected:'REFUSED'});
  }
 }
 const script='import json,sys\nfrom verify_joint_acquisition import verify_replan\nrows=json.load(sys.stdin)\nresults=[verify_replan(x["bundle"]) for x in rows]\nprint(json.dumps(results))\nsys.exit(0 if results==[x["expected"] for x in rows] else 1)';
 const proc=spawnSync('python3',['-c',script],{cwd:fileURLToPath(new URL('../reference/',import.meta.url)),input:JSON.stringify(cases),encoding:'utf8',timeout:30000,maxBuffer:1048576});assert.equal(proc.status,0,proc.stderr||proc.stdout||String(proc.error));
});

import {createJointAcquisitionHost} from '../joint-acquisition-host.mjs';
import {createDisclosureConsentInspector} from '../../sutra-consent/index.js';
import {createServer} from 'node:http';
import {generateKeyPairSync,createHash,sign} from 'node:crypto';
test('actual loopback signed observation host requires fresh exact approval, records failure, and replans distinct retry',async()=>{
 const f=await jointFixture();const p=JSON.parse(f.input.policyText);p.actions.push({...p.actions[0],id:'retry'});p.exposureBudget=3;
 f.input.policyText=JSON.stringify(p);f.input.policyPin=await casePin(f.input.policyText);f.joint.policyPin=f.input.policyPin;f.joint.readCostLower.push({id:'retry',lower:0});
 for(const row of f.joint.scenarios)row.outcomes.push({actionId:'retry',label:row.outcomes[0].label});
 const bundle=await jointRun(f),{result,...input}=bundle,keys=generateKeyPairSync('ed25519'),seen=[],intents=[];
 const pin=s=>'sha256:'+createHash('sha256').update(s).digest('hex');
 const server=createServer(async(req,res)=>{
  let body='';for await(const c of req)body+=c;const q=JSON.parse(body);seen.push(q.actionId);
  if(q.actionId==='first'){res.writeHead(503);return res.end();}
  const sourceText='high',bodyText=JSON.stringify({version:'sutra-authenticated-observation-body/v1',challenge:q.challenge,actionId:q.actionId,outcome:'high',sourceId:q.sourceId,sourceText,sourcePin:pin(sourceText),start:0,end:4}),bodyPin=pin(bodyText);
  const receipt={version:'sutra-authenticated-observation/v1',keyId:'sensor',bodyText,bodyPin,signature:sign(null,Buffer.from('SUTRA/authenticated-observation/v1\0sensor\0'+bodyPin),keys.privateKey).toString('base64url')};
  res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(receipt));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const endpoint='http://127.0.0.1:'+server.address().port+'/observe';
 try{
  let allowed=false;const inspector=createDisclosureConsentInspector({decide:i=>{intents.push(i);return allowed?'allow':'deny';}});
  const host=await createJointAcquisitionHost({input,routes:p.actions.map(a=>({actionId:a.id,endpoint})),trustedKeys:[{keyId:'sensor',publicKey:keys.publicKey.export({format:'pem',type:'spki'}).toString()}],consentInspector:inspector});
  const old=await host.prepareNext(),next=await host.prepareNext();assert.notEqual(old.planPin,next.planPin);assert.equal(next.plan.actionId,'first');
  await assert.rejects(host.executeNext({approvedPlanPin:old.planPin}),e=>e.code==='PLAN_PIN');
  assert.equal((await host.executeNext({approvedPlanPin:next.planPin})).status,'REFUSED_BEFORE_CONTACT');assert.deepEqual(seen,[]);assert.equal(host.snapshot().result.committedUpperCost,0);
  allowed=true;const first=await host.prepareNext(),failure=await host.executeNext({approvedPlanPin:first.planPin});
  assert.equal(failure.status,'FAILED_UNKNOWN');assert.equal(failure.snapshot.result.survivingScenarioIds.length,result.scenarioCount);assert.equal(failure.snapshot.result.committedUpperCost,2);assert.deepEqual(seen,['first']);
  await assert.rejects(host.executeNext({approvedPlanPin:first.planPin}),e=>e.code==='PLAN_PIN');
  const retry=await host.prepareNext();assert.notEqual(retry.plan.actionId,'first');assert.equal(seen.length,1);
  const observed=await host.executeNext({approvedPlanPin:retry.planPin});assert.equal(observed.status,'OBSERVED');assert.equal(observed.snapshot.receipts.length,1);
  const last=await host.prepareNext();assert.notEqual(last.plan.actionId,retry.plan.actionId);
  const final=await host.executeNext({approvedPlanPin:last.planPin});assert.equal(final.status,'OBSERVED');assert.equal(final.snapshot.result.remainingExposure,0);assert.equal(final.snapshot.result.committedUpperCost,5);
  assert.equal(final.snapshot.receipts.length,2);assert.equal(final.snapshot.ancestry.independentEvidenceCount,null);assert.deepEqual(final.snapshot.ancestry.pairs[0].overlap,['DECLARED_SOURCE_ID','EXACT_SOURCE_BYTES','SIGNER_KEY','HOST_OBSERVED_ENDPOINT']);assert.equal(final.snapshot.result.strategies[1].plan.decision,'choose_true');assert.equal(await host.prepareNext(),null);
  assert.equal(new Set(seen).size,3);assert.equal(intents.length,4);assert.equal(new Set(intents.map(i=>i.planPin)).size,4);
  assert.equal(final.snapshot.decisionAuthority,'NONE');
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
