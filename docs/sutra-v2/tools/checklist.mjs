import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export function auditChecklist(checklist, progress, roadmap, legacy) {
  const errors=[], tasks=new Map();
  const states={' ':'remainingTasks','~':'activeTasks','x':'completedSinceReset','!':'externalBlockers'};
  const counts={remainingTasks:0,activeTasks:0,completedSinceReset:0,externalBlockers:0};
  for(const line of checklist.split(/\r?\n/)){
    if(!line.startsWith('- [')) continue;
    const m=line.match(/^- \[([ ~x!])\] `(V2-[A-Z0-9]+(?:-[A-Z0-9]+)*[a-z]?)` (.+)$/);
    if(!m){errors.push('Malformed active checklist item: '+line);continue;}
    const [,marker,id]=m;
    if(tasks.has(id))errors.push('Duplicate task: '+id);
    tasks.set(id,marker);counts[states[marker]]++;
  }
  const active=progress.activeChecklist??{};
  const ids=[...tasks].filter(([,m])=>m==='~').map(([id])=>id);
  for(const [key,n] of Object.entries(counts))if(active[key]!==n)errors.push('Count mismatch: '+key);
  if(active.remainingIncludingActive!==counts.remainingTasks+counts.activeTasks)errors.push('Remaining total mismatch');
  if(ids.length>1||(ids[0]??null)!==(active.activeTask??null))errors.push('Invalid active cursor');
  const queue=progress.next;
  if(!Array.isArray(queue)||new Set(queue).size!==queue.length)errors.push('Invalid next queue');
  else {
    if(ids.length&&queue[0]!==ids[0])errors.push('Next must start with active task');
    for(const id of queue)if(![' ','~'].includes(tasks.get(id)))errors.push('Next task is not open: '+id);
  }
  for(const [id,m] of tasks)if(m==='x'&&!(progress.verified??[]).some(v=>v.id===id&&/^[a-f0-9]{40}$/.test(v.sourceRevision)&&typeof v.artifact==='string'&&v.artifact.length>0))errors.push('Closed item lacks source-bound evidence reference: '+id);
  for(const v of [active.path,progress.continuationPolicy?.activeChecklist,roadmap.activeChecklist,legacy.retirement?.active_checklist])if(v!=='docs/sutra-v2/CHECKLIST.md')errors.push('Active checklist reference mismatch');
  if(progress.session!==roadmap.session)errors.push('Current session mismatch');
  if(active.legacyV1PendingRetired!==379||active.legacyV1ActiveQueue!==false||legacy.retirement?.removed_pending_tasks!==379||legacy.retirement?.retired_by_user_direction!==true||legacy.retirement?.active_execution_queue!==false||legacy.current_task!==null||legacy.next_task!==null||!Array.isArray(legacy.ready_engineering_queue)||legacy.ready_engineering_queue.length!==0)errors.push('Legacy retirement/queue invariant violated');
  if(Object.keys(legacy.task_records??{}).length!==721)errors.push('Historical record count changed; reconcile retention explicitly');
  if(active.validationMergeAllowed!==false)errors.push('Validation branch cannot be a merge vehicle');
  const webIds=['V2-WEB-001','V2-WEB-002','V2-WEB-003','V2-WEB-004'];
  for(const id of webIds)if(!tasks.has(id))errors.push('Missing optional web task: '+id);
  const webOpen=webIds.filter(id=>[' ','~'].includes(tasks.get(id))).length;
  if(active.optionalRemainingTasks!==webOpen||active.foundationRemainingIncludingActive!==counts.remainingTasks+counts.activeTasks-webOpen)errors.push('Optional/foundation count mismatch');
  const webPolicy=progress.webAccess,roadWeb=roadmap.webAccess;
  for(const policy of [webPolicy,roadWeb]){
    if(!policy||policy.coreGateDependency!==false||policy.defaultEnabled!==false||policy.defaultRegistered!==false||policy.broadGateCredit!==false)errors.push('Optional web isolation violated');
    const ts=policy?.tasks;
    if(!Array.isArray(ts)||ts.length!==webIds.length||ts.some((t,i)=>t.id!==webIds[i]||!Array.isArray(t.dependencies)||t.dependencies.length!==(i?1:0)||(i>0&&t.dependencies[0]!==webIds[i-1])))errors.push('Optional web dependency contract violated');
  }
  if(JSON.stringify(webPolicy)!==JSON.stringify(roadWeb))errors.push('Web policy registers disagree');
  const core=[...(roadmap.phases??[]).flatMap(phase=>phase.requirements??[]),...(roadmap.productGates??[])];
  if(core.some(t=>Array.isArray(t.dependencies)&&t.dependencies.some(id=>webIds.includes(id))))errors.push('Core gate depends on optional web access');


  const curr=progress.currentReconciliation,parallel=progress.parallelWorkstreams,roadParallel=roadmap.parallelCandidateEvidence;
  if(curr?.session!==progress.session||parallel?.session!==progress.session||roadParallel?.session!==progress.session)errors.push('Current reconciliation session mismatch');
  if(parallel?.baseline!==curr?.centralSource)errors.push('Current reconciliation base mismatch');
  const childPins=xs=>Array.isArray(xs)?xs.map(x=>[x.pr,x.head??x.sourceRevision]):null;
  const live=childPins(curr?.children);
  if(!live||live.length!==10||live.some(([pr,sha],i)=>pr!==51+i||!(/^[a-f0-9]{40}$/).test(sha)))errors.push('Invalid current child pins');
  for(const pins of [childPins(parallel?.branches),childPins(roadParallel?.records),childPins(parallel?.combinedValidation?.children),childPins(roadParallel?.combinedValidation?.children)])if(JSON.stringify(pins)!==JSON.stringify(live))errors.push('Current child pins disagree');
  for(const v of [parallel?.combinedValidation,roadParallel?.combinedValidation])if(v?.head!==curr?.validation?.head||v?.parent!==curr?.validation?.centralSource||v?.state!=='validation-only-do-not-merge')errors.push('Validation-only current manifest mismatch');
  if(curr?.validation?.mergeAllowed!==false)errors.push('Current validation merge authority forbidden');
  if(roadmap.gateClosurePolicy?.authority!=='docs/sutra-v2/CHECKLIST.md'||roadmap.gateClosurePolicy?.livingKnowledgeGates!==21)errors.push('Living Knowledge closure authority mismatch');
  const lk=(roadmap.productGates??[]).filter(t=>t.id.startsWith('V2-LK'));
  if(lk.length!==21||lk.some(t=>!tasks.has(t.id)))errors.push('Living Knowledge acceptance register mismatch');
  if(progress.reuseFirstReconciliation?.historicalOnly!==true||roadmap.reuseFirstReconciliation?.historicalOnly!==true)errors.push('Historical queue not explicitly retired');
  const batch=progress.acceptanceBatch20261129;
  if(batch){
    const ids=batch.closureIds, receipts=(progress.verified??[]).filter(r=>r.acceptanceBatch===batch.id);
    const sha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
    const pos=n=>Number.isSafeInteger(n)&&n>0;
    if(batch.schema!=='sutra-candidate-acceptance-batch/v1'||batch.id!=='acceptance-20-20261129'||batch.pr!==72||batch.gateCount!==20||!sha(batch.verifiedSource)||!sha(batch.baselineSource)||!Array.isArray(ids)||ids.length!==20||new Set(ids).size!==20||ids.some(id=>tasks.get(id)!=='x'))errors.push('Invalid twenty-gate acceptance batch');
    const runs=Array.isArray(batch.workflowRuns)?batch.workflowRuns:[];
    if(runs.length!==8||new Set(runs.map(w=>w?.id)).size!==8||runs.some(w=>!pos(w?.id)||w.conclusion!=='success'||typeof w.name!=='string'))errors.push('Invalid batch workflow receipts');
    if(!batch.before||!batch.after||batch.after.completed-batch.before.completed!==20||batch.before.openIncludingActive-batch.after.openIncludingActive!==20||batch.before.externalBlockers!==batch.after.externalBlockers)errors.push('Invalid batch count delta');
    const runIds=new Set(runs.map(w=>w?.id));
    if(batch.receiptCount!==receipts.length||new Set(receipts.map(r=>r.id)).size!==20||!Array.isArray(ids)||receipts.some(r=>!ids.includes(r.id)||r.sourceRevision!==batch.verifiedSource||!runIds.has(r.run)||!pos(r.job)||r.artifact!==('https://github.com/aprashnasuraj2-dev/videoj/actions/runs/'+r.run+'/job/'+r.job)||typeof r.description!=='string'||r.description.length<30||!Array.isArray(r.verificationSteps)||!r.verificationSteps.length||new Set(r.verificationSteps).size!==r.verificationSteps.length||r.verificationSteps.some(s=>typeof s!=='string'||!s.trim())))errors.push('Unbound twenty-gate batch acceptance receipt');
  }
  return {counts,activeTask:active.activeTask,errors};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..');
  const read=n=>fs.readFileSync(path.join(root,n),'utf8');
  const report=auditChecklist(read('docs/sutra-v2/CHECKLIST.md'),JSON.parse(read('docs/sutra-v2/progress.json')),JSON.parse(read('docs/sutra-v2/roadmap.json')),JSON.parse(read('docs/sutra/progress.json')));
  console.log(JSON.stringify(report,null,2));process.exitCode=report.errors.length?1:0;
}

