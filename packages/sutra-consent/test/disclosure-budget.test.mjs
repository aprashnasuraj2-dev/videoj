import test from 'node:test';import assert from 'node:assert/strict';
import {createDisclosureBudget} from '../disclosure-budget.js';
import {createDisclosureConsentInspector} from '../index.js';
const classes=n=>({metadata:n,source_text:n,raw_binding:n,derived_result:n,private_field:n});
test('repeated and changing-recipient reservations consume global, recipient and class limits',()=>{
 const b=createDisclosureBudget({maxBytes:12,maxFields:4,perRecipientBytes:8,perRecipientFields:3,maxClassBytes:classes(8)});
 b.reserve({recipient:'a',bytes:4,fields:1,exposureClass:'raw_binding'});b.reserve({recipient:'a',bytes:4,fields:1,exposureClass:'raw_binding'});
 assert.throws(()=>b.reserve({recipient:'a',bytes:1,fields:1,exposureClass:'metadata'}),e=>e.code==='EXHAUSTED');
 b.reserve({recipient:'b',bytes:4,fields:1,exposureClass:'metadata'});assert.equal(b.snapshot().used.bytes,12);
 assert.throws(()=>b.reserve({recipient:'c',bytes:1,fields:1,exposureClass:'metadata'}),e=>e.code==='EXHAUSTED');
});
test('parallel unknown outcomes retain conservative cumulative reservations',async()=>{
 const b=createDisclosureBudget({maxBytes:8,maxFields:3,perRecipientBytes:8,perRecipientFields:3,maxClassBytes:classes(8)});
 const results=await Promise.allSettled(Array.from({length:3},async()=>{b.reserve({recipient:'same',bytes:4,fields:1,exposureClass:'private_field'});await Promise.resolve();throw Error('remote unknown');}));
 assert.equal(results.filter(x=>x.status==='rejected'&&x.reason?.code==='EXHAUSTED').length,1);assert.equal(b.snapshot().used.bytes,8);
});
test('consent accounting uses UTF-8 bytes and refuses unaccounted exact disclosure before effect',async()=>{
 const b=createDisclosureBudget({maxBytes:4,maxFields:1,perRecipientBytes:4,perRecipientFields:1,maxClassBytes:classes(4)}),inspector=createDisclosureConsentInspector({decide:()=> 'allow',budget:b,exposureClass:'private_field'});let effects=0;
 const intent={operation:'model_inference',destination:'provider-a',purpose:'test',disclosure:['value'],planPin:'sha256:'+'a'.repeat(64),preview:{value:'𐐀'}};
 await inspector.perform(intent,async()=>{effects++;});assert.equal(effects,1);assert.equal(b.snapshot().used.bytes,4);
 const next=createDisclosureConsentInspector({decide:()=> 'allow',budget:b,exposureClass:'private_field'});
 await assert.rejects(next.perform({...intent,destination:'provider-b',planPin:'sha256:'+'b'.repeat(64),preview:{value:'x'}},async()=>{effects++;}),e=>e.code==='EXHAUSTED');assert.equal(effects,1);
 const strict=createDisclosureConsentInspector({decide:()=> 'allow',budget:createDisclosureBudget({maxBytes:4,maxFields:1,perRecipientBytes:4,perRecipientFields:1,maxClassBytes:classes(4)})});
 await assert.rejects(strict.perform({...intent,preview:undefined},async()=>{effects++;}),e=>e.code==='DISCLOSURE_ACCOUNTING_REQUIRED');assert.equal(effects,1);
});

test('recipient cardinality is bounded without resetting cumulative disclosure',()=>{
 const b=createDisclosureBudget({maxBytes:100,maxFields:10,perRecipientBytes:100,perRecipientFields:10,maxClassBytes:classes(100),maxRecipients:2});
 const request={bytes:1,fields:1,exposureClass:'metadata'};
 b.reserve({...request,recipient:'a'});b.reserve({...request,recipient:'b'});
 assert.throws(()=>b.reserve({...request,recipient:'c'}),e=>e.code==='RECIPIENT_LIMIT');
 b.reserve({...request,recipient:'a'});assert.equal(b.snapshot().used.fields,3);assert.equal(b.snapshot().recipients.length,2);
});
test('disclosure request rejects accessors, extra fields and malformed Unicode before charging',()=>{
 const b=createDisclosureBudget({maxBytes:100,maxFields:10,perRecipientBytes:100,perRecipientFields:10,maxClassBytes:classes(100)});let reads=0;
 const request={recipient:'a',bytes:1,fields:1,exposureClass:'metadata'};
 assert.throws(()=>b.reserve({...request,get bytes(){reads++;return 1;}}),e=>e.code==='REQUEST');
 assert.equal(reads,0);assert.throws(()=>b.reserve({...request,secret:'not metadata'}),e=>e.code==='REQUEST');
 assert.throws(()=>b.reserve({...request,recipient:'\ud800'}),e=>e.code==='REQUEST');
 assert.equal(b.snapshot().sequence,0);b.reserve(request);assert.equal(b.snapshot().sequence,1);
});
