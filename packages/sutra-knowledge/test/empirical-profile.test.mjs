import test from 'node:test';
import assert from 'node:assert/strict';
import {assessEmpiricalProfile,holmAdjustedPValues} from '../empirical-profile.js';
import {casePin} from '../pinned-investigation.js';
const keys=['studyDesign','selectionBias','measurementBias','missingness','heterogeneity','multiplicity','power','causalIdentification'];
async function fixture(){const contractDigest=await casePin('contract');return {profile:'causal',contractDigest,estimand:'Average treatment effect',population:'Declared study population',measurement:'Outcome at day 30',obligations:Object.fromEntries(keys.map(k=>[k,{status:'UNKNOWN',reason:'Not established',evidenceDigests:[]}]))};}
test('unknown confounding/selection and missingness block completion despite deterministic computation',async()=>{
 const x=await fixture(),r=await assessEmpiricalProfile(x);assert.equal(r.pending.length,8);assert.equal(r.causalAuthority,'NONE');
 x.obligations.causalIdentification.status='NOT_APPLICABLE';await assert.rejects(assessEmpiricalProfile(x),/EMPIRICAL_PROFILE_CAUSAL_NA/);
});
test('supported requires evidence reference; even complete declarations grant no causal authority',async()=>{
 const x=await fixture();for(const k of keys)x.obligations[k]={status:'SUPPORTED',reason:'Fixture declaration',evidenceDigests:[]};
 await assert.rejects(assessEmpiricalProfile(x),/EMPIRICAL_PROFILE_EVIDENCE/);
 for(const k of keys)x.obligations[k].evidenceDigests=[x.contractDigest];
 const r=await assessEmpiricalProfile(x);assert.equal(r.reviewState,'DECLARATIONS_COMPLETE_UNVERIFIED');assert.equal(r.causalAuthority,'NONE');
});
test('Holm adjusted values match hand-calculated independent examples',()=>{
 assert.deepEqual(holmAdjustedPValues([0.04,0.01,0.03,0.002]),[0.06,0.03,0.06,0.008]);
 assert.deepEqual(holmAdjustedPValues([1,0,0.5]),[1,0,1]);
 assert.throws(()=>holmAdjustedPValues([NaN]),/EMPIRICAL_P_VALUES/);
});
