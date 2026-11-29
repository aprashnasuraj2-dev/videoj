import test from 'node:test';import assert from 'node:assert/strict';
import {runPublicResearchJourney,guidedPublicResearchCase} from '../examples/public-research-journeys.mjs';
import {reviewCausalAssumptions} from '../causal-assumption-review.js';
import {casePin} from '../pinned-investigation.js';
for(const domain of ['general_research','medical_research'])test(domain+' public facts, scoped interpretation, withdrawal, portable replay and learner feedback',async()=>{
 const r=await runPublicResearchJourney(domain),states=v=>{const byId=new Map(v.report.investigation.candidates.map(c=>[c.id,c.computation?.status]));return (domain==='general_research'?['resident_view','apportionment_view']:['overall_view','subgroup_view']).map(id=>byId.get(id));};
 assert.deepEqual(states(r.initial),r.expected);assert.deepEqual(states(r.child),[r.expected[0],'BLOCKED_MISSING_INPUT']);assert.equal(r.portableReplayMatched,true);assert.equal(r.feedback.feedback,'MATCHES_REPLAY');
 assert.equal(r.sourceReview.state,'SOURCE_REVIEW_INCOMPLETE');assert.equal(r.clinicalAuthority,'NONE');assert.equal(r.decisionAuthority,'NONE');assert.ok(r.sourceReview.lineageGroups.some(g=>g.sourceIds.length===2));
});
test('causal assumption source references bind exact admitted evidence; randomized design alone grants no authority',async()=>{
 const r=await runPublicResearchJourney('medical_research'),w=JSON.parse(r.initial.versionText),c=JSON.parse(w.contractText);
 const names=['consistency','exchangeability','positivity','interference','temporalOrdering','measurement','missingness','transportability'];
 const p={version:1,contractPin:w.contractPin,design:'randomized',estimand:'Historical reported aggregate contrast',exposure:'Trial allocation A',comparator:'Trial allocation B',outcome:'Reported aggregate mortality',population:'Study population only',timeHorizon:'28 days',identificationStrategy:'Review historical randomized design; no new causal conclusion',obligations:Object.fromEntries(names.map(k=>[k,{status:'UNKNOWN',reason:'Requires full study-method review',sourceRefs:[]}]))};
 async function run(){const profileText=JSON.stringify(p);return reviewCausalAssumptions({contractText:w.contractText,contractPin:w.contractPin,profileText,profilePin:await casePin(profileText)});}
 const review=await run();assert.equal(review.pending.length,8);assert.equal(review.causalAuthority,'NONE');p.obligations.exchangeability={status:'SUPPORTED',reason:'Declared design review',sourceRefs:[{sourceId:c.sources[0].id,digest:'sha256:'+'0'.repeat(64)}]};await assert.rejects(run(),/CAUSAL_PROFILE_SOURCE/);
});

for(const domain of ['finance','engineering'])test(domain+' actual multi-document scoped revision and withdrawal',async()=>{
 const initial=await guidedPublicResearchCase(domain,false),revised=await guidedPublicResearchCase(domain,true);
 assert.equal(initial.draft.sources.length,domain==='finance'?2:3);
 assert.ok(initial.sourceManifest.filter(x=>x.url).length>=2);
 assert.deepEqual(initial.expected,['CONDITIONALLY_SATISFIED','CONDITIONALLY_SATISFIED']);
 assert.deepEqual(revised.expected,['CONDITIONALLY_SATISFIED','CONDITIONALLY_REFUTED']);
 const r=await runPublicResearchJourney(domain),byId=v=>Object.fromEntries(v.report.investigation.candidates.map(c=>[c.id,c.computation.status]));
 const key=domain==='finance'?'income_view':'observed_view',other=domain==='finance'?'sales_view':'plan_view';
 assert.equal(byId(r.initial)[key],'CONDITIONALLY_REFUTED');assert.equal(byId(r.child)[key],'BLOCKED_MISSING_INPUT');assert.equal(byId(r.child)[other],'CONDITIONALLY_SATISFIED');
 assert.equal(r.portableReplayMatched,true);assert.equal(r.sourceReview.state,'SOURCE_REVIEW_INCOMPLETE');assert.equal(r.professionalAuthority,'NONE');
});
