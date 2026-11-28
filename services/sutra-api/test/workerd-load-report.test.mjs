import test from 'node:test';
import assert from 'node:assert/strict';
import {validateWorkerdLoad} from '../test-local/validate-workerd-load.mjs';
const revision='a'.repeat(40);
const report=n=>({scope:'actual loopback Workerd HTTP + SQLite DO; injected provider only; no production CDN/Worker metrics',revision,concurrentClients:20,statusCounts:{200:n,429:20-n},providerContacts:n,p50Ms:10,p95Ms:20,admittedP50Ms:10,admittedP95Ms:20,refusedP50Ms:10,refusedP95Ms:20,freshStopProbeContacts:3-n,stopProbeAdmitted:3-n,finalStatus:429,finalContacts:0,dailyCeiling:3,perClientCeiling:2,concurrentCeiling:1});
const wire=x=>'WORKERD_LOAD '+JSON.stringify(x)+'\n';
for(const n of [1,2,3])test('legitimate initial batch admission '+n+' plus distinct fresh capacity probes exactly fills cap',()=>{assert.deepEqual(validateWorkerdLoad(wire(report(n)),revision),report(n));});
test('refuse stale revision, hidden contacts, under/overcharging, wrong final status, invalid percentiles and duplicate reports',()=>{
 for(const change of [x=>x.revision='b'.repeat(40),x=>x.providerContacts++,x=>x.stopProbeAdmitted++,x=>x.freshStopProbeContacts++,x=>x.freshStopProbeContacts=0,x=>x.finalContacts=1,x=>x.finalStatus=200,x=>x.dailyCeiling=4,x=>x.concurrentCeiling=2,x=>x.statusCounts[429]--,x=>x.p95Ms=1,x=>x.refusedP50Ms=null]){
  const x=report(2);change(x);assert.throws(()=>validateWorkerdLoad(wire(x),revision));
 }
 assert.throws(()=>validateWorkerdLoad(wire(report(2))+wire(report(2)),revision));
});
