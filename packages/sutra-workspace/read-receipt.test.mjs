import test from 'node:test';import assert from 'node:assert/strict';import {createReadReceipt} from './read-receipt.mjs';
test('read receipt admits only bounded metadata and no arguments or rows',()=>{
 const r=createReadReceipt({peerUrl:'https://peer.test/agents/deadline',name:'deadline',front:'reader',origin:'https://peer.test',digests:{manifest:'a'.repeat(64),definition:'b'.repeat(64)},endpoint:'https://peer.test/api/mcp',protocolVersion:'2026-07-28',tool:'find_open_calls',sequence:1,capturedAt:1,resultDigest:'c'.repeat(64),resultBytes:120});
 assert.equal(r.read.tool,'find_open_calls');assert.equal(JSON.stringify(r).includes('arguments'),false);assert.equal(JSON.stringify(r).includes('content'),false);
});
test('read receipt rejects cross-origin endpoints and invalid digests',()=>{
 assert.throws(()=>createReadReceipt({peerUrl:'https://peer.test/a',name:'peer',front:'reader',origin:'https://peer.test',digests:{manifest:'x',definition:'b'.repeat(64)},endpoint:'https://other.test/mcp',protocolVersion:'2026-07-28',tool:'read',sequence:1,capturedAt:1,resultDigest:'c'.repeat(64),resultBytes:1}));
});
