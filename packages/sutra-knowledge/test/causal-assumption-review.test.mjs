import test from 'node:test';
import assert from 'node:assert/strict';
import {casePin} from '../pinned-investigation.js';
import {reviewCausalAssumptions} from '../causal-assumption-review.js';
import {compilerFinanceFixture} from '../examples/reviewed-compiler.mjs';

const obligationKeys=['consistency','exchangeability','positivity','interference','temporalOrdering','measurement','missingness','transportability'];

async function fixture({design='observational',mutate}={}){
 const c=await compilerFinanceFixture(),contract=JSON.parse(c.contractText),source=contract.sources[0];
 const obligations=Object.fromEntries(obligationKeys.map(key=>[key,{status:'SUPPORTED',reason:'Fixture declaration for '+key,sourceRefs:[{sourceId:source.id,digest:source.digest}]}]));
 const profile={
  version:1,contractPin:c.pin,design,estimand:'Difference in the declared outcome under exposure versus comparator',
  exposure:'Declared exposure',comparator:'Declared comparator',outcome:'Declared outcome',
  population:'Declared source population',timeHorizon:'Declared source period',
  identificationStrategy:design==='randomized'?'Assignment-based comparison under stated assumptions':'Adjustment/identification only under the stated assumptions',
  obligations
 };
 mutate?.(profile,source,contract);
 const profileText=JSON.stringify(profile),profilePin=await casePin(profileText);
 return {...c,profile,profileText,profilePin,source};
}

test('causal profile remains an assumption review and never promotes arithmetic to causal validity',async()=>{
 const f=await fixture(),r=await reviewCausalAssumptions({contractText:f.contractText,contractPin:f.pin,profileText:f.profileText,profilePin:f.profilePin});
 assert.equal(r.state,'DECLARATIONS_COMPLETE_UNVERIFIED');
 assert.equal(r.causalAuthority,'NONE');assert.equal(r.decisionAuthority,'NONE');assert.equal(r.clinicalAuthority,'NONE');
 assert.equal(r.rows.length,8);assert.deepEqual(r.pending,[]);
 assert.match(r.qualification,/does not establish measurement validity/);
});

test('unknown or violated identification assumptions remain explicit blockers',async()=>{
 for(const [key,status] of [['measurement','UNKNOWN'],['exchangeability','VIOLATED'],['transportability','UNKNOWN']]){
  const f=await fixture({mutate:p=>{p.obligations[key]={status,reason:'Not established in the admitted evidence',sourceRefs:[]};}});
  const r=await reviewCausalAssumptions({contractText:f.contractText,contractPin:f.pin,profileText:f.profileText,profilePin:f.profilePin});
  assert.equal(r.state,'IDENTIFICATION_OBLIGATIONS_REMAIN');assert.ok(r.pending.includes(key));assert.equal(r.causalAuthority,'NONE');
 }
});

test('randomized design does not waive measurement, interference, missingness or transportability review',async()=>{
 const f=await fixture({design:'randomized',mutate:p=>{
  p.obligations.measurement={status:'UNKNOWN',reason:'Outcome measurement validity was not independently established',sourceRefs:[]};
  p.obligations.interference={status:'UNKNOWN',reason:'Interference was not evaluated',sourceRefs:[]};
  p.obligations.missingness={status:'UNKNOWN',reason:'Missingness mechanism was not established',sourceRefs:[]};
  p.obligations.transportability={status:'UNKNOWN',reason:'Target-population transportability was not established',sourceRefs:[]};
 }});
 const r=await reviewCausalAssumptions({contractText:f.contractText,contractPin:f.pin,profileText:f.profileText,profilePin:f.profilePin});
 assert.deepEqual(r.pending.sort(),['interference','measurement','missingness','transportability']);
 assert.equal(r.causalAuthority,'NONE');
});

test('supported causal obligations require exact admitted source identity and reject forged source references',async()=>{
 const noEvidence=await fixture({mutate:p=>{p.obligations.consistency.sourceRefs=[];}});
 await assert.rejects(reviewCausalAssumptions({contractText:noEvidence.contractText,contractPin:noEvidence.pin,profileText:noEvidence.profileText,profilePin:noEvidence.profilePin}),/CAUSAL_PROFILE_SOURCE_REQUIRED/);
 const forged=await fixture({mutate:p=>{p.obligations.exchangeability.sourceRefs[0].digest='sha256:'+'f'.repeat(64);}});
 await assert.rejects(reviewCausalAssumptions({contractText:forged.contractText,contractPin:forged.pin,profileText:forged.profileText,profilePin:forged.profilePin}),/CAUSAL_PROFILE_SOURCE/);
});

test('causal profile is pinned to the exact reviewed contract and exact profile bytes',async()=>{
 const f=await fixture();
 await assert.rejects(reviewCausalAssumptions({contractText:f.contractText,contractPin:f.pin,profileText:f.profileText+' ',profilePin:f.profilePin}),/CAUSAL_PROFILE_PIN/);
 await assert.rejects(reviewCausalAssumptions({contractText:f.contractText,contractPin:'sha256:'+'0'.repeat(64),profileText:f.profileText,profilePin:f.profilePin}),/COMPILER_|CONTRACT|PIN/);
});
