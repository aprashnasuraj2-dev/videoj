import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {casePin} from '../pinned-investigation.js';
import {livingFixture} from '../examples/living-investigation.mjs';
import {createInvestigationHistory} from '../investigation-history.js';
import {createReviewedMergeHistory,openReviewedMergeHistory,replayReviewedMergeHistory,verifyReviewedMergeHistoryExtension,REVIEW} from '../reviewed-merge-history.js';
async function fixture(domain='finance'){
 const root=await livingFixture(domain),left=await livingFixture(domain,{revised:true,previousDigest:root.digest}),right=await livingFixture(domain,{withdraw:true,irrelevant:true,previousDigest:root.digest}),child=await livingFixture(domain,{revised:true,irrelevant:true,previousDigest:left.digest});
 const primary=await createInvestigationHistory(root.versionText,root.digest);
 let s=await primary.fork({expectedHistoryPin:primary.snapshot().digest,branch:'alternate',fromDigest:root.digest});
 s=await primary.append({expectedHistoryPin:s.digest,branch:'main',expectedHead:root.digest,versionText:left.versionText,versionPin:left.digest});
 s=await primary.append({expectedHistoryPin:s.digest,branch:'alternate',expectedHead:root.digest,versionText:right.versionText,versionPin:right.digest});
 const h=await createReviewedMergeHistory(s.historyText,s.digest);
 return {root,left,right,child,h,s};
}
function args(f){return {expectedHistoryPin:f.h.snapshot().digest,targetBranch:'main',sourceBranch:'alternate',expectedTargetHead:f.left.digest,expectedSourceHead:f.right.digest,versionText:f.child.versionText,versionPin:f.child.digest};}
async function review(plan){
 const choices=plan.reviewRequired.map(r=>({kind:r.kind,id:r.id,choice:r.childIdentity===r.leftIdentity?'LEFT':r.childIdentity===r.rightIdentity?'RIGHT':r.childIdentity===r.baseIdentity?'BASE':'AUTHORED',childIdentity:r.childIdentity,reason:'Explicitly retain this reviewed child object; both parents remain available.'}));
 const reviewText=JSON.stringify({schema:REVIEW,baseDigest:plan.baseDigest,leftDigest:plan.leftDigest,rightDigest:plan.rightDigest,childDigest:plan.childDigest,choices});
 return {reviewText,reviewPin:await casePin(reviewText)};
}
for(const domain of ['finance','engineering'])test(domain+' reviewed two-parent merge preserves exact conflicting branches, nonconflicting edits and original bytes',async()=>{
 const f=await fixture(domain),before=f.h.snapshot(),a=args(f),plan=await f.h.prepareMerge(a);assert.equal(plan.baseDigest,f.root.digest);
 assert.ok(plan.reviewRequired.some(r=>r.kind==='sources'&&r.id==='secondary'&&r.classification==='CONFLICTING_CHANGES'));
 assert.ok(plan.rows.some(r=>r.id==='context'&&r.classification==='RIGHT_ONLY'&&!r.requiresReview));
 assert.deepEqual(f.h.snapshot(),before);
 const v=await review(plan),after=await f.h.appendReviewedMerge({...a,...v});
 assert.deepEqual(after.view.parents.find(r=>r.digest===f.child.digest).parents,[f.left.digest,f.right.digest]);assert.equal(after.view.merges.length,1);
 assert.equal(f.h.restore(f.left.digest).versionText,f.left.versionText);assert.equal(f.h.restore(f.right.digest).versionText,f.right.versionText);
 assert.deepEqual(after.view.primaryHistory.branches,[{name:'alternate',head:f.right.digest},{name:'main',head:f.child.digest}]);
 assert.equal(f.h.compareAncestry({expectedHistoryPin:after.digest,leftDigest:f.right.digest,rightDigest:f.child.digest}).relation,'LEFT_ANCESTOR');
 const cold=await openReviewedMergeHistory(after.historyText,after.digest);assert.deepEqual(cold.snapshot(),after);
 assert.deepEqual(await replayReviewedMergeHistory(after.historyText,after.digest),after.view);
 assert.deepEqual((await verifyReviewedMergeHistoryExtension({previousText:before.historyText,previousPin:before.digest,nextText:after.historyText,nextPin:after.digest})).addedMergeChildren,[f.child.digest]);
});
test('missing, false, duplicate or repinned merge choices refuse atomically; stale CAS cannot commit',async()=>{
 const f=await fixture(),before=f.h.snapshot(),a=args(f),plan=await f.h.prepareMerge(a),v=await review(plan),original=JSON.parse(v.reviewText);
 for(const edit of [x=>x.choices.pop(),x=>x.choices.push(x.choices[0]),x=>x.choices[0].childIdentity='sha256:'+'0'.repeat(64),x=>x.choices[0].choice='AUTHORED',x=>x.rightDigest=f.root.digest,x=>x.choices[0].reason='']){
  const x=structuredClone(original);edit(x);const reviewText=JSON.stringify(x);await assert.rejects(f.h.appendReviewedMerge({...a,reviewText,reviewPin:await casePin(reviewText)}),/MERGE_HISTORY_/);assert.deepEqual(f.h.snapshot(),before);
 }
 const both=await Promise.allSettled([f.h.appendReviewedMerge({...a,...v}),f.h.appendReviewedMerge({...a,...v})]);assert.equal(both.filter(x=>x.status==='fulfilled').length,1);assert.match(both[1].reason.message,/MERGE_HISTORY_STALE/);
 const after=f.h.snapshot(),raw=JSON.parse(after.historyText);raw.merges=[];
 const stripped=JSON.stringify(raw),strippedPin=await casePin(stripped);
 assert.equal((await replayReviewedMergeHistory(stripped,strippedPin)).merges.length,0);
 await assert.rejects(verifyReviewedMergeHistoryExtension({previousText:after.historyText,previousPin:after.digest,nextText:stripped,nextPin:strippedPin}),/RETROACTIVE_MERGE/);
});
test('criss-cross ancestry exposes multiple nearest common ancestors and refuses implicit merge base selection',async()=>{
 const f=await fixture();let s=await f.h.fork({expectedHistoryPin:f.h.snapshot().digest,branch:'left_saved',fromDigest:f.left.digest});
 const a=args(f),v=await review(await f.h.prepareMerge(a));s=await f.h.appendReviewedMerge({...a,...v});
 const second=await livingFixture('finance',{withdraw:true,irrelevant:true,previousDigest:f.right.digest});
 const b={expectedHistoryPin:s.digest,targetBranch:'alternate',sourceBranch:'left_saved',expectedTargetHead:f.right.digest,expectedSourceHead:f.left.digest,versionText:second.versionText,versionPin:second.digest};
 s=await f.h.appendReviewedMerge({...b,...await review(await f.h.prepareMerge(b))});
 const ancestry=f.h.compareAncestry({expectedHistoryPin:s.digest,leftDigest:f.child.digest,rightDigest:second.digest});assert.equal(ancestry.relation,'DIVERGED');assert.deepEqual(ancestry.commonAncestors,[f.left.digest,f.right.digest].sort());
 const next=await livingFixture('finance',{previousDigest:f.child.digest});
 await assert.rejects(f.h.prepareMerge({expectedHistoryPin:s.digest,targetBranch:'main',sourceBranch:'alternate',expectedTargetHead:f.child.digest,expectedSourceHead:second.digest,versionText:next.versionText,versionPin:next.digest}),/AMBIGUOUS_BASE/);
});
test('independent Python reconstructs two-parent review and refuses repinned altered parent, choice and view',async()=>{
 const cases=[];
 for(const domain of ['finance','engineering']){
  const f=await fixture(domain),a=args(f),v=await review(await f.h.prepareMerge(a)),s=await f.h.appendReviewedMerge({...a,...v});
  cases.push({text:s.historyText,pin:s.digest,view:s.view,expected:'VERIFIED'});
  for(const edit of [x=>x.merges[0].rightDigest=f.root.digest,x=>x.merges[0].baseDigest=f.right.digest,x=>x.merges[0].reviewPin='sha256:'+'0'.repeat(64),x=>x.merges.push(x.merges[0])]){
   const x=JSON.parse(s.historyText);edit(x);const text=JSON.stringify(x);cases.push({text,pin:await casePin(text),view:s.view,expected:'REFUSED'});
  }
  const view=structuredClone(s.view);view.merges[0].conflicts=[];cases.push({text:s.historyText,pin:s.digest,view,expected:'REFUSED'});
 }
 const script='import json,sys\nfrom verify_reviewed_merge_history import verify\nrows=json.load(sys.stdin)\nresults=[verify(x["text"].encode(),x["pin"],x["view"])["status"] for x in rows]\nprint(json.dumps(results))\nsys.exit(0 if results==[x["expected"] for x in rows] else 1)';
 const p=spawnSync('python3',['-c',script],{cwd:fileURLToPath(new URL('../reference/',import.meta.url)),input:JSON.stringify(cases),encoding:'utf8',timeout:30000,maxBuffer:1048576});assert.equal(p.status,0,p.stderr||p.stdout||String(p.error));
});

