import test from 'node:test';
import assert from 'node:assert/strict';
import {casePin} from '../pinned-investigation.js';
import {livingFixture} from '../examples/living-investigation.mjs';
import {createHistoryHostClient} from '../../../apps/sutra-v2/src/history-host.js';
import {createInvestigationHistory,openInvestigationHistory,replayInvestigationHistory,replayHistoryComparison} from '../investigation-history.js';
const append=(h,s,branch,head,v)=>h.append({expectedHistoryPin:s.digest,branch,expectedHead:head,versionText:v.versionText,versionPin:v.digest});
test('multi-generation history, explicit historical fork, sibling conflict and exact restore',async()=>{
 const a=await livingFixture(),b=await livingFixture('finance',{revised:true,previousDigest:a.digest}),c=await livingFixture('finance',{withdraw:true,previousDigest:a.digest}),d=await livingFixture('finance',{irrelevant:true,previousDigest:b.digest});
 const h=await createInvestigationHistory(a.versionText,a.digest),s0=h.snapshot(),s1=await append(h,s0,'main',a.digest,b);
 const s2=await h.fork({expectedHistoryPin:s1.digest,branch:'alternative',fromDigest:a.digest}),s3=await append(h,s2,'alternative',a.digest,c),s4=await append(h,s3,'main',b.digest,d);
 assert.equal(s4.view.versions.length,4);assert.deepEqual(s4.view.branches,[{name:'alternative',head:c.digest},{name:'main',head:d.digest}]);
 const contrast=await h.compareSiblings(a.digest,b.digest,c.digest);assert.equal(contrast.status,'EXPLICIT_CONFLICTS_REQUIRE_REVIEW');
 const recovered=await openInvestigationHistory(s4.historyText,s4.digest);assert.deepEqual(recovered.snapshot(),s4);
 assert.equal(recovered.restore(a.digest).versionText,a.versionText);assert.equal(recovered.restore(b.digest).versionText,b.versionText);
 assert.equal(s0.view.versions.length,1);assert.equal(s4.view.decisionAuthority,'NONE');
});
test('concurrent compare-and-swap allows exactly one update; failure does not poison queue',async()=>{
 const a=await livingFixture(),b=await livingFixture('finance',{revised:true,previousDigest:a.digest}),c=await livingFixture('finance',{withdraw:true,previousDigest:a.digest});
 const h=await createInvestigationHistory(a.versionText,a.digest),s=h.snapshot();
 const results=await Promise.allSettled([append(h,s,'main',a.digest,b),append(h,s,'main',a.digest,c)]);
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);assert.match(results[1].reason.message,/HISTORY_STALE_HISTORY/);
 const current=h.snapshot();assert.equal(current.view.branches[0].head,b.digest);
 await assert.rejects(append(h,current,'main',a.digest,c),/HISTORY_STALE_BRANCH/);assert.deepEqual(h.snapshot(),current);
 const fork=await h.fork({expectedHistoryPin:current.digest,branch:'second',fromDigest:a.digest});
 await append(h,fork,'second',a.digest,c);assert.equal(h.snapshot().view.versions.length,3);
});
test('tampered history, orphan, duplicate, invalid order and unreferenced version refuse',async()=>{
 const a=await livingFixture(),b=await livingFixture('finance',{revised:true,previousDigest:a.digest}),h=await createInvestigationHistory(a.versionText,a.digest);
 const s=await append(h,h.snapshot(),'main',a.digest,b);
 await assert.rejects(replayInvestigationHistory(s.historyText+' ',s.digest),/HISTORY_PIN/);
 for(const edit of [x=>x.versions.reverse(),x=>x.versions.shift(),x=>x.versions.push(x.versions[0]),x=>x.branches[0].head=a.digest,x=>x.branches.push(x.branches[0]),x=>x.result='VERIFIED']){
  const x=JSON.parse(s.historyText);edit(x);const text=JSON.stringify(x);await assert.rejects(replayInvestigationHistory(text,await casePin(text)),/HISTORY_/);
 }
 await assert.rejects(createInvestigationHistory(b.versionText,b.digest),/HISTORY_ROOT/);
});


