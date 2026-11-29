import test from 'node:test';import assert from 'node:assert/strict';
import {sealReviewedDraft} from '../reviewed-draft.js';import {casePin} from '../pinned-investigation.js';import {buildSemanticIntentIR,verifySemanticIntentIR,verifySemanticIntentAgainstInputs,OBLIGATIONS,VERSION,LEGACY_VERSION} from '../semantic-intent-ir.js';
async function input(){const text='100; 120; 3/20',money={kind:'currency_amount',unit:'USD',scope:'same_company',dimension:[0,0,0]},ratio={kind:'ratio',unit:'one',scope:'same_company',dimension:[0,0,0]},bindings=[{id:'r24',sourceId:'s',start:0,end:3,type:money},{id:'r25',sourceId:'s',start:5,end:8,type:money},{id:'limit',sourceId:'s',start:10,end:14,type:ratio}],sealed=await sealReviewedDraft(JSON.stringify({version:1,question:'Is the percentage change in revenue from 2024 to 2025 greater than limit?',sources:[{id:'s',text,lineage:'synthetic'}],bindings})),catalogText=JSON.stringify({version:1,contractDigest:sealed.pin,aliases:[{alias:'revenue 2024',bindingIds:['r24']},{alias:'revenue 2025',bindingIds:['r25']},{alias:'limit',bindingIds:['limit']}]});return {contractText:sealed.contractText,contractPin:sealed.pin,catalogText,catalogPin:await casePin(catalogText)};}
test('canonical intent IR keeps nine obligations separate and deterministic',async()=>{const x=await input(),a=await buildSemanticIntentIR(x),b=await buildSemanticIntentIR(x);assert.equal(a.version,VERSION);assert.equal(a.intentPin,b.intentPin);assert.equal(a.decisionAuthority,'NONE');assert.deepEqual(Object.keys(a.candidates[0].obligations),OBLIGATIONS);assert.equal(a.bindings.find(b=>b.id==='r24').sourceId,'s');assert.equal(a.candidates[0].relationship.denominatorBinding,'r24');assert.equal((await verifySemanticIntentIR(a.intentText,a.intentPin)).reviewState,'REQUIRED');});
test('intent IR rejects repinned authority and obligation collapse',async()=>{const x=await input(),a=await buildSemanticIntentIR(x),v=JSON.parse(a.intentText);v.candidates[0].decisionAuthority='APPROVED';let t=JSON.stringify(v);await assert.rejects(verifySemanticIntentIR(t,await casePin(t)),/INTENT_IR_CANDIDATE/);const w=JSON.parse(a.intentText);delete w.candidates[0].obligations.applicability;t=JSON.stringify(w);await assert.rejects(verifySemanticIntentIR(t,await casePin(t)),/INTENT_IR_OBLIGATIONS/);});

test('v2 intent preserves explicit unresolved context and legacy v1 remains readable without silent upgrade',async()=>{
 const x=await input(),a=await buildSemanticIntentIR(x);assert.equal(a.temporalContext.state,'UNRESOLVED_UNLESS_REVIEWED');assert.deepEqual(a.temporalContext.anchors,[]);assert.ok(a.empiricalUnknowns.includes('EXTERNAL_TRUTH'));assert.ok(a.applicabilityLimitations.includes('DECLARED_SCOPE_ONLY'));assert.equal(a.declaredContext.bindingTypes.length,a.bindings.length);
 const legacy=JSON.parse(a.intentText);legacy.version=LEGACY_VERSION;for(const k of ['declaredContext','temporalContext','methodologicalAssumptions','computationalRequirements','empiricalUnknowns','applicabilityLimitations'])delete legacy[k];
 const legacyText=JSON.stringify(legacy),verified=await verifySemanticIntentIR(legacyText,await casePin(legacyText));assert.equal(verified.version,LEGACY_VERSION);assert.equal(Object.hasOwn(verified,'temporalContext'),false);
});
test('v2 rejects omitted context, unknown version and computational tampering',async()=>{
 const x=await input(),a=await buildSemanticIntentIR(x);
 for(const mutate of [v=>{delete v.temporalContext;},v=>{v.version='sutra-semantic-intent-ir/v3';},v=>{v.computationalRequirements[0].candidateId='missing';}]){
  const v=JSON.parse(a.intentText);mutate(v);const text=JSON.stringify(v);await assert.rejects(verifySemanticIntentIR(text,await casePin(text)),/INTENT_IR_/);
 }
});

test('repinned scope, role, expression and obligation contradictions fail closed',async()=>{
 const x=await input(),a=await buildSemanticIntentIR(x);
 for(const mutate of [v=>v.declaredContext.bindingTypes[0].scope='foreign',v=>v.candidates[0].relationship.denominatorBinding='r25',v=>v.candidates[0].obligations.empiricalValidity.state='VERIFIED',v=>v.candidates[0].relationship.declaredTypes.r24.unit='EUR',v=>v.computationalRequirements[0].kernelReady=false,v=>v.candidates[0].expression='[r25]>[r24]',v=>v.bindings[0].span.sourceId='foreign']){const v=JSON.parse(a.intentText);mutate(v);const t=JSON.stringify(v);await assert.rejects(verifySemanticIntentIR(t,await casePin(t)),/INTENT_IR_/);}
 assert.equal((await verifySemanticIntentAgainstInputs(a.intentText,a.intentPin,x)).intentPin,a.intentPin);
 const v=JSON.parse(a.intentText);v.sources[0].digest='sha256:'+'0'.repeat(64);const t=JSON.stringify(v);await assert.rejects(verifySemanticIntentAgainstInputs(t,await casePin(t),x),/INTENT_IR_EXACT_INPUT_REPLAY/);
});