/** Candidate evidence reconciliation, not gate closure or a remote CI attestation. */
export function auditPhase2TargetAudit(register,checklist,readSource,progress){
  const errors=[],a=register?.targetAudit;
  if(!a||a.schema!=='sutra-phase2-target-audit/v1'||a.targetCount!==50||a.canonicalClosures!==0||!Array.isArray(a.rows)||a.rows.length!==50||!Array.isArray(register.items))return ['Invalid target audit envelope'];
  const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x),id=x=>typeof x==='string'&&/^V2-[A-Z0-9-]+$/.test(x);
  if(!sha(a.baseline)||!sha(a.latestVerifiedSource)||!sha(a.currentCandidate)||typeof a.qualification!=='string'||!a.qualification.includes('not inherited'))errors.push('Invalid target revision boundary');
  const active=new Map(checklist.split(/\r?\n/).map(l=>l.match(/^- \[([ ~x!])\] `(V2-[A-Z0-9-]+[a-z]?)` /)).filter(Boolean).map(m=>[m[2],m[1]]));
  const sources=a.acceptanceSources;
  const positive=x=>Number.isSafeInteger(x)&&x>0;
  if(!sources||typeof sources!=='object'||Array.isArray(sources)||!Object.hasOwn(sources,a.latestVerifiedSource))errors.push('Missing exact acceptance sources');
  else for(const [revision,entry] of Object.entries(sources)){
    if(!sha(revision)||!Array.isArray(entry?.successfulRuns)||entry.successfulRuns.length!==16||new Set(entry.successfulRuns).size!==16||entry.successfulRuns.some(x=>!positive(x))||!Array.isArray(entry.jobs)||!entry.jobs.length||new Set(entry.jobs.map(j=>j?.job)).size!==entry.jobs.length||entry.jobs.some(j=>!positive(j?.job)||!entry.successfulRuns.includes(j?.run)||j.conclusion!=='success'))errors.push('Invalid exact acceptance source: '+revision);
  }
  const promotions=new Map();
  if(!Array.isArray(a.promotions)||!Number.isInteger(a.candidateClosures)||a.candidateClosures!==a.promotions.length||a.candidateClosures<0||a.candidateClosures>50)errors.push('Invalid candidate promotion count');
  else for(const p of a.promotions){
    if(!id(p?.id)||promotions.has(p.id)||!sha(p.sourceRevision)||!sources?.[p.sourceRevision]?.jobs?.some(j=>j.run===p.run&&j.job===p.job&&j.conclusion==='success')||!Number.isSafeInteger(p.run)||p.run<1||!Number.isSafeInteger(p.job)||p.job<1||p.artifact!==`https://github.com/aprashnasuraj2-dev/videoj/actions/runs/${p.run}/job/${p.job}`||typeof p.description!=='string'||p.description.length<40||!a.rows.some(r=>r.id===p.id)||!progress?.verified?.some(e=>e.id===p.id&&e.sourceRevision===p.sourceRevision&&e.artifact===p.artifact))errors.push('Invalid source-bound candidate promotion: '+p?.id);
    else promotions.set(p.id,p);
  }
  const humanDependentIds=new Set(['V2-VER-004','V2-CF-007','V2-UX-010','V2-LK11-IMPACT-REPORT']);
  const seen=new Set(),groups={ORCH:0,ACQ:0,VER:0,CF:0,SEC:0,UX:0,LK:0};
  for(const row of a.rows){
    const group=typeof row?.id==='string'?row.id.split('-')[1].replace(/^LK\d+$/,'LK'):'';
    const hasBlocker=Object.hasOwn(row??{},'blocker'),b=row?.blocker;
    const humanBlocked=hasBlocker&&!promotions.has(row.id)&&humanDependentIds.has(row.id)&&b?.kind==='HUMAN_ACCEPTANCE'&&['ownerRole','reason','requiredEvidence'].every(k=>typeof b[k]==='string'&&b[k].length>=40);
    if(hasBlocker&&!humanBlocked)errors.push('Invalid human acceptance blocker: '+row?.id);
    if(!id(row?.id)||seen.has(row.id)||!(promotions.has(row.id)?active.get(row.id)==='x':humanBlocked?active.get(row.id)==='!':[' ','~'].includes(active.get(row.id)))||!Object.hasOwn(groups,group)||!register.items.some(x=>x.id===row.id))errors.push('Invalid/duplicate/open target: '+row?.id);
    else{seen.add(row.id);groups[group]++;}
    if(row?.reviewState!==(promotions.has(row.id)?'CANDIDATE_ACCEPTANCE_VERIFIED':humanBlocked?'HUMAN_ACCEPTANCE_BLOCKED':'SCOPED_EVIDENCE_RECONCILED')||typeof row.observation!=='string'||row.observation.length<40||typeof row.missingAcceptance!=='string'||row.missingAcceptance.length<20||!Array.isArray(row.changedInSession)||row.changedInSession.some(x=>!sha(x)))errors.push('Invalid target scope: '+row?.id);
    if(!Array.isArray(row?.evidence)||!row.evidence.length){errors.push('Missing evidence: '+row?.id);continue;}
    for(const e of row.evidence){
      const j=a.jobs?.[e.job];
      if(!j||j.sourceRevision!==a.baseline||j.conclusion!=='success'||!Number.isSafeInteger(j.run)||j.run<1||!Number.isSafeInteger(j.job)||j.job<1)errors.push('Unbound job: '+row.id);
      if(typeof e.step!=='string'||!e.step.length||typeof e.path!=='string'||!(/^(packages\/|apps\/|\.github\/workflows\/)/.test(e.path))||e.path.includes('..')||typeof e.anchor!=='string'||e.anchor.length<10){errors.push('Invalid source reference: '+row.id);continue;}
      if(typeof readSource==='function')try{if(!readSource(e.path).includes(e.anchor))errors.push('Source anchor missing: '+row.id+' '+e.path);}catch{errors.push('Source unreadable: '+row.id+' '+e.path);}
    }
  }
  if(JSON.stringify(groups)!==JSON.stringify({ORCH:6,ACQ:10,VER:7,CF:8,SEC:8,UX:7,LK:4}))errors.push('Target workstream counts drifted');
  return errors;
}