test('history host checks byte bounds and distinguishes definite refusals from uncertain writes',async()=>{
 const a=await livingFixture(),s=(await createInvestigationHistory(a.versionText,a.digest)).snapshot();
 let calls=0;
 const client=call=>createHistoryHostClient({version:1,call});
 const noCall=client(()=>{calls++;throw Error('unexpected contact');});
 await assert.rejects(noCall.initialize({...s,historyText:'é'.repeat(140000)}),/HISTORY_SIZE/);
 await assert.rejects(noCall.initialize(s,AbortSignal.abort()),/CANCELLED/);
 assert.equal(calls,0);
 for(const error of ['HISTORY_STORE_STALE_OR_ROLLED_BACK_HEAD','HISTORY_STORE_BUSY_OR_CRASHED_LOCK','HISTORY_STORE_ALREADY_INITIALIZED']){
  await assert.rejects(client(()=>({ok:false,error})).append(s.digest,s),{message:error});
 }
 for(const response of [null,{ok:false,error:'HISTORY_HOST_IO'},{ok:true,snapshot:{...s,historyText:'{}'}}]){
  await assert.rejects(client(()=>response).initialize(s),/OUTCOME_UNKNOWN/);
 }
 const control=new AbortController();let start;
 const began=new Promise(resolve=>{start=resolve;});
 const pending=client(()=>{calls++;start();return new Promise(()=>{});}).initialize(s,control.signal);
 await began;control.abort();
 await assert.rejects(pending,/OUTCOME_UNKNOWN/);assert.equal(calls,1);
});
test('history host independently replays views and refuses getters, forged fields and cycles',async()=>{
 const a=await livingFixture(),s=(await createInvestigationHistory(a.versionText,a.digest)).snapshot();
 const client=view=>createHistoryHostClient({version:1,call:()=>({ok:true,snapshot:{...s,view}})});
 const canonical=JSON.parse(JSON.stringify(s.view));
 const reordered=Object.fromEntries(Object.entries(canonical).reverse());
 assert.deepEqual(await client(reordered).read(s.digest),s);
 let accessed=0;const getter={...canonical};
 Object.defineProperty(getter,'digest',{enumerable:true,get(){accessed++;return s.digest;}});
 const cyclic={...canonical};cyclic.branches=cyclic;
 for(const view of [getter,cyclic,{...canonical,decisionAuthority:'APPROVED'},{...canonical,extra:true}]){
  await assert.rejects(client(view).read(s.digest),/VIEW_DIVERGENCE/);
  await assert.rejects(client(view).append(s.digest,s),/OUTCOME_UNKNOWN/);
 }
 assert.equal(accessed,0);
});

test('deep branch comparison derives lowest common ancestor and preserves intermediate reversals',async()=>{
 const a=await livingFixture(),b=await livingFixture('finance',{revised:true,previousDigest:a.digest}),
  c=await livingFixture('finance',{previousDigest:b.digest}),d=await livingFixture('finance',{withdraw:true,previousDigest:a.digest}),
  e=await livingFixture('finance',{withdraw:true,irrelevant:true,previousDigest:d.digest});
 const h=await createInvestigationHistory(a.versionText,a.digest);
 let s=await append(h,h.snapshot(),'main',a.digest,b);s=await append(h,s,'main',b.digest,c);
 s=await h.fork({expectedHistoryPin:s.digest,branch:'alternative',fromDigest:a.digest});
 s=await append(h,s,'alternative',a.digest,d);s=await append(h,s,'alternative',d.digest,e);
 const args={expectedHistoryPin:s.digest,leftVersionPin:c.digest,rightVersionPin:e.digest};
 const compared=await h.compareVersions(args);
 assert.equal(compared.baseDigest,a.digest);assert.equal(compared.relation,'DIVERGED');
 assert.deepEqual(compared.paths,{left:[a.digest,b.digest,c.digest],right:[a.digest,d.digest,e.digest]});
 assert.equal(compared.steps.left.length,2);
 assert.deepEqual(compared.steps.left.map(x=>x.candidates.find(y=>y.id==='secondary_view').outcome),['CONDITIONAL_RESULT_REVERSED','CONDITIONAL_RESULT_REVERSED']);
 assert.equal(compared.outcomes.find(x=>x.id==='secondary_view').base,compared.outcomes.find(x=>x.id==='secondary_view').left);
 assert.equal(compared.changes.some(x=>x.kind==='sources'&&x.id==='secondary'&&x.classification==='LEFT_ONLY'),false);
 assert.equal(compared.decisionAuthority,'NONE');
 assert.deepEqual(h.snapshot(),s);
 assert.deepEqual(await replayHistoryComparison(s.historyText,s.digest,c.digest,e.digest),compared);
 const ancestor=await h.compareVersions({...args,leftVersionPin:b.digest,rightVersionPin:c.digest});
 assert.equal(ancestor.relation,'LEFT_ANCESTOR');assert.deepEqual(ancestor.paths.left,[b.digest]);assert.deepEqual(ancestor.steps.left,[]);
 const reversed=await h.compareVersions({...args,leftVersionPin:c.digest,rightVersionPin:b.digest});
 assert.equal(reversed.relation,'RIGHT_ANCESTOR');
 await assert.rejects(h.compareVersions({...args,rightVersionPin:c.digest}),/HISTORY_COMPARISON_IDENTICAL/);
 await assert.rejects(h.compareVersions({...args,leftVersionPin:'sha256:'+'0'.repeat(64)}),/HISTORY_UNKNOWN_VERSION/);
 await assert.rejects(h.compareVersions({...args,expectedHistoryPin:a.digest}),/HISTORY_STALE_HISTORY/);
 await assert.rejects(replayHistoryComparison(s.historyText+' ',s.digest,c.digest,e.digest),/HISTORY_PIN/);
});
test('comparison never returns a current-head receipt after concurrent history mutation',async()=>{
 const a=await livingFixture(),b=await livingFixture('finance',{revised:true,previousDigest:a.digest});
 const h=await createInvestigationHistory(a.versionText,a.digest),s=await append(h,h.snapshot(),'main',a.digest,b);
 // The comparison may finish before the fork or detect the stale state. Both
 // outcomes must refer to the captured history; no silently rewritten receipt.
 const [compare,fork]=await Promise.allSettled([h.compareVersions({expectedHistoryPin:s.digest,leftVersionPin:a.digest,rightVersionPin:b.digest}),h.fork({expectedHistoryPin:s.digest,branch:'alternate',fromDigest:a.digest})]);
 assert.equal(fork.status,'fulfilled');
 if(compare.status==='fulfilled')assert.equal(compare.value.historyDigest,s.digest);
 else assert.match(compare.reason.message,/HISTORY_STALE_HISTORY/);
 assert.equal(h.snapshot().view.branches.length,2);
});

