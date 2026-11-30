import test from 'node:test';
import assert from 'node:assert/strict';
import {publicResearchVersion} from '../examples/public-research-journeys.mjs';
import {replayPortableKnowledge,challengePortableKnowledge,previewPortableRevision,forkPortableKnowledge,PORTABLE_INVESTIGATION_PROFILE} from '../portable-knowledge-operation.js';

const artifact=(domain,v,change)=>({profile:PORTABLE_INVESTIGATION_PROFILE,domain,title:domain+' public investigation',versionText:v.versionText,versionDigest:v.digest,qualification:'Reviewed public numerical transcription fixture; not source truth.',...(change?{change}:{})});
test('finance portable investigation replays and challenge finds or exhaustively reports distinguishing search',async()=>{
 const base=await publicResearchVersion('finance',false),a=artifact('finance',base);
 const replay=await replayPortableKnowledge(a);assert.equal(replay.versionDigest,base.digest);assert.equal(replay.candidates.length,2);
 const challenge=await challengePortableKnowledge(a,{maxScenarios:8});
 assert.ok(['DISTINGUISHING_SCENARIO_FOUND','NO_WITNESS_IN_SEARCHED_SCENARIOS','NO_ELIGIBLE_BINDING'].includes(challenge.status));
 assert.equal(challenge.decisionAuthority,'NONE');assert.ok(challenge.ancestry.cohorts.length>=1);
});
test('published finance child produces dependency-aware revision impact without mutating parent',async()=>{
 const base=await publicResearchVersion('finance',false),child=await publicResearchVersion('finance',true,base.digest);
 const impact=await previewPortableRevision(artifact('finance',base),artifact('finance',child,'Use reported net income instead of operating income.'));
 assert.equal(impact.parentDigest,base.digest);assert.equal(impact.childDigest,child.digest);assert.equal(impact.decisionAuthority,'NONE');
 assert.ok(impact.candidates.some(x=>x.before!==x.after||x.annotationChanged||x.proposalChanged||x.dependencyAffected));
});
test('engineering revision changes the admitted observation path and remains exact-parent bound',async()=>{
 const base=await publicResearchVersion('engineering',false),child=await publicResearchVersion('engineering',true,base.digest);
 const impact=await previewPortableRevision(artifact('engineering',base),artifact('engineering',child,'Replace planning proxy with later reported additions.'));
 assert.equal(impact.triage.after,'DIVERGENT_CONDITIONAL_OUTCOMES');assert.ok(impact.nextReview.length>=1);
 const wrong=await publicResearchVersion('finance',true,base.digest);
 await assert.rejects(()=>previewPortableRevision(artifact('engineering',base),artifact('finance',wrong)),/PORTABLE_KNOWLEDGE_DOMAIN/);
});

test('portable fork seals a distinct exact-parent child and replays without changing admitted outcomes',async()=>{
 const base=await publicResearchVersion('finance',false),parent=artifact('finance',base);
 const before=JSON.stringify(parent),fork=await forkPortableKnowledge(parent);
 assert.equal(JSON.stringify(parent),before);
 assert.equal(fork.parentDigest,base.digest);
 assert.notEqual(fork.childDigest,base.digest);
 const child=await replayPortableKnowledge(fork.artifact),original=await replayPortableKnowledge(parent);
 assert.equal(child.previousDigest,base.digest);
 assert.deepEqual(child.candidates,original.candidates);
 // Independently replayed wire data must be structurally equal, not the same JS reference.
 assert.notEqual(child.triage,original.triage);
 assert.deepEqual(child.triage,original.triage);
 assert.equal(fork.decisionAuthority,'NONE');
 await assert.rejects(()=>forkPortableKnowledge({...parent,versionDigest:'sha256:'+'0'.repeat(64)}),/PORTABLE_KNOWLEDGE_PIN/);
 await assert.rejects(()=>forkPortableKnowledge({...parent,profile:'sutra-portable-investigation/v1'}),/PORTABLE_KNOWLEDGE_IDENTITY/);
});
