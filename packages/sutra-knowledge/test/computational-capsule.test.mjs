import test from 'node:test';
import assert from 'node:assert/strict';
import {createComputationalCapsule,verifyComputationalCapsule,previewComputationalRevision,createComputationalRevisionHost,capsuleDigest} from '../proof-capsule.js';
import {createInvestigationHistory} from '../investigation-history.js';
import {livingFixture} from '../examples/living-investigation.mjs';
import {casePin} from '../pinned-investigation.js';
const graph=n=>JSON.stringify({schemaVersion:1,nodes:[{id:'a',kind:'input',value:String(n),dimension:[0,0,0],basis:'declared synthetic measurement'},{id:'b',kind:'input',value:'3',dimension:[0,0,0],basis:'declared threshold'},{id:'claim',kind:'constraint',op:'gt',args:['a','b']}]});
const root=n=>JSON.stringify({kind:'exact_graph',graphText:graph(n)});
const verify=c=>verifyComputationalCapsule(c.capsuleText,c.expectedDigest);
const correct=n=>JSON.stringify({kind:'correct',graphText:graph(n)});
test('v2 graph capsule derives typed pins, dependencies and results; exact parent survives correction and fork',async()=>{
 const a=await createComputationalCapsule(root(2)),r=await verify(a);
 assert.equal(r.status,'VERIFIED');assert.equal(r.parentDigest,null);assert.equal(r.state.evidencePins.length,2);assert.deepEqual(r.state.operations.find(x=>x.id==='claim').dependencies,['a','b']);
 const p=await previewComputationalRevision(a.capsuleText,a.expectedDigest,correct(4)),b=await verify(p.child);
 assert.equal(b.status,'VERIFIED');assert.equal(b.parentDigest,a.expectedDigest);assert.deepEqual(p.impact.affected,['a','claim']);assert.deepEqual(p.impact.unaffected,['b']);
 assert.equal(JSON.parse(p.before.reportText).receipts.find(x=>x.id==='claim').outcome.status,'constraint_refuted');
 assert.equal(JSON.parse(p.after.reportText).receipts.find(x=>x.id==='claim').outcome.status,'constraint_satisfied');
 const fork=await previewComputationalRevision(p.child.capsuleText,p.child.expectedDigest,'{"kind":"fork"}');
 assert.notEqual(fork.child.expectedDigest,p.child.expectedDigest);assert.deepEqual(fork.before,fork.after);assert.deepEqual(await verify(a),r);
});
test('independent retained pin and full replay reject tampering, forged results, unknown permission and excessive history',async()=>{
 const a=await createComputationalCapsule(root(2));assert.equal((await verifyComputationalCapsule(a.capsuleText+' ',a.expectedDigest)).reason,'PIN_MISMATCH');
 const e=JSON.parse(a.capsuleText),p=JSON.parse(e.payloadText);p.disclosure.authority='ALL';e.payloadText=JSON.stringify(p);e.payloadDigest=await capsuleDigest(new TextEncoder().encode(e.payloadText));const forged=JSON.stringify(e);
 assert.equal((await verifyComputationalCapsule(forged,await capsuleDigest(new TextEncoder().encode(forged)))).reason,'REPLAY_MISMATCH');
 await assert.rejects(createComputationalCapsule('{"kind":"exact_graph","graphText":"{}","approved":true}'),/ROOT/);
 let c=a;for(let i=0;i<4;i++)c=(await previewComputationalRevision(c.capsuleText,c.expectedDigest,'{"kind":"fork"}')).child;
 await assert.rejects(previewComputationalRevision(c.capsuleText,c.expectedDigest,'{"kind":"fork"}'),/HISTORY_LIMIT/);
});
test('host review denies forged and reused tokens, rejects stale parent, explicit adoption preserves original',async()=>{
 const a=await createComputationalCapsule(root(2));let current=a.expectedDigest,decision='deny';
 const host=createComputationalRevisionHost({currentPin:()=>current,decide:()=>decision});
 const p=await host.preview(a.capsuleText,a.expectedDigest,correct(4));assert.equal(await host.approve(p),null);assert.throws(()=>host.apply(p),/APPROVAL/);
 decision='allow';const p2=await host.preview(a.capsuleText,a.expectedDigest,correct(4)),token=await host.approve(p2);current='sha256:'+'0'.repeat(64);assert.throws(()=>host.apply(token),/STALE_PARENT/);
 current=a.expectedDigest;const p3=await host.preview(a.capsuleText,a.expectedDigest,correct(4)),t=await host.approve(p3);const child=host.apply(t);assert.throws(()=>host.apply(t),/APPROVAL/);assert.equal((await verify(child)).status,'VERIFIED');assert.equal((await verify(a)).status,'VERIFIED');
});
test('reviewed history carries actual source pins and supports canonical branch and evidence withdrawal',async()=>{
 const v=await livingFixture(),h=(await createInvestigationHistory(v.versionText,v.digest)).snapshot();
 const a=await createComputationalCapsule(JSON.stringify({kind:'reviewed_history',historyText:h.historyText,historyPin:h.digest})),r=await verify(a);
 assert.equal(r.status,'VERIFIED');assert.ok(r.state.evidencePins.some(x=>x.id==='primary'));
 const branch=await previewComputationalRevision(a.capsuleText,a.expectedDigest,JSON.stringify({kind:'fork',branch:'alternate',fromDigest:v.digest}));
 const raw=JSON.parse(JSON.parse(v.versionText).contractText),source=raw.sources.find(s=>s.id==='secondary');
 const planText=JSON.stringify({version:1,parentDigest:v.digest,operations:[{kind:'withdraw',sourceId:source.id,previousDigest:source.digest}]});
 const c=await previewComputationalRevision(branch.child.capsuleText,branch.child.expectedDigest,JSON.stringify({kind:'correct',branch:'alternate',expectedHead:v.digest,planText,planPin:await casePin(planText)}));
 const b=await verify(c.child);assert.equal(b.status,'VERIFIED');assert.equal(b.state.result.versions.length,2);assert.equal(b.state.result.branches.find(x=>x.name==='main').head,v.digest);assert.ok(b.state.obligations.some(x=>x.status==='BLOCKED_MISSING_INPUT'));
});

import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
test('actual generalized graph capsule receipts replay with independent Python Fraction/hashlib verifier',async()=>{
 const parent=await createComputationalCapsule(root(2)),child=(await previewComputationalRevision(parent.capsuleText,parent.expectedDigest,correct(4))).child;
 const a=await verify(parent),b=await verify(child);
 const cases=[{id:'original',graph:a.state.graphText,report:a.state.result.reportText,expected:true},{id:'revised',graph:b.state.graphText,report:b.state.result.reportText,expected:true},{id:'stale',graph:b.state.graphText,report:a.state.result.reportText,expected:false}];
 const dir=mkdtempSync(join(tmpdir(),'sutra-computational-capsule-'));
 try{const path=join(dir,'cases.json');writeFileSync(path,JSON.stringify({cases}));const p=spawnSync('python3',[fileURLToPath(new URL('../reference/verify.py',import.meta.url)),path],{encoding:'utf8',timeout:30000,maxBuffer:1048576});assert.equal(p.status,0,p.stderr||String(p.error));assert.deepEqual(JSON.parse(p.stdout).cases.map(x=>x.accepted),[true,true,false]);}finally{rmSync(dir,{recursive:true,force:true});}
});
