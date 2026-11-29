// Structural promotion gate. Run/job/artifact metadata must be collected through
// an authenticated GitHub API; untrusted declarations are not attestation.
import {createHash} from 'node:crypto';
const sha=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x);
const digest=x=>typeof x==='string'&&/^sha256:[0-9a-f]{64}$/.test(x);
const id=x=>Number.isSafeInteger(x)&&x>0;
const nonempty=x=>typeof x==='string'&&x.trim().length>0&&x.length<=256;
const hash=x=>'sha256:'+createHash('sha256').update(x).digest('hex');
const GENESIS=hash('sutra-release-evidence-history/v1');
const states=new Set(['FAILED','REFUSED','UNKNOWN','PROMOTED']);
export function evidenceHistoryDigest(events){
 if(!Array.isArray(events)||events.length>100000)throw TypeError('EVIDENCE_HISTORY');
 let prev=GENESIS;for(const [i,event] of events.entries()){
  if(!event||event.sequence!==i+1||event.previousDigest!==prev||!states.has(event.state)||!sha(event.sourceSha)||!nonempty(event.gate)||!nonempty(event.reason)||!Array.isArray(event.artifactDigests)||event.artifactDigests.some(d=>!digest(d)))throw TypeError('EVIDENCE_EVENT');
  const row={sequence:event.sequence,previousDigest:event.previousDigest,state:event.state,sourceSha:event.sourceSha,gate:event.gate,reason:event.reason,artifactDigests:event.artifactDigests};
  if(Object.keys(event).length!==Object.keys(row).length)throw TypeError('EVIDENCE_EVENT_FIELDS');
  prev=hash(JSON.stringify(row));
 }
 return prev;
}
function append(history,retainedDigest,event){
 if(evidenceHistoryDigest(history)!==retainedDigest)throw Error('EVIDENCE_HISTORY_PREFIX');
 const row={sequence:history.length+1,previousDigest:retainedDigest,state:event.state,sourceSha:event.sourceSha,gate:event.gate,reason:event.reason,artifactDigests:[...event.artifactDigests]};
 const next=[...history,row];return {events:next,digest:evidenceHistoryDigest(next)};
}
export function validateEvidencePromotion({sourceSha,workflowName,jobName,artifactName,run,job,artifact,bytes,manifest}={}){
 if(!sha(sourceSha)||![workflowName,jobName,artifactName].every(nonempty)||!run||!job||!artifact||!manifest||!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>100_000_000)throw TypeError('EVIDENCE_PROMOTION_INPUT');
 const failures=[];
 if(run.head_sha!==sourceSha||run.name!==workflowName||!id(run.id)||run.status!=='completed'||run.conclusion!=='success')failures.push('RUN_NOT_EXACT_SUCCESS');
 if(job.head_sha!==sourceSha||job.name!==jobName||job.run_id!==run.id||!id(job.id)||job.status!=='completed'||job.conclusion!=='success')failures.push('JOB_NOT_EXACT_SUCCESS');
 const artifactDigest=hash(bytes);
 if(artifact.name!==artifactName||!id(artifact.id)||artifact.expired!==false||artifact.workflow_run?.id!==run.id||artifact.workflow_run?.head_sha!==sourceSha||artifact.digest!==artifactDigest)failures.push('ARTIFACT_NOT_EXACT');
 if(manifest.sourceSha!==sourceSha||manifest.runId!==run.id||manifest.jobId!==job.id||manifest.artifactId!==artifact.id||manifest.artifactDigest!==artifactDigest)failures.push('MANIFEST_NOT_EXACT');
 return {schema:'sutra-evidence-promotion/v1',sourceSha,workflowName,jobName,artifactName,artifactDigest,eligible:failures.length===0,failures,authority:'STRUCTURAL_ONLY_AUTHENTICATED_METADATA_REQUIRED'};
}
export function appendEvidenceEvent(history,retainedDigest,event){
 if(event?.state==='PROMOTED')throw Error('EVIDENCE_PROMOTION_GATE_REQUIRED');
 return append(history,retainedDigest,event);
}
export function promoteEvidence(history,retainedDigest,gate,input){
 const validation=validateEvidencePromotion(input);
 return append(history,retainedDigest,{state:validation.eligible?'PROMOTED':'FAILED',sourceSha:input.sourceSha,gate,reason:validation.eligible?'EXACT_STRUCTURAL_MATCH':validation.failures.join(','),artifactDigests:[validation.artifactDigest]});
}
export {GENESIS as EVIDENCE_HISTORY_GENESIS};
