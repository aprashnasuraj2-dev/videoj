// Clean-room Node consumer: only published SDK entry, contract and data-only requests.
// No application or source-kernel imports.
import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {performance} from 'node:perf_hooks';
const contract=JSON.parse(await readFile(new URL('./sutra-core-contract.json',import.meta.url),'utf8'));
const {coreContract,executeCore}=await import('./knowledge-runtime.js');
assert.deepEqual(coreContract,contract);
const cases=JSON.parse(await readFile(new URL('./maturity-requests.json',import.meta.url),'utf8')),rows=[];
for(const c of cases){
 const t=performance.now();try{
  const result=await executeCore(c.request);assert.equal(result.authority,'NONE');assert.equal(result.profile,'sutra-core-result/v1');
  if(c.expect==='completed'){assert.equal(result.status,'completed');assert.equal(result.operation,JSON.parse(c.request).operation);assert.ok(Object.hasOwn(result,'result'));}else{assert.equal(result.status,'refused');assert.equal(Object.hasOwn(result,'result'),false);}
  rows.push({id:c.id,status:'passed',elapsedMs:performance.now()-t,result});
 }catch(e){rows.push({id:c.id,status:'failed',elapsedMs:performance.now()-t,error:String(e?.message??e).slice(0,200)});}
}
console.log(JSON.stringify({consumer:'node-clean-room',operations:Object.keys(contract.operations),rows}));
if(rows.some(r=>r.status!=='passed'))process.exitCode=1;
