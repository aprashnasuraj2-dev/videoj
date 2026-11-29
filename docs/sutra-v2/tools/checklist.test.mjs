import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {auditChecklist,auditPhase2TargetAudit} from './checklist.mjs';
const read=n=>fs.readFileSync(new URL(n,import.meta.url),'utf8');
const fixture=()=>[read('../CHECKLIST.md'),JSON.parse(read('../progress.json')),JSON.parse(read('../roadmap.json')),JSON.parse(read('../../sutra/progress.json'))];
test('live checklist and machine queues reconcile',()=>assert.deepEqual(auditChecklist(...fixture()).errors,[]));
test('duplicate checklist ID fails',()=>{const f=fixture();f[0]+='\n'+f[0].split('\n').find(l=>l.startsWith('- [')&&l.includes('`V2-'));assert.ok(auditChecklist(...f).errors.some(e=>e.includes('Duplicate task')));});
test('count, legacy fallback, stale session and validation merge mutation fail',()=>{for(const mutate of [f=>f[1].activeChecklist.remainingTasks++,f=>f[3].next_task='SUTRA-P001-01',f=>f[2].session='stale-session',f=>f[1].activeChecklist.validationMergeAllowed=true,f=>f[1].next.push('SUTRA-P001-01')]){const f=fixture();mutate(f);assert.ok(auditChecklist(...f).errors.length);}});
test('closed item without evidence fails',()=>{const f=fixture();f[1].verified=[];assert.ok(auditChecklist(...f).errors.some(e=>e.includes('lacks source-bound evidence')));});
test('stable lowercase historical suffixes accepted, malformed IDs refused',()=>{const f=fixture();for(const id of ['V2-F11b','V2-F12d'])assert.ok(f[0].includes('`'+id+'`'));assert.deepEqual(auditChecklist(...f).errors,[]);for(const id of ['V2-f11b','V2-F11bb','V2--F11b','V2-F11b-']){const g=fixture();g[0]=g[0].replace('`V2-F11b`','`'+id+'`');assert.ok(auditChecklist(...g).errors.some(e=>e.includes('Malformed active checklist item')));}});
test('optional web remains independent, disabled and unregistered',()=>{for(const mutate of [f=>f[1].webAccess.defaultEnabled=true,f=>f[2].webAccess.defaultRegistered=true,f=>f[1].webAccess.tasks[0].dependencies.push('V2-P02-RUNTIME'),f=>f[2].productGates[0].dependencies.push('V2-WEB-004'),f=>f[1].activeChecklist.foundationRemainingIncludingActive++,f=>f[2].webAccess.coreGateDependency=true]){const f=fixture();mutate(f);assert.ok(auditChecklist(...f).errors.some(e=>/web|Optional|foundation/i.test(e)));}});
test('current reconciliation and validation-only pins cannot drift',()=>{for(const mutate of [f=>f[1].parallelWorkstreams.branches[7].head='0'.repeat(40),f=>f[2].parallelCandidateEvidence.records[0].sourceRevision='0'.repeat(40),f=>f[1].parallelWorkstreams.session='stale',f=>f[2].parallelCandidateEvidence.combinedValidation.head='0'.repeat(40),f=>f[1].currentReconciliation.validation.mergeAllowed=true,f=>f[2].gateClosurePolicy.authority='docs/sutra/CHECKLIST.md',f=>f[1].reuseFirstReconciliation.historicalOnly=false]){const f=fixture();mutate(f);assert.ok(auditChecklist(...f).errors.length);}});

