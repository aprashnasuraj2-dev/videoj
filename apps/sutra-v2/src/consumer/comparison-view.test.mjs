import test from 'node:test';import assert from 'node:assert/strict';import {comparisonOutcome,comparisonViewModel} from './comparison-view.mjs';
const completed=(answer='x')=>({status:'completed',elapsedMs:100,result:{answer,provider:'p',model:'m',counts:{logicalModelCalls:1,observedToolCalls:0,reportedTokens:null},peerReadReceipts:[]}});
const comparison=()=>({comparable:true,arms:{direct:completed(),a:completed(),b:completed()}});
test('neutral outcome reports collaboration capability gain without combining speed and quality',()=>{const c=comparison();assert.equal(comparisonOutcome(c,{direct:{matched:[]},a:{matched:[]},b:{matched:['x','y']}}),'2 additional records matched with collaboration');const v=comparisonViewModel({comparison:c,evaluations:{direct:{matched:[]},a:{matched:[]},b:{matched:['x']}}});assert.equal(v.direct.label,'Direct model');assert.equal(v.baseline.tokens,null);});
test('SUTRA-alone gain over direct model is visible when collaboration adds nothing further',()=>assert.equal(comparisonOutcome(comparison(),{direct:{matched:[]},a:{matched:['x']},b:{matched:['x']}}),'1 additional record matched by SUTRA alone'));
test('incomplete experiment is never presented as a quality comparison',()=>assert.equal(comparisonOutcome({comparable:false,arms:{direct:completed(),a:completed(),b:{status:'failed',elapsedMs:1,error:'X'}}},{}),'Insufficient evidence'));

test('overhead ratios stay separate from quality and remain unknown without reported token denominators',()=>{
 const direct={status:'completed',elapsedMs:100,result:{answer:'d',provider:'p',model:'m',counts:{logicalModelCalls:1,observedToolCalls:0,reportedTokens:100},peerReadReceipts:[]}};
 const baseline={status:'completed',elapsedMs:250,result:{answer:'a',provider:'p',model:'m',counts:{logicalModelCalls:2,observedToolCalls:0,reportedTokens:180},peerReadReceipts:[]}};
 const peer={status:'completed',elapsedMs:400,result:{answer:'b',provider:'p',model:'m',counts:{logicalModelCalls:2,observedToolCalls:1,reportedTokens:240},peerReadReceipts:[]}};
 const v=comparisonViewModel({comparison:{comparable:true,arms:{direct,a:baseline,b:peer}},evaluations:{}});
 assert.deepEqual(v.overhead,{sutraTokensVsDirect:1.8,sutraLatencyVsDirect:2.5,specialistTokensVsDirect:2.4,specialistLatencyVsDirect:4});
 const unknown=comparisonViewModel({comparison:comparison(),evaluations:{}});assert.equal(unknown.overhead.sutraTokensVsDirect,null);assert.equal(unknown.overhead.specialistTokensVsDirect,null);
});
