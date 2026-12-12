import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const exact=Object.entries({MIG:7,INF:18,UX:14,WEB:6,QA:6,REL:5,DP:14,WIN:8}).flatMap(([p,n])=>Array.from({length:n},(_,i)=>p+'-'+String(i+1).padStart(2,'0')));
test('V3 has exactly 78 unique named requirements and one active product authority',()=>{
 const rows=[...read('MASTER-CHECKLIST.md').matchAll(/^- \[[ x]\] ([A-Z]+-\d{2}) /gm)].map(m=>m[1]);
 assert.equal(rows.length,78);assert.deepEqual([...rows].sort(),[...exact].sort());
 for(const path of ['../../AGENTS.md','../../README.md']){
  const text=read(path);assert.match(text,/docs\/sutra-v3\/MASTER-CHECKLIST\.md/);assert.match(text,/historical/i);assert.doesNotMatch(text,/PIVOT-CHECKLIST\.md.{0,30}sole active/i);
 }
 assert.match(read('../sutra-v2/CONTINUE.md'),/^> HISTORICAL V2 authority only/);
});
