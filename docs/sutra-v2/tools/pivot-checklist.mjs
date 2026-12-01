// The single current queue is authoritative; historical ledgers are read-only evidence.
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const read=rel=>readFileSync(fileURLToPath(new URL(rel,import.meta.url)),'utf8');
export function inspectPivotChecklist(source){
 if(typeof source!=='string'||source.length>2_000_000)throw Error('PIVOT_SOURCE');
 const rows=[...source.matchAll(/^- \[([ x~!])\] `(PIV-\d{3})` (.+)$/gm)];
 const tasks=new Map(rows.map(([,state,id,body])=>[id,{state,body,deps:body.match(/Depends: ([^.]+)\./)?.[1].split(',').map(s=>s.trim())??[]}]));
 const ids=Array.from({length:52},(_,i)=>'PIV-'+String(i+1).padStart(3,'0'));
 if(rows.length!==52||tasks.size!==52||ids.some(id=>!tasks.has(id)))throw Error('PIVOT_EXACT_GATE_SET');
 const active=ids.filter(id=>tasks.get(id).state==='~');
 const finished=ids.every(id=>tasks.get(id).state==='x');if(finished?active.length!==0:active.length!==1)throw Error('PIVOT_SINGLE_ACTIVE');
 for(const [id,t] of tasks){
  if(t.body.includes('Depends:')&&!t.deps.length||new Set(t.deps).size!==t.deps.length||t.deps.some(dep=>!tasks.has(dep)||dep===id))throw Error('PIVOT_DEPENDENCY '+id);
 }
 const visiting=new Set(),visited=new Set();
 function visit(id){if(visiting.has(id))throw Error('PIVOT_DEPENDENCY_CYCLE '+id);if(visited.has(id))return;visiting.add(id);for(const d of tasks.get(id).deps)visit(d);visiting.delete(id);visited.add(id);}
 ids.forEach(visit);
 for(const [id,t] of tasks)if((t.state==='x'||t.state==='~')&&t.deps.some(d=>tasks.get(d).state!=='x'))throw Error('PIVOT_UNACCEPTED_DEPENDENCY '+id);
 const accepted=ids.filter(id=>tasks.get(id).state==='x');
 const unresolved=ids.filter(id=>tasks.get(id).state!=='x').map(id=>({id,state:tasks.get(id).state==='~'?'active':tasks.get(id).state==='!'?'external_blocker':'open',dependencies:tasks.get(id).deps.filter(d=>tasks.get(d).state!=='x')}));
 return {schema:'sutra-pivot-queue-status/v1',total:52,accepted:accepted.length,active:active[0]??null,ready:unresolved.filter(r=>!r.dependencies.length).map(r=>r.id),unresolved,authority:'CHECKLIST_STATE_ONLY'};
}
export function auditPivotAuthority(){
 const status=inspectPivotChecklist(read('../PIVOT-CHECKLIST.md'));
 for(const rel of ['../MASTER-CHECKLIST.md','../CHECKLIST.md','../DEVPOST-PRE-RELEASE.md','../ROADMAP.md','../EVENT-HORIZON.md','../../sutra/CHECKLIST.md','../../sutra/CONTINUE.md'])if(!read(rel).includes('SUPERSEDED 2026-11-30'))throw Error('Unretired execution authority: '+rel);
 for(const rel of ['../../../AGENTS.md','../../../README.md','../CONTINUE.md'])if(!read(rel).includes('PIVOT-CHECKLIST.md'))throw Error('Missing pivot authority: '+rel);
 return status;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const status=auditPivotAuthority();if(process.argv.includes('--json'))console.log(JSON.stringify(status,null,2));else console.log('SUTRA sole active pivot queue: '+status.total+' tasks; '+status.accepted+' accepted; active '+status.active+'. Historical registers retained.');
}
