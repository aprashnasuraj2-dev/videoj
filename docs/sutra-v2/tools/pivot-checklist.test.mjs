import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {inspectPivotChecklist,auditPivotAuthority} from './pivot-checklist.mjs';
const actual=readFileSync(new URL('../PIVOT-CHECKLIST.md',import.meta.url),'utf8');
test('exact current checklist has all IDs and dependency-ready cursor',()=>{const r=auditPivotAuthority();assert.equal(r.total,52);assert.ok(r.ready.includes(r.active));assert.equal(r.accepted+r.unresolved.length,52);});
test('reject omitted gate, duplicate gate, false dependent acceptance and cycle',()=>{
 const missing=actual.replace(/^- \[[ x~!]\] `PIV-052` .+$/m,'');assert.throws(()=>inspectPivotChecklist(missing),/PIVOT_EXACT_GATE_SET/);
 const duplicate=actual.replace('`PIV-052`','`PIV-051`');assert.throws(()=>inspectPivotChecklist(duplicate),/PIVOT_EXACT_GATE_SET/);
 const ready=actual.replace(/^- \[[ !]\] `PIV-052`/m,'- [x] `PIV-052`');assert.notEqual(ready,actual);assert.throws(()=>inspectPivotChecklist(ready),/PIVOT_UNACCEPTED_DEPENDENCY/);
 const cycle=actual.replace(/(^- \[x\] `PIV-001` .+$)/m,'$1 Depends: PIV-002.');assert.throws(()=>inspectPivotChecklist(cycle),/PIVOT_DEPENDENCY_CYCLE/);
});

test('completed queue requires all accepted and zero active cursor',()=>{const done=actual.replace(/^(- \[)[ ~!](\] `PIV-\d{3}`)/gm,'$1x$2'),r=inspectPivotChecklist(done);assert.equal(r.accepted,52);assert.equal(r.active,null);assert.deepEqual(r.unresolved,[]);});
