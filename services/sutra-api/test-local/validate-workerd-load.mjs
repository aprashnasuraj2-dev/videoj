// Validate the actual Workerd load receipt. New capacity-filling clients are
// not retries. The batch may admit fewer than the daily cap under contention;
// total admission must equal the exact cap before the final zero-contact probe.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const count=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
export function validateWorkerdLoad(log,revision){
 assert.match(revision,/^[a-f0-9]{40}$/);
 const rows=log.split('\n').filter(s=>s.startsWith('WORKERD_LOAD '));
 assert.equal(rows.length,1);
 const x=JSON.parse(rows[0].slice(13));
 assert.equal(x.revision,revision);
 assert.equal(x.scope,'actual loopback Workerd HTTP + SQLite DO; injected provider only; no production CDN/Worker metrics');
 assert.equal(x.concurrentClients,20);assert.equal(x.dailyCeiling,3);assert.equal(x.perClientCeiling,2);assert.equal(x.concurrentCeiling,1);
 const admitted=x.statusCounts[200],refused=x.statusCounts[429];assert.ok(count(admitted,1,x.dailyCeiling));assert.ok(count(refused,0,20));
 assert.equal(admitted+refused,x.concurrentClients);assert.equal(x.providerContacts,admitted);
 assert.equal(x.stopProbeAdmitted,x.dailyCeiling-admitted);assert.equal(x.freshStopProbeContacts,x.stopProbeAdmitted);
 assert.equal(x.providerContacts+x.freshStopProbeContacts,x.dailyCeiling);
 assert.equal(x.finalStatus,429);assert.equal(x.finalContacts,0);
 for(const [a,b] of [['p50Ms','p95Ms'],['admittedP50Ms','admittedP95Ms'],['refusedP50Ms','refusedP95Ms']]){
  assert.ok(Number.isFinite(x[a])&&x[a]>=0&&Number.isFinite(x[b])&&x[b]>=x[a]);
 }
 return Object.freeze(x);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [, ,input,output,revision]=process.argv;const x=validateWorkerdLoad(readFileSync(input,'utf8'),revision);
 writeFileSync(output,JSON.stringify(x,null,2)+'\n');
}
