import test from 'node:test';import assert from 'node:assert/strict';
import {pairedBenchmark} from '../evaluation/paired-benchmark.mjs';
test('matched rows retain simpler-baseline wins and abstention',()=>{
 const rows=[{id:'a',group:'g1',full:'correct',baseline:'wrong'},{id:'b',group:'g2',full:'abstain',baseline:'correct'},{id:'c',group:'g2',full:'correct',baseline:'correct'},{id:'d',group:'g3',full:'unsupported_decisive',baseline:'abstain'}];
 const r=pairedBenchmark(rows,{replicates:1000});assert.equal(r.pairedAccuracyDelta,0);assert.deepEqual(r.baselineOnlyCorrectIds,['b']);assert.deepEqual(r.fullOnlyCorrectIds,['a']);assert.equal(r.full.unsupported_decisive,1);assert.ok(r.interval[0]<=0&&r.interval[1]>=0);assert.deepEqual(pairedBenchmark(rows,{replicates:1000}),r);
 assert.throws(()=>pairedBenchmark([...rows,rows[0]]),/PAIRED_BENCHMARK_ROW/);
 assert.equal(pairedBenchmark([rows[0]]).interval,null);
});