import test from 'node:test';import assert from 'node:assert/strict';import {createDeadlinePreset,translationPreset} from './task-presets.mjs';
test('deadline preset freezes one 28-day half-open UTC window',()=>{const p=createDeadlinePreset({startIso:'2026-12-13T05:00:00.000Z'});assert.equal(p.window.startIso,'2026-12-13T05:00:00.000Z');assert.equal(p.window.endExclusiveIso,'2027-01-10T05:00:00.000Z');});
test('translation preset pins the required factual date',()=>assert.equal(translationPreset.requiredDate,'December 20, 2026'));
