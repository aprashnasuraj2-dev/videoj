import test from 'node:test';
import {authorityGenerationPin,openWitnessedAuthority,bindWitnessedConsent,witnessedIntentPin} from '../witnessed-authority.js';
import {createConsentInspector} from '../../sutra-consent/index.js';
import assert from 'node:assert/strict';
import {generateKeyPairSync,createHash,createPrivateKey,createPublicKey,sign,verify} from 'node:crypto';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openLocalHistoryStore} from '../local-history-store.mjs';
import {createHistoryWitnessClient,openExternallyWitnessedHistoryStore} from '../history-witness-client.js';
import {livingFixture} from '../examples/living-investigation.mjs';
import {createInvestigationHistory} from '../investigation-history.js';
const pin=b=>'sha256:'+createHash('sha256').update(b).digest('hex');
const pem=k=>k.export({format:'pem',type:k.type==='private'?'pkcs8':'spki'}).toString();
const raw=k=>Buffer.from(createPublicKey(k).export({format:'der',type:'spki'})).subarray(-32);
const childCode=String.raw`
import http from 'node:http';import {createPrivateKey,createPublicKey,sign,verify} from 'node:crypto';
const V=Buffer.from('SUTRA/shared-authority-witness-view/v1\0'),T=Buffer.from('SUTRA/shared-authority-witness-transition/v1\0'),A=Buffer.from('SUTRA/shared-authority-witness-attestation/v1\0');
const ctx=Buffer.from(process.env.CTX,'hex'),genesis=Buffer.from(process.env.GENESIS,'hex'),authorityPem=Buffer.from(process.env.AUTHORITY,'base64').toString(),witnessPem=Buffer.from(process.env.WITNESS,'base64').toString(),authority=createPublicKey(authorityPem),authorityRaw=Buffer.from(authority.export({format:'der',type:'spki'})).subarray(-32),witness=createPrivateKey(witnessPem);
let sequence=0,head=Buffer.from(genesis);
const view=()=>{const body=Buffer.alloc(68);body.writeUInt32BE(sequence,0);genesis.copy(body,4);head.copy(body,36);return Buffer.concat([body,sign(null,Buffer.concat([V,ctx,authorityRaw,body]),witness)]);};
const server=http.createServer(async(req,res)=>{const chunks=[];for await(const c of req)chunks.push(c);const body=Buffer.concat(chunks);res.setHeader('content-type','application/octet-stream');res.setHeader('cache-control','no-store');
 if(req.method!=='POST'||req.url?.includes('?')||req.headers['content-type']!=='application/octet-stream'){res.statusCode=400;return res.end();}
 if(req.url==='/witness/view'){if(body.length!==32){res.statusCode=400;return res.end();}const v=view(),sig=sign(null,Buffer.concat([A,ctx,authorityRaw,body,v]),witness);return res.end(Buffer.concat([body,v,sig]));}
 if(req.url==='/witness'){if(body.length!==128){res.statusCode=400;return res.end();}const before=body.subarray(0,32),after=body.subarray(32,64),sig=body.subarray(64);if(!before.equals(head)||after.equals(before)||!verify(null,Buffer.concat([T,ctx,before,after]),authority,sig)){res.statusCode=409;return res.end();}head=Buffer.from(after);sequence++;return res.end(view());}
 res.statusCode=400;res.end();
});
server.listen(0,'127.0.0.1',()=>process.stdout.write(String(server.address().port)+'\n'));process.on('SIGTERM',()=>server.close(()=>process.exit(0)));
`;
async function witnessProcess(t,{context,genesis,authority,witness}){
 const p=spawn(process.execPath,['--input-type=module','-e',childCode],{env:{...process.env,CTX:context.toString('hex'),GENESIS:genesis.toString('hex'),AUTHORITY:Buffer.from(pem(authority.publicKey)).toString('base64'),WITNESS:Buffer.from(pem(witness.privateKey)).toString('base64')},stdio:['ignore','pipe','pipe']});
 t.after(()=>{if(p.exitCode===null&&p.signalCode===null)p.kill('SIGKILL');});
 let stderr='';p.stderr.on('data',d=>stderr=(stderr+d).slice(-4096));const port=await new Promise((resolve,reject)=>{let s='';const timer=setTimeout(()=>{p.kill('SIGKILL');reject(Error('witness startup timed out '+stderr));},5000);const done=(err,value)=>{clearTimeout(timer);err?reject(err):resolve(value);};p.stdout.on('data',d=>{s+=d;const m=s.match(/^(\d+)\n/);if(m)done(null,Number(m[1]));});p.once('error',e=>done(e));p.once('exit',code=>done(Error('witness exited '+code+' '+stderr)));});return {process:p,origin:'http://127.0.0.1:'+port};
}
async function fixture(t){
 const dir=await mkdtemp(join(tmpdir(),'sutra-witnessed-history-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const a=await livingFixture('finance'),b=await livingFixture('finance',{revised:true,previousDigest:a.digest}),h=await createInvestigationHistory(a.versionText,a.digest),root=h.snapshot(),next=await h.append({expectedHistoryPin:root.digest,branch:'main',expectedHead:a.digest,versionText:b.versionText,versionPin:b.digest});
 const store=await openLocalHistoryStore(dir);await store.initialize(root.historyText,root.digest);
 const authority=generateKeyPairSync('ed25519'),witness=generateKeyPairSync('ed25519'),context=createHash('sha256').update('sutra-history-witness-test').digest();
 const server=await witnessProcess(t,{context,genesis:Buffer.from(root.digest.slice(7),'hex'),authority,witness});
 let byte=1;const client=createHistoryWitnessClient({origin:server.origin,contextPin:'sha256:'+context.toString('hex'),genesisPin:root.digest,authorityPublicKey:pem(authority.publicKey),authorityPrivateKey:pem(authority.privateKey),witnessPublicKey:pem(witness.publicKey),randomBytes:n=>Buffer.alloc(n,byte++)});
 return {dir,a,b,root,next,store,client,server,authority,witness,context};
}
test('fresh challenge-bound witness detects local rollback and refuses stale independently retained view',async t=>{
 const f=await fixture(t),trusted=await f.client.attest(),wrapped=openExternallyWitnessedHistoryStore({store:f.store,witness:f.client});
 assert.equal(trusted.sequence,0);assert.equal(trusted.headPin,f.root.digest);
 const read=await wrapped.readFresh({expectedHead:f.root.digest,trustedView:trusted});assert.equal(read.history.digest,f.root.digest);
 const advanced=await wrapped.appendFresh({expectedHead:f.root.digest,nextText:f.next.historyText,nextPin:f.next.digest,trustedView:trusted});assert.equal(advanced.witness.sequence,1);assert.equal(advanced.witness.headPin,f.next.digest);
 await assert.rejects(wrapped.readFresh({expectedHead:f.root.digest,trustedView:trusted}),e=>e.code==='WITNESS_ADVANCED');
 await writeFile(join(f.dir,'HEAD'),f.root.digest+'\n',{mode:0o600});
 await assert.rejects(wrapped.readFresh({expectedHead:f.next.digest,trustedView:advanced.witness}),/HISTORY_STORE_STALE_OR_ROLLED_BACK_HEAD/);
});
test('witness challenge replay and process rollback are refused even with same signing key',async t=>{
 const f=await fixture(t),trusted=await f.client.attest(),wrapped=openExternallyWitnessedHistoryStore({store:f.store,witness:f.client}),advanced=await wrapped.appendFresh({expectedHead:f.root.digest,nextText:f.next.historyText,nextPin:f.next.digest,trustedView:trusted});
 f.server.process.kill('SIGTERM');await new Promise(r=>setTimeout(r,30));
 const reset=await witnessProcess(t,{context:f.context,genesis:Buffer.from(f.root.digest.slice(7),'hex'),authority:f.authority,witness:f.witness});
 let b=90;const rolled=createHistoryWitnessClient({origin:reset.origin,contextPin:'sha256:'+f.context.toString('hex'),genesisPin:f.root.digest,authorityPublicKey:pem(f.authority.publicKey),authorityPrivateKey:pem(f.authority.privateKey),witnessPublicKey:pem(f.witness.publicKey),randomBytes:n=>Buffer.alloc(n,b++)});
 const rolledStore=openExternallyWitnessedHistoryStore({store:f.store,witness:rolled});
 await assert.rejects(rolledStore.readFresh({expectedHead:f.next.digest,trustedView:advanced.witness}),e=>['WITNESS_ROLLBACK','WITNESS_ADVANCED'].includes(e.code));
});
test('lost witness advance response has bounded one-step recovery without blind local retry',async t=>{
 const f=await fixture(t),trusted=await f.client.attest(),wrapped=openExternallyWitnessedHistoryStore({store:f.store,witness:f.client});
 await f.store.append({expectedHead:f.root.digest,nextText:f.next.historyText,nextPin:f.next.digest});
 const unseen=await f.client.advance(f.root.digest,f.next.digest);assert.equal(unseen.sequence,1);
 const recovered=await wrapped.recoverAfterAmbiguousAdvance({beforePin:f.root.digest,expectedHead:f.next.digest,trustedView:trusted});
 assert.equal(recovered.recovery,'ADVANCE_ALREADY_OBSERVED');assert.equal(recovered.witness.headPin,f.next.digest);
 await assert.rejects(f.client.advance(f.root.digest,f.next.digest),e=>e.code==='WITNESS_CONFLICT');
});
test('client refuses insecure remote HTTP and mismatched authority private key before contact',async()=>{
 const a=generateKeyPairSync('ed25519'),other=generateKeyPairSync('ed25519'),w=generateKeyPairSync('ed25519'),z='sha256:'+'1'.repeat(64);
 assert.throws(()=>createHistoryWitnessClient({origin:'http://example.com',contextPin:z,genesisPin:z,authorityPublicKey:pem(a.publicKey),authorityPrivateKey:pem(a.privateKey),witnessPublicKey:pem(w.publicKey)}),e=>e.code==='ORIGIN');
 assert.throws(()=>createHistoryWitnessClient({origin:'https://example.com',contextPin:z,genesisPin:z,authorityPublicKey:pem(a.publicKey),authorityPrivateKey:pem(other.privateKey),witnessPublicKey:pem(w.publicKey)}),e=>e.code==='KEY');
});

test('witness rejects repeated nonce before transport, even when first response failed',async()=>{
 const a=generateKeyPairSync('ed25519'),w=generateKeyPairSync('ed25519'),z='sha256:'+'1'.repeat(64);let contacts=0;
 const client=createHistoryWitnessClient({origin:'https://example.com',contextPin:z,genesisPin:z,authorityPublicKey:pem(a.publicKey),authorityPrivateKey:pem(a.privateKey),witnessPublicKey:pem(w.publicKey),randomBytes:n=>Buffer.alloc(n,7),fetchImpl:async()=>{contacts++;throw Error('fixture');}});
 await assert.rejects(client.attest(),e=>e.code==='TRANSPORT');await assert.rejects(client.attest(),e=>e.code==='RANDOM');assert.equal(contacts,1);
});
test('witness rejects hostile retained view before executing getter or coercion',async t=>{
 const f=await fixture(t),trusted=await f.client.attest();let reads=0;
 assert.throws(()=>f.client.verifyTrusted({...trusted,get sequence(){reads++;return 0;}}),e=>e.code==='TRUSTED_VIEW');
 assert.throws(()=>f.client.verifyTrusted({...trusted,headPin:{toString(){reads++;return trusted.headPin;}}}),e=>e.code==='TRUSTED_VIEW');assert.equal(reads,0);
 assert.throws(()=>f.client.verifyTrusted({...trusted,viewBytes:'a'.repeat(200000)}),e=>e.code==='VIEW');
});
test('witness transport refuses redirects, oversized streams and mismatched lengths without buffering',async()=>{
 const a=generateKeyPairSync('ed25519'),w=generateKeyPairSync('ed25519'),z='sha256:'+'1'.repeat(64);
 const make=fetchImpl=>createHistoryWitnessClient({origin:'https://example.com',contextPin:z,genesisPin:z,authorityPublicKey:pem(a.publicKey),authorityPrivateKey:pem(a.privateKey),witnessPublicKey:pem(w.publicKey),fetchImpl});
 let cancelled=0;
 const badStream=new ReadableStream({start(c){c.enqueue(new Uint8Array(229));},cancel(){cancelled++;}});
 await assert.rejects(make(async(_u,opts)=>{assert.equal(opts.credentials,'omit');return new Response(badStream,{headers:{'content-type':'application/octet-stream'}});}).attest(),e=>e.code==='TRANSPORT');assert.equal(cancelled,1);
 await assert.rejects(make(async()=>new Response(new Uint8Array(228),{headers:{'content-type':'application/octet-stream','content-length':'999999999'}})).attest(),e=>e.code==='TRANSPORT');
 await assert.rejects(make(async()=>({status:200,redirected:true,url:'https://other.example/witness/view',headers:new Headers({'content-type':'application/octet-stream'})})).attest(),e=>e.code==='TRANSPORT');
});
test('ambiguous advance recovery rejects a mismatched witness genesis',async()=>{
 const before='sha256:'+'1'.repeat(64),after='sha256:'+'2'.repeat(64),known={sequence:0,headPin:before,genesisPin:before,viewPin:before,viewBytes:'fixture'};
 const wrapped=openExternallyWitnessedHistoryStore({store:{read:async()=>({digest:after}),append:async()=>{}},witness:{verifyTrusted:()=>known,attest:async()=>known,advance:async()=>({...known,sequence:1,headPin:after,genesisPin:after})}});
 await assert.rejects(wrapped.recoverAfterAmbiguousAdvance({beforePin:before,expectedHead:after,trustedView:known}),e=>e.code==='ADVANCE_VIEW');
});

async function authorityFixture(t){
 const principalPin='sha256:'+'a'.repeat(64),genesisPin=authorityGenerationPin(principalPin,1),authority=generateKeyPairSync('ed25519'),witness=generateKeyPairSync('ed25519'),context=createHash('sha256').update('authority-fixture').digest();
 const server=await witnessProcess(t,{context,genesis:Buffer.from(genesisPin.slice(7),'hex'),authority,witness});
 let n=1;const client=createHistoryWitnessClient({origin:server.origin,contextPin:'sha256:'+context.toString('hex'),genesisPin,authorityPublicKey:pem(authority.publicKey),authorityPrivateKey:pem(authority.privateKey),witnessPublicKey:pem(witness.publicKey),randomBytes:size=>{const b=Buffer.alloc(size);b.writeUInt32BE(n++);return b;}});
 const trustedView=await client.attest(),args={principalPin,witness:client,trustedView,now:()=>100};
 return {args,client,principalPin,genesisPin,request:{purpose:'external_contact',binding:'sha256:'+'b'.repeat(64),expiresAt:200}};
}
test('witnessed generation is principal-domain bound and cold restart rejects rolled back anchor',async t=>{
 const f=await authorityFixture(t),a=await openWitnessedAuthority(f.args),cap=await a.issue(f.request);
 assert.notEqual(authorityGenerationPin(f.principalPin,1),authorityGenerationPin('sha256:'+'c'.repeat(64),1));
 await assert.rejects(openWitnessedAuthority({...f.args,principalPin:'sha256:'+'c'.repeat(64)}),e=>e.code==='WITNESS_IDENTITY');
 const next=await a.rotate();assert.equal(next.generation,2);assert.equal(cap.signal.aborted,true);
 await assert.rejects(openWitnessedAuthority(f.args),e=>e.code==='STALE_ANCHOR');
 const restarted=await openWitnessedAuthority({...f.args,trustedView:next.trustedView});
 await assert.rejects(restarted.assertCurrent(cap),e=>e.code==='CAPABILITY');
 assert.equal((await restarted.issue(f.request)).generation,2);
});
test('independently advanced generation blocks stale host and late publication',async t=>{
 const f=await authorityFixture(t),a=await openWitnessedAuthority(f.args),b=await openWitnessedAuthority(f.args),cap=await a.issue(f.request);
 let entered,release;const started=new Promise(r=>entered=r),work=new Promise(r=>release=r);
 const run=a.perform(cap,async()=>{entered();return work;});const denied=assert.rejects(run,e=>e.code==='STALE_ANCHOR');
 await started;await b.rotate();release('private late result');await denied;
 assert.equal(a.snapshot().mode,'blocked');assert.equal(cap.signal.aborted,true);
 await assert.rejects(a.issue(f.request),e=>e.code==='AUTHORITY_BLOCKED');
});
test('ambiguous witness advance revokes local grants and reconciles only observed next generation',async t=>{
 const f=await authorityFixture(t);const proxy={...f.client,advance:async(...args)=>{await f.client.advance(...args);throw Error('lost acknowledgement');}};
 const a=await openWitnessedAuthority({...f.args,witness:proxy}),cap=await a.issue(f.request);
 await assert.rejects(a.rotate(),e=>e.code==='ADVANCE_AMBIGUOUS');assert.equal(cap.signal.aborted,true);await assert.rejects(a.issue(f.request),e=>e.code==='AUTHORITY_BLOCKED');
 const next=await a.reconcile();assert.equal(next.generation,2);assert.equal((await a.issue(f.request)).generation,2);
});
test('unobserved witness transition is not retried and old grants remain blocked',async t=>{
 const f=await authorityFixture(t);let attempts=0;
 const a=await openWitnessedAuthority({...f.args,witness:{...f.client,advance:async()=>{attempts++;throw Error('lost request');}}}),cap=await a.issue(f.request);
 await assert.rejects(a.rotate(),e=>e.code==='ADVANCE_AMBIGUOUS');await assert.rejects(a.reconcile(),e=>e.code==='ADVANCE_UNRESOLVED');assert.equal(attempts,1);assert.equal(cap.signal.aborted,true);
});
test('witness-bound consent rechecks after human approval and blocks stale dispatch',async t=>{
 const f=await authorityFixture(t),a=await openWitnessedAuthority(f.args),b=await openWitnessedAuthority(f.args);
 const contact={origin:'https://example.com',kind:'peer_manifest',purpose:'Read fixture',disclosure:['network name']},binding=witnessedIntentPin(contact),cap=await a.issue({...f.request,binding});
 let contacts=0;const inspector=createConsentInspector({decide:async()=>{await b.rotate();return {decision:'allow',scope:'once'};}});
 const guarded=bindWitnessedConsent({authority:a,capability:cap,inspector,purpose:f.request.purpose,binding});
 await assert.rejects(guarded.perform(contact,()=>{contacts++;}),e=>['CONTACT_FAILED','CANCELLED','STALE_ANCHOR'].includes(e.code));
 assert.equal(contacts,0);assert.equal(a.snapshot().mode,'blocked');
});

test('witness consent capability pins the exact recipient and preview before prompting or effect',async t=>{
 const f=await authorityFixture(t),a=await openWitnessedAuthority(f.args);
 const contact={origin:'https://example.com',kind:'mcp_call',purpose:'Read fixture',disclosure:['query text'],preview:{'query text':'public alpha'},resource:'https://example.com/mcp'},binding=witnessedIntentPin(contact);
 const cap=await a.issue({...f.request,binding});let decisions=0,contacts=0;
 const guard=bindWitnessedConsent({authority:a,capability:cap,inspector:createConsentInspector({decide:()=>{decisions++;return 'allow';}}),purpose:f.request.purpose,binding});
 for(const modified of [{...contact,preview:{'query text':'public beta'}},{...contact,origin:'https://other.example',resource:'https://other.example/mcp'}]){
  assert.throws(()=>guard.perform(modified,()=>{contacts++;}),e=>e.code==='INTENT_BINDING');
 }
 assert.equal(decisions,0);assert.equal(contacts,0);
 await guard.perform(contact,()=>{contacts++;return 'ok';});assert.equal(decisions,1);assert.equal(contacts,1);
});
