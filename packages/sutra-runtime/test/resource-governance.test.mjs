import test from 'node:test';
import assert from 'node:assert/strict';
import {createResourceGovernance} from '../resource-governance.mjs';
import {createSharedResourceAuthority} from '../../sutra-inference/shared-resource-authority.js';
import {createDisclosureBudget} from '../../sutra-consent/disclosure-budget.js';
const pin=c=>'sha256:'+c.repeat(64),op=c=>'op_'+c.repeat(32);
const limits=(r,c,b,t,a)=>({maxReservations:r,maxCostMicros:c,maxInputBytes:b,maxOutputTokens:t,maxConcurrent:a});
function inference(){
 let n=1;return createSharedResourceAuthority({globalLimits:limits(8,1000,10000,1000,2),providerPolicies:[{providerId:'provider-a',limits:limits(8,1000,10000,1000,2),defaultCostMicros:10}],investigationLimits:limits(8,1000,10000,1000,2),operationLimits:limits(1,1000,10000,1000,1),leaseTicks:100,randomBytes:size=>new Uint8Array(size).fill(n++),clock:()=>0});
}
function research(maxDocuments=2){
 const used={searches:0,documents:0,reservedBytes:0,reservedCostMicros:0};
 return {assertActive(){},reserve(kind,{bytes,costMicros=0}){if(kind==='document'&&used.documents>=maxDocuments)throw Object.assign(Error('budget'),{code:'BUDGET_EXHAUSTED'});if(kind==='search')used.searches++;if(kind==='document')used.documents++;used.reservedBytes+=bytes;used.reservedCostMicros+=costMicros;},usage(){return {...used};}};
}
const disclosure=()=>createDisclosureBudget({maxBytes:100, maxFields:10,perRecipientBytes:80,perRecipientFields:8,maxClassBytes:{metadata:100,source_text:40,raw_binding:40,derived_result:40,private_field:20}});
const plan=(id='1')=>({inference:{providerId:'provider-a',investigationId:pin('a'),operationId:op(id),inputBytes:10,maxOutputTokens:5,estimatedCostMicros:20},research:[{kind:'document',bytes:20,costMicros:3}],disclosures:[{recipient:'https://peer.example',bytes:12,fields:1,exposureClass:'metadata'}]});
test('one reservation coordinates three authorities while preserving incomparable dimensions',()=>{
 const g=createResourceGovernance({inferenceAuthority:inference(),researchAuthorization:research(),disclosureBudget:disclosure()});
 const t=g.reserve(plan()),s=g.snapshot();
 assert.equal(s.inference.global.used.reservations,1);assert.equal(s.inference.global.used.reservedCostMicros,20);
 assert.equal(s.research.documents,1);assert.equal(s.research.reservedBytes,20);assert.equal(s.research.reservedCostMicros,3);
 assert.equal(s.disclosure.used.bytes,12);assert.equal(s.disclosure.used.fields,1);assert.equal(s.activeTickets,1);
 assert.equal(Object.hasOwn(s,'total'),false);assert.match(s.qualification,/not interchangeable/);
 const done=g.settle(t,{actualCostMicros:17});assert.equal(done.activeTickets,0);assert.equal(done.inference.global.used.actualCostMicros,17);
});
test('privacy exhaustion refuses even when monetary and transport resources remain',()=>{
 const inf=inference(),d=createDisclosureBudget({maxBytes:5,maxFields:2,perRecipientBytes:5,perRecipientFields:2,maxClassBytes:{metadata:5,source_text:5,raw_binding:5,derived_result:5,private_field:5}});
 const g=createResourceGovernance({inferenceAuthority:inf,researchAuthorization:research(),disclosureBudget:d});
 assert.throws(()=>g.reserve(plan()),e=>e.code==='DIMENSION_REFUSED'&&e.partialConservativeCharge===true);
 const s=g.snapshot();assert.equal(s.inference.global.used.reservations,1,'conservative inference quota is not refunded');assert.equal(s.inference.global.used.active,0,'pre-effect capacity is released');assert.equal(s.research.documents,1,'non-refundable research reservation remains charged');assert.equal(s.disclosure.used.bytes,0);
});
test('unknown inference outcome is retained independently of research and disclosure usage',()=>{
 const g=createResourceGovernance({inferenceAuthority:inference(),researchAuthorization:research(),disclosureBudget:disclosure()}),t=g.reserve(plan());
 const s=g.markUnknown(t);assert.equal(s.inference.states.unknown,1);assert.equal(s.inference.global.used.unknownActive,1);assert.equal(s.research.documents,1);assert.equal(s.disclosure.used.fields,1);
});
test('missing authorities fail closed rather than silently dropping a dimension',()=>{
 const g=createResourceGovernance({researchAuthorization:research(),disclosureBudget:disclosure()});
 assert.throws(()=>g.reserve(plan()),e=>e.code==='DIMENSION_REFUSED');assert.equal(g.snapshot().research.documents,0);
});
