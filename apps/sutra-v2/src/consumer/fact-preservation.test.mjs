import {test} from 'node:test';import assert from 'node:assert/strict';import {reviewSourceDetails} from './fact-preservation.mjs';
test('changed year is a conflict while omission without replacement remains review',()=>{
 const changed=reviewSourceDetails('Translate: deadline 20 December 2026','Deadline 20 December 2024');assert.ok(changed.conflicts.some(x=>x.category==='date'||x.category==='year'));
 const omitted=reviewSourceDetails('Simplify the text from 2026','Simplified text');assert.equal(omitted.conflicts.length,0);assert.ok(omitted.reviews.some(x=>x.value==='2026'));
});
test('equivalent common date formats preserve the normalized date',()=>{
 const r=reviewSourceDetails('Rewrite: deadline 20 December 2026','Deadline: 2026-12-20.');assert.equal(r.conflicts.filter(x=>x.category==='date').length,0);assert.equal(r.reviews.filter(x=>x.category==='date').length,0);
});
test('currency units identifiers and numeric limits are checked locally',()=>{
 const q='Rewrite: invoice INV-814021 is NPR 11,200, speed 65 Mbps, maximum 10 users.';
 const good=reviewSourceDetails(q,'Invoice INV-814021: NPR 11200, 65 Mbps, maximum 10 users.');assert.equal(good.conflicts.length,0);
 const bad=reviewSourceDetails(q,'Invoice INV-999999: NPR 12000, 100 Mbps, maximum 12 users.');for(const category of ['identifier','currencyAmount','unitValue','constraint'])assert.ok(bad.conflicts.some(x=>x.category===category),category);
});
test('general questions are ignored unless they contain explicit constraints',()=>{
 assert.equal(reviewSourceDetails('Compare 2026 and 2027','2027'),null);
 const r=reviewSourceDetails('Recommend a laptop. Maximum 200000 JPY and at least 16 GB RAM.','A laptop with 8 GB RAM costs 150000 JPY.');assert.ok(r.findings.length);assert.ok(r.conflicts.some(x=>x.category==='constraint'||x.category==='unitValue'));
});
test('unsupported sizes and transformations without source details do not create false evidence',()=>{
 assert.equal(reviewSourceDetails('Translate: hello','Bonjour'),null);assert.equal(reviewSourceDetails('Translate 2026','x'.repeat(16001)),null);
});


test('currency identity is preserved instead of comparing only the numeric amount',()=>{
 const wrong=reviewSourceDetails('Rewrite: package price is NPR 11,200.','Package price is USD 11,200.');
 assert.ok(wrong.conflicts.some(x=>x.category==='currencyAmount'&&x.value==='NPR:11200'));
 const equivalent=reviewSourceDetails('Rewrite: package price is USD 100.','Package price is $100.');
 assert.equal(equivalent.conflicts.filter(x=>x.category==='currencyAmount').length,0);
 assert.equal(equivalent.reviews.filter(x=>x.category==='currencyAmount').length,0);
 const nepali=reviewSourceDetails('Rewrite: fee is रु. 1,130.','Fee remains NPR 1130.');
 assert.equal(nepali.conflicts.filter(x=>x.category==='currencyAmount').length,0);
});

test('impossible calendar dates are not normalized as preserved facts',()=>{
 const r=reviewSourceDetails('Rewrite: invalid placeholder date 31 February 2026 and valid date 28 February 2026.','Valid date 2026-02-28.');
 assert.equal(r.findings.some(x=>x.category==='date'&&x.value==='2026-02-31'),false);
 assert.equal(r.conflicts.filter(x=>x.category==='date').length,0);
});


test('derived arithmetic answers do not create false source-preservation conflicts',()=>{
 assert.equal(reviewSourceDetails('What is 17 plus 25? Reply with only the number.','42'),null);
 assert.equal(reviewSourceDetails('Calculate 125 * 8. Reply with only the number.','1000'),null);
 const transformed=reviewSourceDetails('Rewrite: keep values 17 and 25 only.','Keep 42 only.');
 assert.ok(transformed.conflicts.some(x=>x.category==='number'),'Transformations must still preserve supplied source numbers.');
});
