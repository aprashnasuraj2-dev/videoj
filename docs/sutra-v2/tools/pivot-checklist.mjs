// This validator governs the NEW queue. Previous progress tools audit historical snapshots only.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const read=rel=>readFileSync(fileURLToPath(new URL(rel,import.meta.url)),'utf8');
const source=read('../PIVOT-CHECKLIST.md');
const rows=[...source.matchAll(/^- \[([ x~!])\] `(PIV-\d{3})` (.+)$/gm)];
const tasks=new Map(rows.map(([,state,id,body])=>[id,{state,body}]));
if(rows.length!==tasks.size||tasks.size<50)throw Error('Duplicate or missing pivot tasks');
const active=rows.filter(r=>r[1]==='~');
if(active.length!==1)throw Error('Expected exactly one active pivot task');
for(const [id,{body}] of tasks){const deps=body.match(/Depends: ([^\.]+)\./)?.[1].split(',').map(s=>s.trim())??[];for(const dep of deps)if(!tasks.has(dep)||dep===id)throw Error('Unknown/self dependency '+id+' '+dep);}
for(const rel of ['../MASTER-CHECKLIST.md','../CHECKLIST.md','../DEVPOST-PRE-RELEASE.md','../ROADMAP.md','../EVENT-HORIZON.md','../../sutra/CHECKLIST.md','../../sutra/CONTINUE.md'])if(!read(rel).includes('SUPERSEDED 2026-11-30'))throw Error('Unretired execution authority: '+rel);
for(const rel of ['../../../AGENTS.md','../../../README.md','../CONTINUE.md'])if(!read(rel).includes('PIVOT-CHECKLIST.md'))throw Error('Missing pivot authority: '+rel);
console.log('SUTRA sole active pivot queue: '+tasks.size+' tasks; active '+active[0][2]+'. Historical registers retained.');
