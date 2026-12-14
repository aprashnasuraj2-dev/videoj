import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reviewSourceDetails} from './fact-preservation.mjs';
test('detects changed year in literal transformation',()=>{const r=reviewSourceDetails('Translate: deadline 20 December 2026','Deadline 20 December 2024');assert.deepEqual(r.missing,['2026']);assert.deepEqual(r.additional,['2024']);});
test('year retained across changed date format',()=>{const r=reviewSourceDetails('Rewrite: 20 December 2026','2026-12-20');assert.deepEqual(r.missing,[]);assert.deepEqual(r.additional,[]);});
test('general questions and unsupported input are not scored',()=>{assert.equal(reviewSourceDetails('Compare 2026 and 2027','2027'),null);assert.equal(reviewSourceDetails('Translate: hello','Bonjour'),null);assert.equal(reviewSourceDetails('Translate 2026','x'.repeat(16001)),null);});
test('omission is flagged for review rather than a factual verdict',()=>{const r=reviewSourceDetails('Simplify the text from 2026','Simplified text');assert.deepEqual(r.missing,['2026']);assert.equal(r.kind,'literal-year-review');});
