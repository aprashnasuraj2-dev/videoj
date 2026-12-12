import test from 'node:test';
import assert from 'node:assert/strict';
import {createTaskBrief,parseTaskBrief,formatTaskBrief} from './task-brief.mjs';
const input={goal:' Plan a reading club ',facts:'3 volunteers',constraints:'No venue budget',outcome:'A four-week schedule'};
test('caller brief round trips and fits the composer without inference',()=>{
 const b=createTaskBrief(input);assert.ok(Object.isFrozen(b));assert.equal(b.goal,'Plan a reading club');assert.deepEqual(parseTaskBrief(JSON.stringify(b)),b);
 assert.match(formatTaskBrief(b),/Caller-provided facts/);const max=createTaskBrief({goal:'x'.repeat(300),facts:'x'.repeat(150),constraints:'x'.repeat(220),outcome:'x'.repeat(220)});assert.ok(formatTaskBrief(max).length<=1000);
});
test('strict task brief rejects unknown fields, duplicate JSON keys, invalid lengths and control text',()=>{
 for(const x of [{...input,extra:'x'},{...input,goal:' '},{...input,outcome:''},{...input,facts:'x'.repeat(151)},{...input,constraints:'a\x00b'}])assert.throws(()=>createTaskBrief(x));
 for(const x of ['{}','{"profile":"sutra-task-brief/v1","profile":"other"}',JSON.stringify({...createTaskBrief(input),credential:'not admitted'}),'x'.repeat(16385)])assert.throws(()=>parseTaskBrief(x));
});