for(const domain of ['finance','engineering'])test(domain+' private history replay reuses exact parents, isolates siblings and matches full reports',async()=>{
 const a=await livingFixture(domain),b=await livingFixture(domain,{revised:true,previousDigest:a.digest}),
 c=await livingFixture(domain,{revised:true,irrelevant:true,previousDigest:b.digest}),d=await livingFixture(domain,{withdraw:true,previousDigest:a.digest});
 const h=await createInvestigationHistory(a.versionText,a.digest);
 assert.equal(h.diagnostics().newVersions,1);assert.equal(h.diagnostics().retainedVersions,0);
 let s=h.snapshot();const before=h.diagnostics();
 await assert.rejects(h.append({expectedHistoryPin:s.digest,branch:'main',expectedHead:a.digest,versionText:b.versionText+' ',versionPin:b.digest}));
 assert.deepEqual(h.snapshot(),s);assert.deepEqual(h.diagnostics(),before);
 s=await append(h,s,'main',a.digest,b);
 assert.equal(h.diagnostics().newVersions,1);assert.equal(h.diagnostics().retainedVersions,1);
 assert.equal(h.diagnostics().arithmeticExecuted,3);assert.equal(h.diagnostics().arithmeticReused,3);
 s=await append(h,s,'main',b.digest,c);
 assert.equal(h.diagnostics().newVersions,1);assert.equal(h.diagnostics().retainedVersions,2);
 assert.equal(h.diagnostics().arithmeticExecuted,0);assert.equal(h.diagnostics().arithmeticReused,6);
 s=await h.fork({expectedHistoryPin:s.digest,branch:'withdrawal',fromDigest:a.digest});
 assert.equal(h.diagnostics().retainedVersions,3);assert.equal(h.diagnostics().newVersions,0);
 assert.equal(h.diagnostics().arithmeticExecuted,0);assert.equal(h.diagnostics().arithmeticReused,0);
 s=await append(h,s,'withdrawal',a.digest,d);
 assert.equal(h.diagnostics().retainedVersions,3);assert.equal(h.diagnostics().newVersions,1);
 for(const v of [a,b,c,d])assert.deepEqual(h.restore(v.digest).report,v.report);
 assert.deepEqual(await replayInvestigationHistory(s.historyText,s.digest),s.view);
 const cold=await openInvestigationHistory(s.historyText,s.digest);
 assert.deepEqual(cold.snapshot(),s);assert.equal(cold.diagnostics().newVersions,4);assert.equal(cold.diagnostics().retainedVersions,0);
 for(const v of [a,b,c,d])assert.deepEqual(cold.restore(v.digest).report,v.report);
 assert.equal(Object.hasOwn(s,'diagnostics'),false);
});
