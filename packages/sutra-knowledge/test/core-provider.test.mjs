import test from 'node:test';import assert from 'node:assert/strict';
import {inspectCoreProvider} from '../core-provider.js';
import {coreObservationFiles} from '../../../tools/sutra-knowledge-publisher/core-observation.mjs';
import {admitSupportObservation,SUPPORT_SCOPE,supportGraph} from '../examples/support-comparison.mjs';
import {createComputationalCapsule,createComputationalRevisionHost,verifyComputationalCapsule} from '../proof-capsule.js';
const origin='https://unconfigured-publisher.example',manifestUrl=origin+'/agents/agent-manifest.json';
test('generic provider requires separate approvals and exact compatible data; correction is local and parent immutable',async()=>{
 const files=await coreObservationFiles(),calls=[],decisions=[];
 const fetchImpl=async(url,init)=>{const u=new URL(url);assert.equal(u.origin,origin);assert.equal(init.method,'GET');assert.equal(init.credentials,'omit');assert.equal(init.redirect,'error');assert.equal(init.referrerPolicy,'no-referrer');assert.deepEqual(Object.keys(init.headers),['Accept']);calls.push(u.pathname);return new Response(files[u.pathname],{headers:{'Content-Type':'application/json'}});};
 const provider=await inspectCoreProvider({manifestUrl,fetchImpl,decide:c=>{decisions.push(c.resource);return 'allow';}});
 assert.equal(calls.length,2);assert.equal(provider.description.permission,'NONE');
 await assert.rejects(provider.readObservation('grouped_breakdown','wrong/scope'),/SCOPE/);assert.equal(calls.length,2);
 const r=await provider.readObservation('grouped_breakdown',SUPPORT_SCOPE),nodes=admitSupportObservation(r);assert.equal(calls.length,3);assert.equal(decisions.length,3);
 const parent=await createComputationalCapsule(JSON.stringify({kind:'exact_graph',graphText:supportGraph()}));const h=createComputationalRevisionHost({currentPin:()=>parent.expectedDigest,decide:()=> 'allow'});
 const p=await h.preview(parent.capsuleText,parent.expectedDigest,JSON.stringify({kind:'correct',graphText:supportGraph(true,false,50,nodes)}));
 const child=h.apply(await h.approve(p)),v=await verifyComputationalCapsule(child.capsuleText,child.expectedDigest);assert.equal(v.status,'VERIFIED');
 const result=JSON.parse(v.state.result.reportText).receipts;assert.equal(result.find(x=>x.id==='adjusted_change').outcome.value,'-9/200');assert.equal(result.find(x=>x.id==='aggregate_change').outcome.value,'13/120');assert.equal((await verifyComputationalCapsule(parent.capsuleText,parent.expectedDigest)).status,'VERIFIED');
 provider.revoke();await assert.rejects(provider.readObservation('grouped_breakdown',SUPPORT_SCOPE),/STATE/);
});
test('unknown/mismatch/denied/timeout/unsafe resources refuse without fallback',async()=>{
 const files=await coreObservationFiles();let calls=0;const fetchImpl=async url=>{calls++;return new Response(files[new URL(url).pathname],{headers:{'Content-Type':'application/json'}});};
 await assert.rejects(inspectCoreProvider({manifestUrl,decide:()=> 'deny',fetchImpl}));assert.equal(calls,0);
 await assert.rejects(inspectCoreProvider({manifestUrl:origin+'/private',decide:()=> 'allow',fetchImpl}),/URL/);assert.equal(calls,0);
 await assert.rejects(inspectCoreProvider({manifestUrl,decide:()=> 'allow',fetchImpl:async()=>new Response('{}',{headers:{'Content-Type':'application/json'}})}),/MANIFEST/);
 await assert.rejects(inspectCoreProvider({manifestUrl,decide:()=> 'allow',fetchImpl:async url=>new Response(url.endsWith('manifest.json')?files['/agents/agent-manifest.json']:'{}',{headers:{'Content-Type':'application/json'}})}),/CONTRACT/);
 const p=await inspectCoreProvider({manifestUrl,decide:()=> 'allow',fetchImpl:async url=>new Response(files[new URL(url).pathname]+(url.endsWith('.capsule.json')?' ':''),{headers:{'Content-Type':'application/json'}})});
 await assert.rejects(p.readObservation('grouped_breakdown',SUPPORT_SCOPE),/PIN_MISMATCH/);
 await assert.rejects(inspectCoreProvider({manifestUrl,decide:()=> 'allow',timeoutMs:20,fetchImpl:()=>new Promise(()=>{})}),e=>e.code==='CONTACT_TIMEOUT');
 const bad=JSON.parse(files['/agents/agent-manifest.json']);bad.core.observations[0].url='https://other.example/knowledge/grouped-breakdown.capsule.json';await assert.rejects(inspectCoreProvider({manifestUrl,decide:()=> 'allow',fetchImpl:async()=>new Response(JSON.stringify(bad),{headers:{'Content-Type':'application/json'}})}),/OBSERVATION/);
});
test('fixed aggregate scope rejects small cells, invalid totals, unexpected fields and non-synthetic basis',async()=>{
 const r={scope:SUPPORT_SCOPE,authority:'NONE',inputs:JSON.parse(supportGraph(true)).nodes.filter(n=>n.kind==='input').slice(0,8)};
 assert.equal(admitSupportObservation(r).length,8);
 for(const [id,value] of [['bu_total','19'],['bu_ok','21'],['br_ok','63']])assert.throws(()=>admitSupportObservation({...r,inputs:r.inputs.map(n=>n.id===id?{...n,value}:n)}));
 assert.throws(()=>admitSupportObservation({...r,inputs:r.inputs.map(n=>({...n,basis:'private customer data'}))}));
});
