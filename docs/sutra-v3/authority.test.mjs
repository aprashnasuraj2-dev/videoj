import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const tasks=Array.from({length:14},(_,i)=>'T'+String(i+1).padStart(2,'0'));

test('V3 has exactly fourteen restructure work orders and one active product authority',()=>{
 const master=read('MASTER-CHECKLIST.md');
 const rows=[...master.matchAll(/^\| (T\d{2}) \| P[01] \|/gm)].map(m=>m[1]);
 assert.equal(rows.length,14);assert.deepEqual(rows,tasks);assert.equal(new Set(rows).size,14);
 assert.match(master,/SUTRA_Core_Engineering_Plan\.pdf, 2026-12-13/);
 assert.match(master,/only active engineering queue/i);
 assert.match(master,/Earlier checklists and progress registers are historical/i);
 for(const path of ['../../AGENTS.md','../../README.md']){
  const text=read(path);assert.match(text,/docs\/sutra-v3\/MASTER-CHECKLIST\.md/);assert.match(text,/historical/i);assert.doesNotMatch(text,/PIVOT-CHECKLIST\.md.{0,30}sole active/i);
 }
 assert.match(read('PROGRESS.md'),/^# HISTORICAL — superseded SUTRA V3 consumer rebuild register/);
 assert.match(read('../sutra-v2/CONTINUE.md'),/^> HISTORICAL V2 authority only/);
});
