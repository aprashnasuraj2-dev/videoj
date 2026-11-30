import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {validateEvidencePromotion,promoteEvidence,appendEvidenceEvent,evidenceHistoryDigest,EVIDENCE_HISTORY_GENESIS} from '../release-evidence-promotion.mjs';
function input(){
 const sourceSha='a'.repeat(40),bytes=new TextEncoder().encode('zip fixture'),artifactDigest='sha256:'+createHash('sha256').update(bytes).digest('hex');
 return {sourceSha,workflowName:'CI',jobName:'test',artifactName:'receipt',run:{head_sha:sourceSha,id:1,name:'CI',status:'completed',conclusion:'success'},job:{head_sha:sourceSha,id:2,run_id:1,name:'test',status:'completed',conclusion:'success'},artifact:{id:3,name:'receipt',expired:false,workflow_run:{id:1,head_sha:sourceSha},digest:artifactDigest},bytes,manifest:{sourceSha,runId:1,jobId:2,artifactId:3,artifactDigest}};
}
test('wrong commit, job, expired artifact and altered bytes cannot promote',()=>{
 const x=input();assert.equal(validateEvidencePromotion(x).eligible,true);
 for(const mutate of [v=>v.run.head_sha='b'.repeat(40),v=>v.job.id=4,v=>v.artifact.expired=true,v=>v.bytes[0]^=1]){
  const v=input();mutate(v);assert.equal(validateEvidencePromotion(v).eligible,false);
 }
});
test('failed run remains in retained history after successful retry',()=>{
 const x=input();x.job.conclusion='failure';const a=promoteEvidence([],EVIDENCE_HISTORY_GENESIS,'test',x);
 const b=promoteEvidence(a.events,a.digest,'test',input());assert.deepEqual(b.events.map(e=>e.state),['FAILED','PROMOTED']);
 assert.equal(evidenceHistoryDigest(b.events),b.digest);
 assert.throws(()=>promoteEvidence([],a.digest,'test',input()),/EVIDENCE_HISTORY_PREFIX/);
 assert.throws(()=>appendEvidenceEvent([],EVIDENCE_HISTORY_GENESIS,{state:'PROMOTED'}),/EVIDENCE_PROMOTION_GATE_REQUIRED/);
 const altered=structuredClone(a.events);altered[0].reason='rewritten';assert.throws(()=>promoteEvidence(altered,a.digest,'test',input()),/EVIDENCE_HISTORY_PREFIX/);
});