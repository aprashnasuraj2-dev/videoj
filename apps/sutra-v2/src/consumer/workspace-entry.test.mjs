import test from 'node:test';import assert from 'node:assert/strict';import {isLocalPlanComparison} from './workspace-entry.mjs';
test('calculator remains optional and generic planning is not mistaken for pricing',()=>{
 for(const q of ['Compare two internet plans','Compare costs',' Compare subscription prices'])assert.equal(isLocalPlanComparison(q),true);
 for(const q of ['Plan a reading club','What does it cost to start a library?','Explain planning','Compare teaching methods',null])assert.equal(isLocalPlanComparison(q),false);
});
