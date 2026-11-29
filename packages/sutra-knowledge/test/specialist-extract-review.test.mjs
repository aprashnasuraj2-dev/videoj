import test from 'node:test';
import assert from 'node:assert/strict';
import {casePin} from '../pinned-investigation.js';
import {reviewSpecialistExtract} from '../specialist-extract-review.js';
async function fixture(){
 const text='Reported capacity 120 MW';const sourceDigest=await casePin(text);
 const review={sourceDigest,reviewer:'fixture reviewer',scope:'Reported capacity only',omissions:'Other document sections not retained',effectiveAt:'2024-01-01T00:00:00.000Z'};
 for(const k of ['applicability','extraction','methodology','authenticity'])review[k]={state:'SUPPORTED',reason:'Declared fixture review'};
 return {text,sourceDigest,provenance:{version:1,reportPin:await casePin('report'),documentId:'source_1',sourceDigest,rawDigest:await casePin('raw'),requestedUrl:'https://example.org/report',finalUrl:'https://example.org/report',retrievedAt:'2025-01-01T00:00:00.000Z',mediaType:'text/plain',parser:'text/v1',extractionTruncated:true,pages:[],passages:[{start:0,end:text.length,byteStart:0,byteEnd:text.length,page:null,quote:text}]},review,asOf:'2025-01-02T00:00:00.000Z',maxAgeDays:365};
}
test('fresh retrieval cannot rehabilitate stale reporting period',async()=>{
 const x=await fixture(),r=await reviewSpecialistExtract(x);assert.equal(r.freshness,'STALE');assert.equal(r.scope,'BOUNDED_RETAINED_EXTRACT_ONLY');assert.equal(r.decisionAuthority,'NONE');assert.equal(r.extractionTruncated,true);assert.equal(r.reviewerIdentity,'SELF_DECLARED');
});
test('unknown methodology remains an obligation even with fresh effective date',async()=>{
 const x=await fixture();x.review.effectiveAt=x.asOf;x.review.methodology={state:'UNKNOWN',reason:'Sampling method omitted'};
 const r=await reviewSpecialistExtract(x);assert.equal(r.state,'REVIEW_OBLIGATIONS_REMAIN');assert.deepEqual(r.issues,['methodology:UNKNOWN']);assert.equal(r.freshness,'WITHIN_DECLARED_WINDOW');
});
test('tampering, scope omission and mismatched passage refused',async()=>{
 const x=await fixture();await assert.rejects(reviewSpecialistExtract({...x,text:x.text+'!'}),/SPECIALIST_EXTRACT_PIN/);
 await assert.rejects(reviewSpecialistExtract({...x,review:{...x.review,omissions:''}}),/SPECIALIST_REVIEW_SCOPE/);
 x.provenance.passages[0].quote='forged';await assert.rejects(reviewSpecialistExtract(x),/PROVENANCE_SCHEMA/);
});
