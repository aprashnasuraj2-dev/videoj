import test from 'node:test';import assert from 'node:assert/strict';
import {classifyOutcomeState,describeOutcomeState} from '../outcome-state.js';
test('remote cancellation after dispatch remains outcome unknown until a response is observed',()=>{
 assert.equal(classifyOutcomeState({status:'cancelled',dispatched:false}),'cancelled');
 assert.equal(classifyOutcomeState({status:'cancelled',dispatched:true,responseObserved:false}),'outcome_unknown');
 assert.equal(classifyOutcomeState({status:'completed',dispatched:true,responseObserved:true}),'verified_complete');
});
test('approval, recovery and refusal states remain distinct',()=>{
 assert.equal(classifyOutcomeState({status:'executing',phase:'consent-requested'}),'awaiting_approval');
 assert.equal(classifyOutcomeState({status:'paused',recoverable:true}),'recoverable');
 assert.equal(classifyOutcomeState({status:'refused'}),'refused');
 assert.equal(describeOutcomeState('outcome_unknown'),'Remote outcome unknown');
});