const targetFixture=()=>JSON.parse(read('../phase2-reconciliation.json'));
test('phase 2 target audit traces exactly fifty originally open requirements to scoped baseline evidence and live source anchors',()=>{
 const register=targetFixture(),source=p=>read('../../../'+p);
 assert.deepEqual(auditPhase2TargetAudit(register,read('../CHECKLIST.md'),source,fixture()[1]),[]);
});
test('target audit rejects duplicate IDs, false closure, missing job, altered source revision, missing source anchor and group drift',()=>{
 for(const edit of [a=>a.canonicalClosures=50,a=>a.rows[1].id=a.rows[0].id,a=>a.rows[0].reviewState='COMPLETE',a=>a.candidateClosures=50,a=>a.promotions[0].sourceRevision='0'.repeat(40),a=>a.promotions[0].artifact='https://invalid.test/',a=>a.rows[0].evidence[0].job='missing',a=>a.jobs.knowledge.sourceRevision='0'.repeat(40),a=>a.rows[0].evidence[0].anchor='fabricated source anchor',a=>a.rows.pop()]){
  const register=targetFixture();edit(register.targetAudit);
  assert.ok(auditPhase2TargetAudit(register,read('../CHECKLIST.md'),p=>read('../../../'+p),fixture()[1]).length);
 }
});

test('historical acceptance pins remain valid but unrelated or fabricated acceptance source/job associations refuse',()=>{
 for(const edit of [a=>delete a.acceptanceSources[a.latestVerifiedSource],a=>a.acceptanceSources[a.latestVerifiedSource].successfulRuns[0]=a.acceptanceSources[a.latestVerifiedSource].successfulRuns[1],a=>a.acceptanceSources[a.latestVerifiedSource].jobs[0].run=1,a=>a.acceptanceSources[a.latestVerifiedSource].jobs[0].conclusion='failure',a=>a.promotions.at(-1).job=1,a=>a.promotions.at(-1).sourceRevision=a.promotions[0].sourceRevision]){const z=targetFixture();edit(z.targetAudit);assert.ok(auditPhase2TargetAudit(z,read('../CHECKLIST.md'),p=>read('../../../'+p),fixture()[1]).length);}
});

test('human-dependent targets can be explicitly blocked without acceptance credit; fabricated engineering blockers refuse',()=>{
 const register=targetFixture(),checklist=read('../CHECKLIST.md'),source=p=>read('../../../'+p),progress=fixture()[1],row=register.targetAudit.rows.find(r=>r.id==='V2-CF-007');
 row.blocker={kind:'HUMAN_ACCEPTANCE',ownerRole:'Independent consenting human reviewers and adjudicators',reason:'Actual human time and residual error cannot be generated by a scripted or same-project numerical oracle.',requiredEvidence:'Retained consenting human timings, errors and adjudication under the prescribed matched review protocol.'};row.reviewState='HUMAN_ACCEPTANCE_BLOCKED';const blocked=checklist.replace('- [ ] `V2-CF-007`','- [!] `V2-CF-007`');
 assert.deepEqual(auditPhase2TargetAudit(register,blocked,source,progress),[]);assert.equal(register.targetAudit.candidateClosures,targetFixture().targetAudit.candidateClosures);
 for(const mutate of [r=>r.targetAudit.rows.find(x=>x.id==='V2-CF-007').blocker.reason='missing',r=>{const x=r.targetAudit.rows.find(x=>x.id==='V2-ORCH-003');x.blocker=row.blocker;x.reviewState='HUMAN_ACCEPTANCE_BLOCKED';},r=>r.targetAudit.rows.find(x=>x.id==='V2-CF-007').reviewState='CANDIDATE_ACCEPTANCE_VERIFIED']){const r=structuredClone(register);mutate(r);assert.ok(auditPhase2TargetAudit(r,blocked,source,progress).length);}
});

test('twenty-gate candidate batch is atomic, exact-source and named-step bound',()=>{
 const f=fixture(),b=f[1].acceptanceBatch20261129;assert.equal(b.gateCount,20);assert.equal(new Set(b.closureIds).size,20);assert.deepEqual(auditChecklist(...f).errors,[]);
 for(const mutate of [g=>g[1].acceptanceBatch20261129.closureIds.pop(),g=>g[1].acceptanceBatch20261129.workflowRuns[0].conclusion='failure',g=>g[1].verified.find(r=>r.acceptanceBatch===b.id).verificationSteps=[],g=>g[1].verified.find(r=>r.acceptanceBatch===b.id).sourceRevision='0'.repeat(40),g=>g[1].acceptanceBatch20261129.after.completed--]){const g=fixture();mutate(g);assert.ok(auditChecklist(...g).errors.some(e=>/batch/i.test(e)));}
});
