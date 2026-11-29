import test from 'node:test';import assert from 'node:assert/strict';
import {casePin} from '../pinned-investigation.js';
import {sealReviewedDraft} from '../reviewed-draft.js';
import {induceReviewedQuestion,computeInducedQuestion} from '../alias-intent-induction.js';
import {buildSemanticIntentIR,verifySemanticIntentIR} from '../semantic-intent-ir.js';
async function fixture(question,mapping=null){
 const entries=[['prior','100'],['now','120'],['limit','15'],['alternative','130']];let text='';const bindings=[];
 for(const [id,value] of entries){text+=id+': ';const start=text.length;text+=value;bindings.push({id,sourceId:'record',start,end:text.length,type:{kind:'currency_amount',unit:'USD',scope:'same_company',dimension:[0,0,0]}});text+='; ';}
 const {contractText,pin:contractPin}=await sealReviewedDraft(JSON.stringify({version:1,question,sources:[{id:'record',text,lineage:'synthetic'}],bindings}));
 const catalogText=JSON.stringify({version:1,contractDigest:contractPin,aliases:mapping??entries.map(([id])=>({alias:id,bindingIds:[id]}))});
 return {contractText,contractPin,catalogText,catalogPin:await casePin(catalogText)};
}
const roleMap=roles=>Object.fromEntries(Object.entries(roles).sort(([a],[b])=>a.localeCompare(b)));
test('alias proposal, canonical intent IR and canonical compilation converge on exact executable candidates',async()=>{
 const input=await fixture('Is now greater than prior?'),proposal=await induceReviewedQuestion(input),ir=await buildSemanticIntentIR({contractText:input.contractText,contractPin:input.contractPin});
 assert.equal(proposal.state,'UNREVIEWED_PLAN');assert.equal(proposal.candidateCount,ir.candidates.length);assert.equal(ir.reviewState,'REQUIRED');assert.equal(ir.decisionAuthority,'NONE');
 const result=await computeInducedQuestion(input,proposal.planPin);assert.equal(result.semanticPreviewPin,ir.semanticPreviewDigest);
 assert.deepEqual(result.results.map(x=>x.candidate.id),ir.candidates.map(x=>x.id));
 for(let i=0;i<result.results.length;i++){const compiled=result.results[i],intent=ir.candidates[i];assert.deepEqual(roleMap(compiled.candidate.mapping),intent.relationship.roles);assert.equal(compiled.candidate.expression,intent.expression);assert.equal(intent.obligations.entityResolution.state,'CALLER_DECLARED_UNVERIFIED');assert.equal(intent.obligations.relationship.state,'PROPOSED_UNREVIEWED');}
 const verified=await verifySemanticIntentIR(ir.intentText,ir.intentPin);assert.equal(verified.semanticPreviewDigest,result.semanticPreviewPin);
});
test('ambiguous alias catalog cannot collapse the canonical candidate set or become decision authority',async()=>{
 const input=await fixture('Is the change from prior to now greater than limit?',[{alias:'prior',bindingIds:['prior','alternative']},{alias:'now',bindingIds:['now']},{alias:'limit',bindingIds:['limit']}]);
 const proposal=await induceReviewedQuestion(input),ir=await buildSemanticIntentIR({contractText:input.contractText,contractPin:input.contractPin}),result=await computeInducedQuestion(input,proposal.planPin);
 assert.equal(proposal.candidateCount,4);assert.equal(ir.candidates.length,4);assert.equal(result.results.length,4);assert.equal(result.decisionAuthority,'NONE');assert.equal(ir.decisionAuthority,'NONE');
 assert.deepEqual(result.results.map(x=>x.candidate.id),ir.candidates.map(x=>x.id));
 assert.ok(ir.candidates.every(x=>x.obligations.empiricalValidity.state==='UNVERIFIED'&&x.obligations.applicability.state==='UNVERIFIED'));
});
