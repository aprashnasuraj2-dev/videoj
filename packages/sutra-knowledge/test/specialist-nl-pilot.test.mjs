import test from 'node:test';import assert from 'node:assert/strict';
import {runNaturalLanguageSpecialistPilot,specialistNaturalLanguageCases,evaluateNaturalLanguageCase} from '../evaluation/specialist-nl-pilot.mjs';
test('source-derived candidate programs distinguish finance metrics and engineering periods',async()=>{
 const r=await runNaturalLanguageSpecialistPilot();assert.equal(r.results.length,2);
 for(const row of r.results){assert.equal(row.full,'ABSTAIN');assert.equal(row.decisionAuthority,'NONE');assert.ok(row.outcomes.some(x=>x.status==='CONDITIONALLY_SATISFIED'));assert.ok(row.outcomes.some(x=>x.status==='CONDITIONALLY_REFUTED'));}
 assert.equal(r.paired.full.correct,2);
});
test('question changes determine program and no gold program is an input',async()=>{
 const [,c]=await specialistNaturalLanguageCases();
 const r=await evaluateNaturalLanguageCase({...c,question:'Is forecast greater than threshold?',aliases:[{alias:'forecast',bindingIds:['forecast']},{alias:'threshold',bindingIds:['limit']}]});
 assert.equal(r.full,'CONDITIONALLY_SATISFIED');assert.equal(r.candidateCount,1);
 const q=await evaluateNaturalLanguageCase({...c,question:'Is reported greater than threshold?',aliases:[{alias:'reported',bindingIds:['reported']},{alias:'threshold',bindingIds:['limit']}]});
 assert.equal(q.full,'CONDITIONALLY_REFUTED');
});