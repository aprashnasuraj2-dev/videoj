import test from 'node:test';import assert from 'node:assert/strict';
import {casePin} from '../pinned-investigation.js';
import {createPathwayReviewHost} from '../semantic-pathway-review-host.js';
import {PATHWAYS} from '../semantic-input-pathways.js';
import {sealReviewedDraft} from '../reviewed-draft.js';
import {reviewSpecialistContract} from '../specialist-review-bundle.js';
const type={kind:'count',unit:'items',scope:'same_measure',dimension:[0,0,0]};
function payloads(){
 const text='10; 20',question='Is current greater than prior?',source={id:'s',text,lineage:'fixture'},bindings=[{id:'a',sourceId:'s',start:0,end:2,type},{id:'b',sourceId:'s',start:4,end:6,type}],evidence={version:1,question,sources:[source],bindings},roles={left:'b',right:'a'},mode='DIRECT_COMPARISON',operator='>';
 return {structured_table:{version:2,question,source,bindingColumns:['id','sourceId','start','end','type'],bindingRows:bindings.map(b=>[b.id,b.sourceId,b.start,b.end,b.type]),mode,operator,columns:['role','bindingId'],rows:Object.entries(roles)},template_rule:{version:2,evidence,template:mode,operator,arguments:roles},user_expression:{version:2,evidence,declaredMode:mode,operator,roles,expression:'[b]>[a]'},document_extract:{version:2,question,document:source,relationship:{mode,operator},selections:{left:{bindingId:'b',start:4,end:6,type},right:{bindingId:'a',start:0,end:2,type}}},model_proposal:{version:2,authority:'UNTRUSTED_PROPOSAL',reviewedEvidence:evidence,proposal:{mode,operator,roles}}};
}
async function input(pathway){const payloadText=JSON.stringify(payloads()[pathway]);return {pathway,payloadText,payloadPin:await casePin(payloadText)};}
test('all five pathways require one-shot local review before same contract convergence',async()=>{
 const seen=[],host=createPathwayReviewHost({decide:p=>{seen.push(p);return 'allow';}}),rows=[];
 for(const path of PATHWAYS){const plan=await host.prepare(await input(path),path==='model_proposal'?{providerReceiptDigest:await casePin('retained provider receipt'),knownCostMicros:4,maximumCostMicros:5}:{});const token=await host.review(plan);rows.push(host.execute(token));assert.throws(()=>host.execute(token),/PATHWAY_HOST_APPROVAL/);await assert.rejects(host.review(plan),/PATHWAY_HOST_PLAN/);}
 assert.equal(seen.length,5);assert.equal(host.compare(rows).status,'CONVERGED');assert.throws(()=>host.compare(rows.map(x=>structuredClone(x))),/PATHWAY_HOST_REVIEW_REQUIRED/);
});
test('expired, denied, revoked or unbound model-review receipts refuse',async()=>{
 let time=100,answer='allow';const host=createPathwayReviewHost({decide:()=>answer,now:()=>time,ttlMs:20});
 await assert.rejects(host.prepare(await input('model_proposal')),/PATHWAY_HOST_RECEIPT/);
 let plan=await host.prepare(await input('template_rule'));await assert.rejects(host.review(structuredClone(plan)),/PATHWAY_HOST_PLAN/);
 let token=await host.review(plan);time=120;assert.throws(()=>host.execute(token),/PATHWAY_HOST_STALE/);
 plan=await host.prepare(await input('template_rule'));token=await host.review(plan);host.revoke();assert.throws(()=>host.execute(token),/PATHWAY_HOST_STALE/);
 answer='deny';plan=await host.prepare(await input('template_rule'));assert.equal((await host.review(plan)).status,'REFUSED');
});
test('specialist bundle rejects omitted source and keeps non-provenanced source unresolved',async()=>{
 const s=await sealReviewedDraft(JSON.stringify(payloads().template_rule.evidence)),c=JSON.parse(s.contractText);
 const review={version:1,domain:'medical_research',objective:'Compare reported aggregate evidence, not clinical decisions',contractPin:s.pin,asOf:'2026-11-29T00:00:00.000Z',maxAgeDays:365,reviews:[{sourceId:'s',review:{sourceDigest:c.sources[0].digest}}]};
 async function run(r){const reviewText=JSON.stringify(r);return reviewSpecialistContract({contractText:s.contractText,contractPin:s.pin,reviewText,reviewPin:await casePin(reviewText)});}
 const result=await run(review);assert.equal(result.clinicalAuthority,'NONE');assert.equal(result.state,'SOURCE_REVIEW_INCOMPLETE');assert.deepEqual(result.pending,['s']);
 await assert.rejects(run({...review,reviews:[]}),/SPECIALIST_BUNDLE_SCHEMA/);
 await assert.rejects(run({...review,reviews:[{sourceId:'s',review:{sourceDigest:'sha256:'+'0'.repeat(64)}}]}),/SPECIALIST_BUNDLE_SOURCE/);
});

test('complete declared source review cannot certify bindings outside retained reviewed passages',async()=>{
 const draft=payloads().template_rule.evidence,source=draft.sources[0],sourceDigest=await casePin(source.text),p={version:1,reportPin:await casePin('report'),documentId:'source_1',sourceDigest,rawDigest:sourceDigest,requestedUrl:'https://example.org/report',finalUrl:'https://example.org/report',retrievedAt:'2026-11-27T00:00:00.000Z',mediaType:'text/plain',parser:'fixture/v1',extractionTruncated:false,pages:[],passages:[{start:0,end:2,byteStart:0,byteEnd:2,page:null,quote:'10'}]};source.provenance=p;
 const sealed=await sealReviewedDraft(JSON.stringify(draft)),review={sourceDigest,reviewer:'Self declared reviewer',scope:'Only retained passage',omissions:'Second number not reviewed',effectiveAt:'2026-11-27T00:00:00.000Z'};
 for(const k of ['applicability','extraction','methodology','authenticity'])review[k]={state:'SUPPORTED',reason:'Declared review only'};
 const body={version:1,domain:'engineering',objective:'Compare two declared counts',contractPin:sealed.pin,asOf:'2026-11-29T00:00:00.000Z',maxAgeDays:365,reviews:[{sourceId:'s',review}]};const reviewText=JSON.stringify(body),r=await reviewSpecialistContract({contractText:sealed.contractText,contractPin:sealed.pin,reviewText,reviewPin:await casePin(reviewText)});
 assert.equal(r.state,'SOURCE_REVIEW_INCOMPLETE');assert.deepEqual(r.assessments[0].uncoveredBindingIds,['b']);assert.equal(r.professionalAuthority,'NONE');
});
