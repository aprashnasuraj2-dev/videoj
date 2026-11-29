import test from 'node:test';import assert from 'node:assert/strict';import {casePin} from '../pinned-investigation.js';import {sealReviewedDraft} from '../reviewed-draft.js';import {compileReviewedExpression} from '../reviewed-expression.js';import {sealInvestigationVersion} from '../investigation-revision.js';import {FACETS} from '../semantic-investigation.js';import {searchSemanticCounterfactualChunk,mergeSemanticCounterfactualChunks,replaySemanticCounterfactualChunks} from '../streaming-counterfactual-search.js';
async function fixture(){
 const question='Does the synthetic relation hold?',type={kind:'ratio',unit:'one',scope:'synthetic',dimension:[0,0,0]},bindings=[],values={a:'1',b:'1',c:'1',d:'1',e:'1',f:'1',limit:'20'},source=[];
 let text='';for(const [id,v] of Object.entries(values)){text+=id+': ';const start=text.length;text+=v;bindings.push({id,sourceId:'record',start,end:text.length,type});text+='; ';}
 const {contractText,pin}=await sealReviewedDraft(JSON.stringify({version:1,question,sources:[{id:'record',lineage:'synthetic',text}],bindings})),forms={product:'[a]*[b]*[c]*[d]*[e]*[f]>[limit]',sum:'[a]+[b]+[c]+[d]+[e]+[f]>[limit]',constant:'[limit]>[a]'};
 const proposals=[],candidates=[];for(const [id,expr] of Object.entries(forms)){proposals.push({id,proposalText:(await compileReviewedExpression(contractText,pin,expr)).proposalText});candidates.push({id,meaning:id,facets:Object.fromEntries(FACETS.map(k=>[k,null]))});}
 const batchText=JSON.stringify({version:1,contractDigest:pin,proposals}),annotationText=JSON.stringify({version:1,contractDigest:pin,batchDigest:await casePin(batchText),candidates});
 return sealInvestigationVersion({contractText,contractPin:pin,batchText,annotationText,annotationPin:await casePin(annotationText)});
}
async function domain(v,n=8){const vals=Array.from({length:n},(_,i)=>(i+1)+'/1'),text=JSON.stringify({version:1,versionDigest:v.digest,axes:['a','b','c','d','e','f'].map(bindingId=>({bindingId,values:vals}))});return {text,pin:await casePin(text)};}
test('streams a 262144-world declared domain without materializing it and can stop on witnesses',async()=>{const v=await fixture(),d=await domain(v),r=await searchSemanticCounterfactualChunk({versionText:v.versionText,versionPin:v.digest,domainText:d.text,domainPin:d.pin,cursor:0,maxEvaluations:128,stopWhenAllPairsFound:true});assert.equal(r.coverage.totalAssignments,262144);assert.ok(r.coverage.evaluatedAssignments<=128);assert.equal(r.coverage.complete,false);assert.equal(r.coverage.complete,false);assert.match(r.qualification,/Absence of a witness is not evidence of equivalence/);assert.ok(r.executions.fresh>0);assert.equal(JSON.stringify(r).length<100000,true);assert.equal(r.decisionAuthority,'NONE');});
test('contiguous resumable chunks merge exactly; incomplete absence never becomes equivalence',async()=>{const v=await fixture(),d=await domain(v,2),a=await searchSemanticCounterfactualChunk({versionText:v.versionText,versionPin:v.digest,domainText:d.text,domainPin:d.pin,cursor:0,maxEvaluations:17}),b=await searchSemanticCounterfactualChunk({versionText:v.versionText,versionPin:v.digest,domainText:d.text,domainPin:d.pin,cursor:a.coverage.nextCursor,maxEvaluations:47}),m=mergeSemanticCounterfactualChunks([a,b]);assert.equal(m.coverage.totalAssignments,64);assert.equal(m.coverage.complete,true);assert.equal(m.coverage.evaluatedAssignments,64);assert.ok(m.witnesses.length>=1);assert.match(m.qualification,/declared finite domain/);
 const short=mergeSemanticCounterfactualChunks([a]);assert.equal(short.coverage.complete,false);assert.match(short.qualification,/never equivalent/);
});
test('resume overlap, domain mismatch, oversized chunk and billion-plus domain refuse',async()=>{const v=await fixture(),d=await domain(v,2),a=await searchSemanticCounterfactualChunk({versionText:v.versionText,versionPin:v.digest,domainText:d.text,domainPin:d.pin,maxEvaluations:10}),overlap=await searchSemanticCounterfactualChunk({versionText:v.versionText,versionPin:v.digest,domainText:d.text,domainPin:d.pin,cursor:5,maxEvaluations:10});assert.throws(()=>mergeSemanticCounterfactualChunks([a,overlap]),/COUNTERFACTUAL_SEARCH_CHUNK_ORDER/);await assert.rejects(searchSemanticCounterfactualChunk({versionText:v.versionText,versionPin:v.digest,domainText:d.text,domainPin:d.pin,maxEvaluations:4097}),/COUNTERFACTUAL_SEARCH_REQUEST/);
 const vals=Array.from({length:32},(_,i)=>(i+1)+'/1'),huge=JSON.stringify({version:1,versionDigest:v.digest,axes:['a','b','c','d','e','f'].map(bindingId=>({bindingId,values:vals}))});await assert.rejects(searchSemanticCounterfactualChunk({versionText:v.versionText,versionPin:v.digest,domainText:huge,domainPin:await casePin(huge)}),/COUNTERFACTUAL_SEARCH_DOMAIN_SIZE/);
});

