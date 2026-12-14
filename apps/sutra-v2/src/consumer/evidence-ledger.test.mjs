import test from 'node:test';import assert from 'node:assert/strict';import {createEvidenceLedger} from './evidence-ledger.mjs';
test('evidence ledger separates user, deterministic, external and model material',()=>{
 const r=createEvidenceLedger({question:'Choose a plan',answer:'Plan A',observedAt:123,result:{groundedDecision:{winner:'A'},peerContributions:[{text:'External observation',origin:'https://peer.example',name:'peer',digests:{definition:'a'.repeat(64)}}],mcpObservations:[{origin:'https://records.example',endpoint:'https://records.example/mcp',items:[{id:'1',excerpt:'record'}]}]},sourceReview:null});
 assert.deepEqual(r.entries.map(x=>x.kind),['user','deterministic','external','external','model']);assert.equal(r.entries[2].status,'unverified-external');assert.equal(r.entries.at(-1).status,'unverified-model');
});
test('source consistency review never becomes truth verification',()=>{
 const sourceReview={conflicts:[],findings:[]};const r=createEvidenceLedger({question:'Rewrite 2026',answer:'2026',result:{},sourceReview,observedAt:1});const x=r.entries.find(x=>x.id==='source-review');assert.equal(x.status,'consistency-review');assert.doesNotMatch(x.status,/verified/i);
});
