import test from 'node:test';import assert from 'node:assert/strict';
import {executeCore,coreContract} from '../public-core.js';
import {CONFORMANCE_PROFILE,conformanceCases} from '../examples/core-conformance-v1.mjs';
const invoke=(operation,input)=>executeCore(JSON.stringify({profile:coreContract.profile,operation,input}));
test('versioned Core conformance: 413 named cases with independent exact arithmetic expectations and replay negatives',async()=>{
 const cases=conformanceCases();assert.equal(cases.length,413);assert.equal(new Set(cases.map(c=>c.id)).size,cases.length);
 let completed=0,refused=0,replayed=0,stale=0;
 for(const c of cases){
  const r=await invoke('evaluate_graph',{graphText:c.graphText});assert.equal(r.authority,'NONE',c.id);
  if(c.refused){assert.equal(r.status,'refused',c.id);refused++;continue;}
  assert.equal(r.status,'completed',c.id);assert.deepEqual(r.result.report.receipts.find(x=>x.id==='result').outcome,c.outcome,c.id);completed++;
  const pair={graphText:c.graphText,reportText:r.result.reportText};assert.equal((await invoke('replay_graph',pair)).result,true,c.id);replayed++;
  const tampered=JSON.parse(pair.reportText);tampered.graphDigest='sha256:'+'0'.repeat(64);assert.equal((await invoke('replay_graph',{...pair,reportText:JSON.stringify(tampered)})).result,false,c.id);stale++;
 }
 assert.deepEqual({completed,refused,replayed,stale},{completed:408,refused:5,replayed:408,stale:408});
 console.log('CORE_CONFORMANCE '+JSON.stringify({profile:CONFORMANCE_PROFILE,cases:cases.length,completed,refused,replayed,stale,scope:'Exact graph arithmetic, comparison, dimensions, admission and replay; not coverage of all semantic or network behaviors.'}));
});
