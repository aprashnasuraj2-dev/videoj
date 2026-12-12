import test from 'node:test';import assert from 'node:assert/strict';
import {resolveTrackedLiteral,exactReferences,migrationClosure} from '../../test/legacy-exact-references.mjs';
const src='apps/sutra-v2/src/',a=src+'main.js',b=src+'event-horizon/workspace.js',c=src+'workspace.js',d=src+'unused.js',tracked=new Set([a,b,c,d]);
test('precise relative import distinguishes duplicate basenames',()=>{
 assert.deepEqual(resolveTrackedLiteral(a,'./event-horizon/workspace.js',tracked),[b]);
 assert.deepEqual(resolveTrackedLiteral(b,'../workspace',tracked),[c]);
 assert.deepEqual(resolveTrackedLiteral(a,'workspace.js',tracked),[]);
 assert.deepEqual(resolveTrackedLiteral(a,'../../../../outside',tracked),[]);
});
test('references preserve exact targets and flag computed imports without guessing',()=>{
 const r=exactReferences(a,"import x from './event-horizon/workspace.js';\nconst m = import('../' + name);\nconst n = import(path);\n",tracked);
 assert.deepEqual(r.references.map(x=>x.target),[b]);assert.ok(r.dynamicLines.includes(3));
});
test('closure retains cycles reachable from active roots, not disconnected sources',()=>{
 const edges=new Map([[a,new Set([b])],[b,new Set([a,c])],[d,new Set([d])]]);
 assert.deepEqual(migrationClosure(tracked,edges,new Set([a])),[b,a,c].sort());
});
