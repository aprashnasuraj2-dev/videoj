import test from 'node:test';import assert from 'node:assert/strict';import {createEvidenceLedger} from './evidence-ledger.mjs';
test('evidence ledger separates user, deterministic, external and model material',()=>{
 const r=createEvidenceLedger({question:'Choose a plan',answer:'Plan A',observedAt:123,result:{groundedDecision:{winner:'A'},completedPeerInvocations:[{origin:'https://peer.example',name:'peer'}],peerContributions:[{text:'External observation',origin:'https://peer.example',name:'peer',front:'reader',digests:{definition:'a'.repeat(64)}}],peerReadReceipts:[{origin:'https://records.example',name:'records',endpoint:'https://records.example/mcp',tool:'read',capturedAt:120,resultDigest:'b'.repeat(64),digests:{definition:'c'.repeat(64)}}],mcpObservations:[{origin:'https://records.example',endpoint:'https://records.example/mcp',items:[{id:'1',excerpt:'record'}]}]},sourceReview:null});
 assert.deepEqual(r.entries.map(x=>x.kind),['user','deterministic','external','external','model']);assert.equal(r.entries[2].status,'unverified-external');assert.equal(r.entries.at(-1).status,'unverified-model');
});
test('source consistency review never becomes truth verification',()=>{
 const sourceReview={conflicts:[],findings:[]};const r=createEvidenceLedger({question:'Rewrite 2026',answer:'2026',result:{},sourceReview,observedAt:1});const x=r.entries.find(x=>x.id==='source-review');assert.equal(x.status,'consistency-review');assert.doesNotMatch(x.status,/verified/i);
});


test('authorization boundary is explicit and integrity is not truth',()=>{const r=createEvidenceLedger({question:'q',answer:'a',observedAt:200,result:{completedPeerInvocations:[{origin:'https://peer.example',name:'net'}],peerContributions:[{text:'claim',origin:'https://peer.example',name:'net',front:'reader',digests:{definition:'d'.repeat(64)}}],peerReadReceipts:[{origin:'https://peer.example',name:'net',endpoint:'https://peer.example/mcp',tool:'read',capturedAt:150,resultDigest:'e'.repeat(64),digests:{definition:'d'.repeat(64)}}]},sourceReview:null});const x=r.entries.find(x=>x.id==='peer-0');assert.equal(r.profile,'sutra-evidence-ledger/v2');assert.equal(x.executionOutcome,'completed');assert.match(x.authorizationBoundary,/explicit external contact approval/);assert.equal(x.artifactDigest,'d'.repeat(64));assert.equal(x.resultDigest,'e'.repeat(64));assert.equal(x.resultDigestKind,'peer-read-observation');assert.equal(x.status,'unverified-external');assert.equal(x.observedAt,150);});


test('MCP observation digest is labeled as a read result rather than contribution integrity',()=>{
 const r=createEvidenceLedger({question:'q',answer:'a',observedAt:300,result:{peerReadReceipts:[{origin:'https://records.example',name:'records',endpoint:'https://records.example/mcp',tool:'read',capturedAt:250,resultDigest:'f'.repeat(64),digests:{definition:'a'.repeat(64)}}],mcpObservations:[{origin:'https://records.example',endpoint:'https://records.example/mcp',items:[{id:'1',excerpt:'record'}]}]},sourceReview:null});
 const x=r.entries.find(x=>x.id==='mcp-0');assert.equal(x.resultDigest,'f'.repeat(64));assert.equal(x.resultDigestKind,'mcp-read-result');assert.equal(x.status,'unverified-external');
});
