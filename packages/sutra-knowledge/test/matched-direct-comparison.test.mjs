import test from 'node:test';import assert from 'node:assert/strict';
import {runMatchedDirectComparison} from '../evaluation/matched-direct-comparison.mjs';
test('independent simple baseline receives the same inputs without gold and retains ties',async()=>{
 const r=await runMatchedDirectComparison();
 assert.equal(r.rows.length,8);assert.equal(r.modelCalls,0);
 assert.equal(r.versusIndependent.baseline.correct,8);assert.equal(r.versusIndependent.full.correct,8);
 assert.equal(r.versusIndependent.pairedAccuracyDelta,0);assert.equal(r.versusIndependent.tiedIds.length,8);
 assert.ok(r.rows.every(x=>x.offlineElapsedMs>=0&&x.independentElapsedNs>=0));
});
