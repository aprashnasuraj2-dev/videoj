// Audits new, job-linked evidence against authenticated metadata; never
// promotes legacy unverified artifact references or turns CI into release authority.
import {createHash} from 'node:crypto';
const sha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const stable=x=>x===null||typeof x!=='object'?x:Array.isArray(x)?x.map(stable):Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])]));
const signature=x=>createHash('sha256').update(JSON.stringify(stable(x))).digest('hex');
const state=(r,id)=>r?.id===id;
export function inspectEvidenceDelta(base,current){
 if(!base||!current||!Array.isArray(base.verified)||!Array.isArray(current.verified)||!Array.isArray(base.failureHistory)||!Array.isArray(current.failureHistory))throw Error('EVIDENCE_DELTA_SCHEMA');
 const errors=[];
 for(const key of ['verified','failureHistory']){
  if(current[key].length<base[key].length||base[key].some((x,i)=>signature(x)!==signature(current[key][i])))errors.push(key.toUpperCase()+'_PREFIX_CHANGED');
 }
 const added=current.verified.slice(base.verified.length),seen=new Set(base.verified.map(signature));
 for(const row of added){
  const sig=signature(row);if(seen.has(sig))errors.push('DUPLICATE_RECEIPT:'+row?.id);seen.add(sig);
  if(!/^V2-[A-Z0-9-]+[a-z]?$/.test(row?.id??'')||!sha(row.sourceRevision)||!positive(row.run)||!positive(row.job)||row.artifact!==`https://github.com/aprashnasuraj2-dev/videoj/actions/runs/${row.run}/job/${row.job}`||typeof row.description!=='string'||row.description.length<30)errors.push('UNBOUND_NEW_RECEIPT:'+row?.id);
 }
 return {errors,added,addedFailures:current.failureHistory.slice(base.failureHistory.length)};
}
export function checkExactJob(row,run,job){
 const errors=[];
 if(!state(run,row.run)||run.head_sha!==row.sourceRevision||run.status!=='completed'||run.conclusion!=='success')errors.push('RUN_NOT_EXACT_SUCCESS');
 if(!state(job,row.job)||job.run_id!==row.run||job.head_sha!==row.sourceRevision||job.status!=='completed'||job.conclusion!=='success')errors.push('JOB_NOT_EXACT_SUCCESS');
 if(Number.isSafeInteger(run?.run_attempt)&&Number.isSafeInteger(job?.run_attempt)&&run.run_attempt!==job.run_attempt)errors.push('ATTEMPT_MISMATCH');
 if(row.verificationSteps!==undefined){if(!Array.isArray(row.verificationSteps)||!row.verificationSteps.length||row.verificationSteps.length>16||new Set(row.verificationSteps).size!==row.verificationSteps.length||row.verificationSteps.some(name=>typeof name!=='string'||!name.trim()||!job?.steps?.some(s=>s.name===name&&s.conclusion==='success')))errors.push('REQUIRED_VERIFICATION_STEP_MISSING');}
 if(!Array.isArray(job?.steps)||!job.steps.some(s=>s.name==='Assert exact candidate revision'&&s.conclusion==='success')&&!job.steps.some(s=>s.name==='Assert exact semantic candidate revision'&&s.conclusion==='success'))errors.push('EXACT_CHECKOUT_STEP_MISSING');
 return errors;
}
export async function verifyEvidenceDelta(base,current,load){
 const local=inspectEvidenceDelta(base,current),results=[];
 if(local.errors.length)return {...local,results,eligible:false};
 const runs=new Map(),jobs=new Map();
 for(const row of local.added){
  if(!runs.has(row.run))runs.set(row.run,await load('run',row.run));
  if(!jobs.has(row.job))jobs.set(row.job,await load('job',row.job));
  const errors=checkExactJob(row,runs.get(row.run),jobs.get(row.job));results.push({id:row.id,sourceRevision:row.sourceRevision,run:row.run,job:row.job,errors});
 }
 return {schema:'sutra-evidence-delta/v1',addedReceipts:local.added.length,addedFailures:local.addedFailures.length,results,errors:results.flatMap(x=>x.errors.map(e=>x.id+':'+e)),eligible:results.every(x=>!x.errors.length),qualification:'Job-linked history only. Artifact content promotion still requires the separate exact artifact digest gate. No external release acceptance.'};
}
