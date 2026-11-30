import test from 'node:test';
import assert from 'node:assert/strict';
import {createConsentInspector,ConsentError} from '../../sutra-consent/index.js';
import {KNOWLEDGE_LINK_PROFILE,admitKnowledgeLinkText,knowledgeLinkDigest,loadKnowledgeLink,loadPinnedKnowledgeResource} from '../knowledge-link.js';

const digest='sha256:'+'a'.repeat(64);
const sample=()=>({
 profile:KNOWLEDGE_LINK_PROFILE,
 id:'cash_flow_2026',
 title:'Cash-flow obligations investigation',
 investigation:{url:'https://publisher.example/investigations/cash-flow.json',digest},
 revision:{url:'https://publisher.example/investigations/cash-flow-revised.json',digest,label:'Reviewed candidate revision'},
 claim:{id:'cash_obligations',label:'Operating cash flow exceeds declared obligations',status:'conditional'},
 dependsOn:[
  {id:'issuer_report',url:'https://publisher.example/evidence/report.json',digest,scope:'FY2026',meaning:'operating_cash_flow',lineage:'issuer-report'},
  {id:'obligation_schedule',url:'https://evidence.example/obligations.json',digest,scope:'FY2026',meaning:'cash_obligations',lineage:'creditor-schedule'}
 ],
 unresolved:[{id:'restricted_cash',label:'Whether restricted cash is excluded from available cash',kind:'semantic'}],
 operations:['replay','challenge','fork','propose_revision']
});
test('admits bounded portable profile and freezes the result',()=>{
 const result=admitKnowledgeLinkText(JSON.stringify(sample()));
 assert.equal(result.profile,KNOWLEDGE_LINK_PROFILE);
 assert.equal(result.dependsOn.length,2);
 assert.equal(Object.isFrozen(result),true);
 assert.equal(Object.isFrozen(result.dependsOn[0]),true);
});
test('rejects duplicate keys and executable/unknown surface',()=>{
 const raw=JSON.stringify(sample()).replace('"title":','"title":"first","title":');
 assert.throws(()=>admitKnowledgeLinkText(raw),/Invalid, ambiguous or excessive JSON/);
 const x=sample();x.run='javascript:alert(1)';
 assert.throws(()=>admitKnowledgeLinkText(JSON.stringify(x)),/KNOWLEDGE_LINK_ROOT/);
});
test('propose_revision requires a separately pinned revision candidate',()=>{
 const x=sample();delete x.revision;
 assert.throws(()=>admitKnowledgeLinkText(JSON.stringify(x)),/KNOWLEDGE_LINK_REVISION_REQUIRED/);
 x.operations=['replay','challenge','fork'];
 assert.equal(admitKnowledgeLinkText(JSON.stringify(x)).revision,undefined);
});
test('rejects unsafe origin, duplicate dependency and unsupported operation',()=>{
 const x=sample();x.investigation.url='http://example.com/private';
 assert.throws(()=>admitKnowledgeLinkText(JSON.stringify(x)),/KNOWLEDGE_LINK_URL/);
 const y=sample();y.dependsOn[1].id=y.dependsOn[0].id;
 assert.throws(()=>admitKnowledgeLinkText(JSON.stringify(y)),/KNOWLEDGE_LINK_DEPENDENCY/);
 const z=sample();z.operations=['replay','execute_code'];
 assert.throws(()=>admitKnowledgeLinkText(JSON.stringify(z)),/KNOWLEDGE_LINK_OPERATIONS/);
});
test('digest binds exact descriptor bytes',async()=>{
 const a=JSON.stringify(sample()),b=a+'\n';
 assert.notEqual(await knowledgeLinkDigest(a),await knowledgeLinkDigest(b));
});
test('cross-origin load requires consent and returns exact-resource digest',async()=>{
 const body=JSON.stringify(sample()),inspector=createConsentInspector({decide:()=>({decision:'allow',scope:'once'})});
 let calls=0;
 const loaded=await loadKnowledgeLink({url:'https://publisher.example/knowledge/cash-flow.json',inspector,fetchImpl:async(url,init)=>{
  calls++;assert.equal(url,'https://publisher.example/knowledge/cash-flow.json');assert.equal(init.credentials,'omit');
  return new Response(body,{status:200,headers:{'content-type':'application/json','content-length':String(new TextEncoder().encode(body).byteLength)}});
 }});
 assert.equal(calls,1);assert.equal(loaded.link.id,'cash_flow_2026');assert.match(loaded.resourceDigest,/^sha256:[a-f0-9]{64}$/);
 assert.equal(loaded.qualification.includes('source truth'),true);
});
test('denial performs zero network contact',async()=>{
 const inspector=createConsentInspector({decide:()=>({decision:'deny',scope:'once'})});let calls=0;
 await assert.rejects(()=>loadKnowledgeLink({url:'https://publisher.example/knowledge/cash-flow.json',inspector,fetchImpl:async()=>{calls++;throw Error('should not contact');}}),e=>e instanceof ConsentError&&e.code==='CONSENT_DENIED');
 assert.equal(calls,0);
});
test('loopback HTTP is accepted only for development',()=>{
 const x=sample();x.investigation.url='http://127.0.0.1:8787/investigation.json';x.dependsOn[0].url='http://localhost:8788/evidence.json';
 assert.equal(admitKnowledgeLinkText(JSON.stringify(x)).investigation.url.startsWith('http://127.0.0.1:'),true);
});

test('linked resource requires matching exact digest',async()=>{
 const body=JSON.stringify({profile:'sutra-portable-investigation/v1',value:42});
 const expected=await knowledgeLinkDigest(body);
 const inspector=createConsentInspector({decide:()=>({decision:'allow',scope:'once'})});
 const ok=await loadPinnedKnowledgeResource({url:'https://publisher.example/knowledge/investigation.json',expectedDigest:expected,inspector,fetchImpl:async()=>new Response(body,{status:200,headers:{'content-type':'application/json'}})});
 assert.equal(ok.resourceDigest,expected);assert.equal(ok.value.value,42);
 await assert.rejects(()=>loadPinnedKnowledgeResource({url:'https://publisher.example/knowledge/investigation.json',expectedDigest:'sha256:'+'0'.repeat(64),inspector,fetchImpl:async()=>new Response(body,{status:200,headers:{'content-type':'application/json'}})}),/KNOWLEDGE_LINK_PIN_MISMATCH/);
});
test('relative resources resolve against descriptor URL after load',async()=>{
 const x=sample();x.investigation.url='./investigation.json';x.dependsOn[0].url='./source.json';
 const body=JSON.stringify(x),inspector=createConsentInspector({decide:()=>({decision:'allow',scope:'once'})});
 const loaded=await loadKnowledgeLink({url:'https://publisher.example/knowledge/link.json',inspector,fetchImpl:async()=>new Response(body,{status:200,headers:{'content-type':'application/json'}})});
 assert.equal(loaded.link.investigation.url,'https://publisher.example/knowledge/investigation.json');
 assert.equal(loaded.link.dependsOn[0].url,'https://publisher.example/knowledge/source.json');
});
