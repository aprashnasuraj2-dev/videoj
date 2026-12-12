import test from 'node:test';import assert from 'node:assert/strict';
import {createBlindPacket,summarizePairedReview,validatePairs} from './agentic-paired-review.mjs';
const seed='review-fixture-seed',r=(answer,n=1)=>({status:'completed',answer,elapsedMs:100*n,modelCalls:n,reportedTokens:null,reportedCostUsd:null});
const p={id:'club',task:'Plan a reading club.',provider:'fixture',model:'fixture-model',settingsRef:'matched synthetic configuration',baseline:r('answer one'),composition:r('answer two',5)};
const input={profile:'sutra-agentic-paired-input/v1',revision:'a'.repeat(40),evidenceClass:'controlled-fixture',pairs:[p,{...p,id:'failed',composition:{...r(null,2),status:'failed'}}]};
const ratings={correctness:2,constraintFit:1,actionability:2,uncertainty:1};
test('packet hides system labels and metrics; failed pairs still count in summary',()=>{
 const packet=createBlindPacket(input,seed);assert.equal(packet.cases.length,1);assert.deepEqual(Object.keys(packet.cases[0]),['id','task','A','B']);assert.doesNotMatch(JSON.stringify(packet),/fixture-model|elapsedMs|modelCalls|reportedTokens/);assert.deepEqual(createBlindPacket(input,seed),packet);
 const review={profile:'sutra-agentic-blind-review/v1',packetDigest:packet.packetDigest,rows:[{id:'club',A:ratings,B:ratings}]};
 const summary=summarizePairedReview(input,seed,review);assert.equal(summary.attemptedPairs,2);assert.equal(summary.qualityReviewedPairs,1);assert.equal(summary.quality.ties,1);assert.equal(summary.metrics.composition.failed,1);assert.equal(summary.metrics.composition.totalModelCalls,7);assert.equal(summary.metrics.composition.totalReportedCostUsd,null);assert.equal(summary.evidenceClass,'controlled-fixture');
 assert.throws(()=>summarizePairedReview({...input,pairs:[{...p,baseline:{...p.baseline,elapsedMs:99}},input.pairs[1]]},seed,review));
 assert.throws(()=>summarizePairedReview(input,seed,{...review,rows:[]}));
});
test('paired schema rejects fake missing values, duplicate attempts and extraneous fields',()=>{
 for(const x of [{...input,credential:'no'},{...input,pairs:[p,p]},{...input,pairs:[{...p,composition:{...p.composition,reportedCostUsd:-1}}]},{...input,pairs:[{...p,baseline:{...p.baseline,status:'failed'}}]}])assert.throws(()=>validatePairs(x));
 const packet=createBlindPacket(input,seed);assert.throws(()=>summarizePairedReview(input,seed,{profile:'sutra-agentic-blind-review/v1',packetDigest:packet.packetDigest,rows:[{id:'club',A:{...ratings,correctness:3},B:ratings}]}));
});