import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {openLocalHistoryStore,openLocalReviewedMergeStore,createFlockedHistoryStore} from '../local-history-store.mjs';
import {createDurableReviewedMergeHistory,openDurableReviewedMergeHistory} from '../durable-reviewed-merge-history.mjs';
async function durableFixture(t){
 const dir=await mkdtemp(join(tmpdir(),'sutra-reviewed-merge-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const path=join(dir,'merged'),f=await fixture(),a=args(f),v=await review(await f.h.prepareMerge(a)),before=f.h.snapshot(),after=await f.h.appendReviewedMerge({...a,...v});
 const host=await createDurableReviewedMergeHistory(path);assert.deepEqual(await host.initializePrimary({historyText:f.s.historyText,historyPin:f.s.digest}),before);
 return {dir,path,f,before,after,host,a,v};
}
test('durable merge host preserves secondary parents and exact review across reopen; profile confusion refuses',async t=>{
 const {dir,path,f,before,after,host,a,v}=await durableFixture(t);
 const old=join(dir,'old');await createFlockedHistoryStore(old);await assert.rejects(openLocalReviewedMergeStore(old),/HISTORY_STORE_PROFILE/);
 await assert.rejects(openLocalHistoryStore(path,{lockMode:'kernel-flock'}),/HISTORY_STORE_PROFILE/);
 assert.deepEqual(await host.appendReviewedMerge({...a,...v}),after);
 const reopened=await openDurableReviewedMergeHistory(path);
 assert.deepEqual(await reopened.read(after.digest),after);
 assert.equal((await reopened.restore({expectedHistoryPin:after.digest,versionPin:f.right.digest})).versionText,f.right.versionText);
 assert.equal((await reopened.compareAncestry({expectedHistoryPin:after.digest,leftDigest:f.right.digest,rightDigest:f.child.digest})).relation,'LEFT_ANCESTOR');
 await assert.rejects(reopened.appendReviewedMerge({...a,...v}),/HISTORY_STORE_STALE_OR_ROLLED_BACK_HEAD/);
 const stripped=JSON.parse(after.historyText);stripped.merges=[];const text=JSON.stringify(stripped);
 await assert.rejects(reopened.appendSnapshot({expectedHistoryPin:after.digest,historyText:text,historyPin:await casePin(text)}),/RETROACTIVE_MERGE/);
 assert.deepEqual(await reopened.read(after.digest),after);
});
function childAppend(dir,args,phase=null){
 const url=new URL('../local-history-store.mjs',import.meta.url).href;
 const code=`import fs from 'node:fs/promises';import {syncBuiltinESMExports} from 'node:module';
 const phase=process.argv[2],realLink=fs.link,realRename=fs.rename;
 const die=()=>process.kill(process.pid,'SIGKILL');
 if(phase!=='none'){fs.link=async(a,b)=>{if(phase==='before_link'&&String(b).includes('/history-'))die();return realLink(a,b);};fs.rename=async(a,b)=>{if(String(b).endsWith('/HEAD')&&phase==='before_head')die();const r=await realRename(a,b);if(String(b).endsWith('/HEAD')&&phase==='after_head')die();return r;};syncBuiltinESMExports();}
 const {openLocalReviewedMergeStore}=await import(${JSON.stringify(url)});let input='';for await(const c of process.stdin)input+=c;
 try{const s=await openLocalReviewedMergeStore(process.argv[1]),r=await s.append(JSON.parse(input));console.log(JSON.stringify({ok:true,digest:r.digest}));}catch(e){console.log(JSON.stringify({ok:false,message:e.message}));}`;
 return new Promise((resolve,reject)=>{const p=spawn(process.execPath,['--input-type=module','-e',code,dir,phase??'none'],{stdio:['pipe','pipe','pipe']});let out='',err='';p.stdout.on('data',x=>out+=x);p.stderr.on('data',x=>err+=x);p.on('error',reject);p.on('close',(code,signal)=>{try{if(phase){assert.equal(signal,'SIGKILL',err+' '+out);resolve(null);}else{assert.equal(code,0,err);resolve(JSON.parse(out));}}catch(e){reject(e);}});p.stdin.end(JSON.stringify(args));});
}
test('distinct reviewed merge writers contend across actual separate OS processes',async t=>{
 const {path,f,before,after,host}=await durableFixture(t),h=await openReviewedMergeHistory(before.historyText,before.digest);
 const alternative=await livingFixture('finance',{withdraw:true,irrelevant:true,previousDigest:f.left.digest});
 const a={...args(f),expectedHistoryPin:before.digest,versionText:alternative.versionText,versionPin:alternative.digest};
 const b=await h.appendReviewedMerge({...a,...await review(await h.prepareMerge(a))});
 const request=s=>({expectedHead:before.digest,nextText:s.historyText,nextPin:s.digest});
 const results=await Promise.all([childAppend(path,request(after)),childAppend(path,request(b))]);
 assert.equal(results.filter(x=>x.ok).length,1);const winner=results.find(x=>x.ok);assert.match(results.find(x=>!x.ok).message,/HISTORY_STORE_(BUSY_OR_CRASHED_LOCK|STALE_OR_ROLLED_BACK_HEAD)/);
 const actual=await host.read(winner.digest);assert.equal(actual.view.merges.length,1);assert.equal(actual.view.merges[0].rightDigest,f.right.digest);
});
for(const phase of ['before_link','before_head','after_head'])test('reviewed merge real killed writer '+phase+' retains one exact graph and releases kernel lock',async t=>{
 const {path,before,after,host}=await durableFixture(t),request={expectedHead:before.digest,nextText:after.historyText,nextPin:after.digest},marker=await readFile(join(path,'WRITE.lock'),'utf8');
 await childAppend(path,request,phase);
 const published=phase==='after_head'?after:before,reopened=await openDurableReviewedMergeHistory(path);
 assert.deepEqual(await reopened.read(published.digest),published);
 if(phase==='after_head')await assert.rejects(reopened.appendSnapshot({expectedHistoryPin:before.digest,historyText:after.historyText,historyPin:after.digest}),/STALE_OR_ROLLED_BACK_HEAD/);
 else assert.deepEqual(await reopened.appendSnapshot({expectedHistoryPin:before.digest,historyText:after.historyText,historyPin:after.digest}),after);
 assert.deepEqual(await host.read(after.digest),after);assert.equal(await readFile(join(path,'WRITE.lock'),'utf8'),marker);
});
