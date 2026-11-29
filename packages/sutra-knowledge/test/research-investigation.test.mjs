import {exportResearchResult,openResearchResult} from '../research-result.js';
import {buildResearchPlan} from '../research-plan.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {livingFixture} from '../examples/living-investigation.mjs';
import {casePin} from '../pinned-investigation.js';
import {prepareResearchInvestigation} from '../research-investigation.js';
import {createDisclosureConsentInspector} from '../../sutra-consent/index.js';
import {createExecutionJournal} from '../../sutra-runtime/execution-events.js';
async function fixture(){
 const v=await livingFixture(),sources=[{id:'new-source',url:'https://data.example.com/report.txt',mediaType:'text/plain',maxBytes:128},{id:'new-other',url:'https://data.example.com/other.txt',mediaType:'text/plain',maxBytes:128}],planText=JSON.stringify({version:'sutra-public-research/v1',versionText:v.versionText,versionPin:v.digest,sources,timeoutMs:5000}),requests=[];
 const io={dialTls(opts){const s=Object.assign(new EventEmitter(),{encrypted:true,authorized:true,remoteAddress:opts.host,remotePort:443,alpnProtocol:false,getProtocol:()=> 'TLSv1.3',getPeerCertificate:()=>({subjectaltname:'DNS:data.example.com'}),destroy(){}});queueMicrotask(()=>s.emit('secureConnect'));return s;},requestHttps(opts,callback){requests.push(opts);const sock=opts.createConnection(),req=Object.assign(new EventEmitter(),{destroy(){},end(){queueMicrotask(()=>{req.emit('socket',sock);const res=Object.assign(new EventEmitter(),{statusCode:200,headers:{'content-type':'text/plain'},complete:true,destroy(){}});callback(res);res.emit('data',Buffer.from('Public assertion: 42.'));res.emit('end');});}});return req;}};
 return {v,planText,sources,requests,io,resolveAll:async()=>[{address:'8.8.8.8',family:4}],now:()=> '2026-01-01T00:00:00.000Z'};
}
test('Drone retrieves exact approved public candidates in DAG with pinned text and no automatic adoption',async()=>{
 const f=await fixture(),p=await prepareResearchInvestigation(f),j=createExecutionJournal(),consents=[];
 assert.equal(f.requests.length,0);assert.equal(p.preview.maxTotalBytes,256);
 const result=await p.execute({approvedPlanPin:p.planPin,consentInspector:createDisclosureConsentInspector({decide:i=>{consents.push(i);return 'allow';}}),runId:'research',onExecutionEvent:e=>j.accept(e)});
 assert.equal(result.status,'completed');assert.equal(f.requests.length,2);assert.equal(consents.length,2);assert.ok(consents.every(i=>i.planPin===p.planPin));
 const reads=result.artifacts.filter(a=>a.kind==='research_fetch');assert.equal(reads.length,2);
 for(const a of reads){assert.equal(a.agentId,'researcher');assert.equal(a.value.adoption,'NONE');assert.equal(a.value.truthStatus,'UNVERIFIED');assert.equal(a.value.sourceCandidate.digest,await casePin(a.value.sourceCandidate.text));assert.equal(a.provenance.versionDigest,f.v.digest);}
 assert.equal(result.artifacts.at(-1).value.totalBytes,42);assert.equal(j.snapshot('research').status,'completed');
 assert.doesNotMatch(JSON.stringify(j.events('research')),/Public assertion|data.example.com/);
});
test('denied source has zero contact; independent source remains available and coordinator blocks',async()=>{
 const f=await fixture(),p=await prepareResearchInvestigation(f);
 const result=await p.execute({approvedPlanPin:p.planPin,consentInspector:createDisclosureConsentInspector({decide:i=>i.destination.endsWith('other.txt')?'deny':'allow'}),runId:'research'});
 assert.equal(result.status,'partial');assert.equal(f.requests.length,1);assert.equal(result.tasks.find(t=>t.id==='coordinate').status,'blocked');assert.equal(result.artifacts.filter(a=>a.kind==='research_fetch').length,1);
});

test('revoking source consent during DNS prevents socket dial and late publication',async()=>{
 const f=await fixture();let release,entered;const ready=new Promise(r=>entered=r);let decisions=0;const inspector=createDisclosureConsentInspector({decide:()=>++decisions===1?'allow':'deny'});
 const p=await prepareResearchInvestigation({...f,resolveAll:()=>{entered();return new Promise(r=>release=r);}});
 const pending=p.execute({approvedPlanPin:p.planPin,consentInspector:inspector,runId:'research'});
 await ready;inspector.clearSession();
 release([{address:'8.8.8.8',family:4}]);
 const result=await pending;assert.equal(result.status,'partial');assert.equal(f.requests.length,0);
});

test('portable research result binds exact current version, source requests and artifact pins; no automatic adoption',async()=>{
 const f=await fixture(),plan=await buildResearchPlan({versionText:f.v.versionText,versionPin:f.v.digest,sources:f.sources,timeoutMs:5000});
 assert.equal(plan.planText,f.planText);const p=await prepareResearchInvestigation({...f,planText:plan.planText}),events=[];
 const result=await p.execute({approvedPlanPin:p.planPin,consentInspector:createDisclosureConsentInspector({decide:()=> 'allow'}),runId:'recorded_research',onExecutionEvent:e=>events.push(e)});
 const out=await exportResearchResult({preview:p.preview,result,events}),opened=await openResearchResult({text:out.text,expectedPin:out.pin,expectedVersion:f.v.digest});
 assert.equal(opened.candidates.length,2);assert.equal(opened.candidates[0].sourceCandidate.text,'Public assertion: 42.');assert.equal(opened.candidates[0].truthStatus,'UNVERIFIED');
 await assert.rejects(openResearchResult({text:out.text+' ',expectedPin:out.pin,expectedVersion:f.v.digest}),e=>e.code==='PIN');
 const x=JSON.parse(out.text);x.sources[0].url='https://data.example.com/substitute.txt';const text=JSON.stringify(x);
 await assert.rejects(openResearchResult({text,expectedPin:await casePin(text),expectedVersion:f.v.digest}),e=>e.code==='CANDIDATE');
});