test('untrusted imported records cannot forge completion, candidate pairs, counters or witnesses',async()=>{
 const v=await fixture(),d=await domain(v,2),input={versionText:v.versionText,versionPin:v.digest,domainText:d.text,domainPin:d.pin};
 const a=await searchSemanticCounterfactualChunk({...input,maxEvaluations:17}),b=await searchSemanticCounterfactualChunk({...input,cursor:17,maxEvaluations:47});
 const actual=mergeSemanticCounterfactualChunks([a,b]);assert.ok(Object.isFrozen(a.coverage));assert.ok(Object.isFrozen(a.pairCoverage[0]));
 assert.throws(()=>mergeSemanticCounterfactualChunks([structuredClone(a)]),/CHUNK_REPLAY_REQUIRED/);
 const replay=async chunks=>{const chunksText=JSON.stringify(chunks);return replaySemanticCounterfactualChunks({...input,chunksText,chunksPin:await casePin(chunksText)});};
 assert.deepEqual(await replay([a,b]),actual);
 for(const edit of [
  c=>{c[0].coverage.nextCursor=64;c[0].coverage.complete=true;},
  c=>{c[0].eligiblePairs=[];},c=>{c[0].pairCoverage=[];},
  c=>{c[0].executions.fresh++;},c=>{c[0].witnesses=[];c[0].qualification='equivalent';},
  c=>{c[1].domainPin='sha256:'+'0'.repeat(64);},c=>{c[0].decisionAuthority='TRUSTED';}
 ]){
  const copy=structuredClone([a,b]);edit(copy);await assert.rejects(replay(copy),/IMPORT_MISMATCH/);
 }
 assert.equal(actual.pairCoverage.every(p=>p.decisive+p.unresolved===64),true);
});
test('partial coverage distinguishes unresolved pairs and honors cancellation and import work limits',async()=>{
 const v=await fixture(),d=await domain(v,2),input={versionText:v.versionText,versionPin:v.digest,domainText:d.text,domainPin:d.pin};
 const a=await searchSemanticCounterfactualChunk({...input,maxEvaluations:3}),merged=mergeSemanticCounterfactualChunks([a]);
 assert.ok(merged.pairCoverage.some(p=>p.status==='INCOMPLETE_SEARCH'));
 const chunksText=JSON.stringify([a]),chunksPin=await casePin(chunksText),controller=new AbortController();controller.abort();
 await assert.rejects(searchSemanticCounterfactualChunk({...input,signal:controller.signal}),/CANCELLED/);
 await assert.rejects(replaySemanticCounterfactualChunks({...input,chunksText,chunksPin,signal:controller.signal}),/CANCELLED/);
 await assert.rejects(replaySemanticCounterfactualChunks({...input,chunksText,chunksPin,maxEvaluations:2}),/IMPORT_LIMIT/);
 await assert.rejects(replaySemanticCounterfactualChunks({...input,chunksText,chunksPin:'sha256:'+'0'.repeat(64)}),/IMPORT_PIN/);
});

test('local merge refuses hostile getters, custom iterators and sparse chunk arrays without inspecting forged properties',async()=>{
 const v=await fixture(),d=await domain(v,2),chunk=await searchSemanticCounterfactualChunk({versionText:v.versionText,versionPin:v.digest,domainText:d.text,domainPin:d.pin,maxEvaluations:3});
 let ran=0;const fake={get version(){ran++;return chunk.version;}};
 assert.throws(()=>mergeSemanticCounterfactualChunks([fake]),/CHUNK_REPLAY_REQUIRED/);
 const getter=[chunk];Object.defineProperty(getter,'0',{enumerable:true,get(){ran++;return chunk;}});
 assert.throws(()=>mergeSemanticCounterfactualChunks(getter),/CHUNK_REPLAY_REQUIRED/);
 const iterable=[chunk];iterable[Symbol.iterator]=function*(){ran++;yield chunk;};
 assert.throws(()=>mergeSemanticCounterfactualChunks(iterable),/CHUNKS/);
 assert.throws(()=>mergeSemanticCounterfactualChunks(Array(1)),/CHUNKS/);
 assert.equal(ran,0);
 assert.equal(mergeSemanticCounterfactualChunks([chunk]).coverage.evaluatedAssignments,3);
});
