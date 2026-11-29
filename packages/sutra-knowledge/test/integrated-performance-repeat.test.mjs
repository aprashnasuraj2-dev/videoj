import test from 'node:test';import assert from 'node:assert/strict';import {summarizeSamples,buildRepeatedReport} from '../evaluation/integrated-performance-repeat.mjs';
test('nearest-rank sample statistics preserve tails and raw samples',()=>{assert.deepEqual(summarizeSamples([3,1,2]),{count:3,min:1,p50:2,p95:3,max:3,samples:[3,1,2]});assert.throws(()=>summarizeSamples([NaN]),/PERF_SAMPLES/);});
test('incomplete or wrong-source runs cannot establish repeated performance acceptance',()=>{assert.throws(()=>buildRepeatedReport([],'a'.repeat(40)),/PERF_RUN_BOUNDARY/);});