import {createWitnessedResearchDispatch,researchSourceIntent,sourceOperationId} from '../witnessed-research-dispatch.js';
import {witnessedIntentPin,openWitnessedAuthority,authorityGenerationPin} from '../witnessed-authority.js';
// The independent signed witness transport is exercised in history-witness-client.
// This fixture isolates combined source admission and durable callback ordering.
async function combined(f,p,{loseBegin=false,denyWitnessAfterBegin=false}={}){
 const principalPin='sha256:'+'7'.repeat(64),genesisPin=authorityGenerationPin(principalPin,1);
 let seq=0,view={genesisPin,headPin:genesisPin,sequence:0,viewPin:'sha256:'+'8'.repeat(64)};
 const witness={verifyTrusted:v=>v,attest:async()=>view,advance:async()=>{throw Error('UNUSED');}};
 const authority=await openWitnessedAuthority({principalPin,witness,trustedView:view,now:()=>0});
 const capabilities=new Map();
 for(const s of p.preview.sources){
  const binding=witnessedIntentPin(researchSourceIntent(s,p.planPin),'disclosure');
  capabilities.set(binding,await authority.issue({purpose:'research-source-read',binding,expiresAt:1000}));
 }
 const rows=new Map(),events=[];
 const ledger={principalPin,async reserve(r){events.push(['reserve',r.operationId]);if(rows.has(r.operationId))return null;const cap={};rows.set(r.operationId,{cap,state:'reserved'});return cap;},
 async begin(cap){const row=[...rows.values()].find(r=>r.cap===cap);row.state='dispatching';events.push(['begin']);if(denyWitnessAfterBegin){seq++;view={genesisPin,headPin:authorityGenerationPin(principalPin,seq+1),sequence:seq,viewPin:'sha256:'+'9'.repeat(64)};}if(loseBegin)throw Error('LOST_ACK');},
 async cancel(cap){const row=[...rows.values()].find(r=>r.cap===cap);row.state='not_contacted';events.push(['cancel']);},
 async settle(cap,pin){const row=[...rows.values()].find(r=>r.cap===cap);row.state='settled';events.push(['settle',pin]);}};
 return {ledger,authority,capabilities,rows,events,dispatch:createWitnessedResearchDispatch({authority,ledger,capabilities})};
}
test('actual static research path uses witnessed durable dispatch; duplicate reconstructed run never contacts',async()=>{
 const f=await fixture(),preview=await prepareResearchInvestigation(f),c=await combined(f,preview);
 const prepare=()=>prepareResearchInvestigation({...f,dispatchAuthority:c.dispatch});
 const execute=p=>p.execute({approvedPlanPin:p.planPin,consentInspector:createDisclosureConsentInspector({decide:()=> 'allow'}),runId:'research'});
 const first=await execute(await prepare());assert.equal(first.status,'completed');assert.equal(f.requests.length,2);
 assert.equal(c.rows.size,2);assert.ok([...c.rows.values()].every(r=>r.state==='settled'));
 assert.ok(c.events.every(e=>['reserve','begin','settle'].includes(e[0])));
 const second=await execute(await prepare());assert.equal(second.status,'partial');assert.equal(f.requests.length,2);
 const expected=sourceOperationId(c.ledger.principalPin,f.v.digest,f.sources[0].url);assert.ok(c.rows.has(expected));
 assert.throws(()=>createWitnessedResearchDispatch({authority:c.authority,ledger:{...c.ledger,principalPin:'sha256:'+'0'.repeat(64)},capabilities:c.capabilities}),{code:'PRINCIPAL'});
});
test('lost begin acknowledgement and stale witness after begin refuse all affected network contact and never cancel',async()=>{
 for(const options of [{loseBegin:true},{denyWitnessAfterBegin:true}]){
  const f=await fixture(),preview=await prepareResearchInvestigation(f),c=await combined(f,preview,options),p=await prepareResearchInvestigation({...f,dispatchAuthority:c.dispatch});
  const result=await p.execute({approvedPlanPin:p.planPin,consentInspector:createDisclosureConsentInspector({decide:()=> 'allow'}),runId:'research'});
  assert.equal(result.status,'partial');assert.equal(f.requests.length,0);
  assert.ok(c.events.some(e=>e[0]==='begin'));assert.ok(!c.events.some(e=>e[0]==='settle'));
  // Concurrent sibling may cancel its own still-reserved operation on stale witness,
  // but no begun operation may become not_contacted.
  assert.ok([...c.rows.values()].some(r=>r.state==='dispatching'));
 }
});
test('denied consent reserves no durable operation and never contacts',async()=>{
 const f=await fixture(),preview=await prepareResearchInvestigation(f),c=await combined(f,preview),p=await prepareResearchInvestigation({...f,dispatchAuthority:c.dispatch});
 const result=await p.execute({approvedPlanPin:p.planPin,consentInspector:createDisclosureConsentInspector({decide:()=> 'deny'}),runId:'research'});
 assert.equal(result.status,'partial');assert.equal(c.events.length,0);assert.equal(f.requests.length,0);
});
