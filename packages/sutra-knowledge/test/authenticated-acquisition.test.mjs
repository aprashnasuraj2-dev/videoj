import test from 'node:test';import assert from 'node:assert/strict';import {generateKeyPairSync,createHash,createPrivateKey,sign} from 'node:crypto';import {spawn} from 'node:child_process';
import {casePin} from '../pinned-investigation.js';
import {createDisclosureConsentInspector,createDisclosureBudget} from '../../sutra-consent/index.js';
const consent=()=>createDisclosureConsentInspector({decide:()=> 'allow'});import {createAuthenticatedObservationClient,verifyAuthenticatedObservation,replayAuthenticatedAcquisitionPath,observationAncestry} from '../authenticated-acquisition.js';import {sealReviewedDraft,draftComparisonProposal} from '../reviewed-draft.js';import {sealInvestigationVersion} from '../investigation-revision.js';import {FACETS} from '../semantic-investigation.js';
const pem=(k,type)=>k.export({format:'pem',type}).toString(),b64=b=>Buffer.from(b).toString('base64url');
const child=String.raw`
import http from 'node:http';import {createPrivateKey,sign} from 'node:crypto';import {createHash} from 'node:crypto';
const key=createPrivateKey(Buffer.from(process.env.KEY,'base64').toString()),keyId=process.env.KEY_ID;
const pin=s=>'sha256:'+createHash('sha256').update(s).digest('hex'),msg=(p)=>Buffer.from('SUTRA/authenticated-observation/v1\0'+keyId+'\0'+p);
const server=http.createServer(async(req,res)=>{let raw='';for await(const c of req)raw+=c;if(req.method!=='POST'){res.statusCode=405;return res.end();}let q;try{q=JSON.parse(raw);}catch{res.statusCode=400;return res.end();}if(q.version!==1||typeof q.challenge!=='string'){res.statusCode=400;return res.end();}
 const sourceText='authenticated sensor says high',start=26,end=30,bodyText=JSON.stringify({version:'sutra-authenticated-observation-body/v1',challenge:q.challenge,actionId:q.actionId,outcome:'high',sourceId:q.sourceId,sourceText,sourcePin:pin(sourceText),start,end}),bodyPin=pin(bodyText),receipt=JSON.stringify({version:'sutra-authenticated-observation/v1',keyId,bodyText,bodyPin,signature:sign(null,msg(bodyPin),key).toString('base64url')});
 res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(receipt);
});server.listen(0,'127.0.0.1',()=>process.stdout.write(server.address().port+'\n'));process.on('SIGTERM',()=>server.close(()=>process.exit(0)));
`;
async function server(t,key,keyId='sensor_a'){const p=spawn(process.execPath,['--input-type=module','-e',child],{env:{...process.env,KEY:Buffer.from(pem(key.privateKey,'pkcs8')).toString('base64'),KEY_ID:keyId},stdio:['ignore','pipe','pipe']});t.after(()=>{if(p.exitCode===null&&p.signalCode===null)p.kill('SIGKILL');});let stderr='';p.stderr.on('data',d=>stderr=(stderr+d).slice(-4096));const port=await new Promise((resolve,reject)=>{let s='';const timer=setTimeout(()=>{p.kill('SIGKILL');reject(Error('signer startup timed out '+stderr));},5000);const done=(err,value)=>{clearTimeout(timer);err?reject(err):resolve(value);};p.stdout.on('data',d=>{s+=d;const m=s.match(/^(\d+)\n/);if(m)done(null,Number(m[1]));});p.once('error',e=>done(e));p.once('exit',code=>done(Error('server '+code+' '+stderr)));});return 'http://127.0.0.1:'+port+'/observe';}
async function policyFixture(){
 const question='Does the supplied quantity exceed the limit?',source='Quantity: 2; Limit: 3;',type={kind:'ratio',unit:'one',scope:'synthetic',dimension:[0,0,0]};
 const {contractText,pin}=await sealReviewedDraft(JSON.stringify({version:1,question,sources:[{id:'source',lineage:'synthetic',text:source}],bindings:[['x',source.indexOf('2')],['limit',source.indexOf('3')]].map(([id,start])=>({id,sourceId:'source',start,end:start+1,type}))}));
 const proposal=await draftComparisonProposal(contractText,pin,'x','limit','gt'),candidates=['a','b'].map(id=>({id,meaning:id,facets:Object.fromEntries(FACETS.map(k=>[k,null]))}));
 const batchText=JSON.stringify({version:1,contractDigest:pin,proposals:candidates.map(c=>({id:c.id,proposalText:proposal}))}),annotationText=JSON.stringify({version:1,contractDigest:pin,batchDigest:await casePin(batchText),candidates});
 const v=await sealInvestigationVersion({contractText,contractPin:pin,batchText,annotationText,annotationPin:await casePin(annotationText)});
 const gridText=JSON.stringify({version:1,versionDigest:v.digest,axes:[{bindingId:'x',values:['2/1','4/1']}],maxAssignments:16}),gridPin=await casePin(gridText);
 const policyText=JSON.stringify({version:1,versionDigest:v.digest,gridDigest:gridPin,costUnit:'loss_units',exposureUnit:'abstract_units',exposureBudget:1,sourceCosts:[{id:'source',costUpper:1}],initiallyAcquired:[],decisions:[{id:'choose_true',loss:{constraint_satisfied:0,constraint_refuted:10}},{id:'choose_false',loss:{constraint_satisfied:10,constraint_refuted:0}},{id:'abstain',loss:{constraint_satisfied:6,constraint_refuted:6}}],actions:[{id:'read',sourceId:'source',bindingId:'x',readCostUpper:1,exposure:1,outcomes:[{value:'2/1',labels:['low']},{value:'4/1',labels:['high']}]}]}),policyPin=await casePin(policyText);
 const traceText=JSON.stringify({version:1,policyPin,events:[{actionId:'read',outcome:'high'}]}),tracePin=await casePin(traceText);return {versionText:v.versionText,versionPin:v.digest,gridText,gridPin,policyText,policyPin,traceText,tracePin};
}
test('separate external signer challenge is verified and drives only the declared replay path',async t=>{
 const key=generateKeyPairSync('ed25519'),url=await server(t,key),trustedKeys=[{keyId:'sensor_a',publicKey:pem(key.publicKey,'spki')}],client=createAuthenticatedObservationClient({consentInspector:consent(),trustedKeys,randomBytes:n=>Buffer.alloc(n,7)});
 const receipt=await client.collect({endpointUrl:url,actionId:'read',sourceId:'source'});assert.equal(receipt.authentication,'ED25519_SIGNER_AND_CHALLENGE_VERIFIED');assert.equal(receipt.body.outcome,'high');
 const f=await policyFixture(),bundleText=JSON.stringify({version:1,tracePin:f.tracePin,receipts:[{receiptText:receipt.receiptText,receiptPin:receipt.receiptPin}]}),bundlePin=await casePin(bundleText);
 const result=await replayAuthenticatedAcquisitionPath({...f,authenticatedReceiptsText:bundleText,authenticatedReceiptsPin:bundlePin,trustedKeys});assert.equal(result.observationAuthentication,'ED25519_SIGNER_VERIFIED');assert.deepEqual(result.signers,['sensor_a']);assert.equal(result.path.path.declaredDecision,'choose_true');
});
test('repinned content tamper, wrong signer and challenge mismatch refuse',async t=>{
 const key=generateKeyPairSync('ed25519'),wrong=generateKeyPairSync('ed25519'),url=await server(t,key),trusted=[{keyId:'sensor_a',publicKey:pem(key.publicKey,'spki')}],client=createAuthenticatedObservationClient({consentInspector:consent(),trustedKeys:trusted,randomBytes:n=>Buffer.alloc(n,9)}),r=await client.collect({endpointUrl:url,actionId:'read',sourceId:'source'});
 const wire=JSON.parse(r.receiptText),body=JSON.parse(wire.bodyText);body.sourceText+=' ';wire.bodyText=JSON.stringify(body);wire.bodyPin=await casePin(wire.bodyText);const tampered=JSON.stringify(wire);
 await assert.rejects(verifyAuthenticatedObservation({receiptText:tampered,receiptPin:await casePin(tampered),trustedKeys:trusted}),/AUTH_ACQUISITION_SIGNATURE/);
 await assert.rejects(verifyAuthenticatedObservation({receiptText:r.receiptText,receiptPin:r.receiptPin,trustedKeys:[{keyId:'sensor_a',publicKey:pem(wrong.publicKey,'spki')}]}),/AUTH_ACQUISITION_SIGNATURE/);
 await assert.rejects(verifyAuthenticatedObservation({receiptText:r.receiptText,receiptPin:r.receiptPin,trustedKeys:trusted,expectedChallenge:b64(Buffer.alloc(32,3))}),/AUTH_ACQUISITION_CHALLENGE/);
});
test('remote cleartext endpoint is refused before request',async()=>{const k=generateKeyPairSync('ed25519'),client=createAuthenticatedObservationClient({consentInspector:consent(),trustedKeys:[{keyId:'sensor_a',publicKey:pem(k.publicKey,'spki')}]});await assert.rejects(client.collect({endpointUrl:'http://example.com/observe',actionId:'read',sourceId:'source'}),/AUTH_ACQUISITION_ENDPOINT/);});

test('one-shot exact observation consent precedes contact and pins request bytes and recipient',async t=>{
 const k=generateKeyPairSync('ed25519'),url=await server(t,k),trustedKeys=[{keyId:'sensor_a',publicKey:pem(k.publicKey,'spki')}],intents=[],sent=[];
 const client=createAuthenticatedObservationClient({trustedKeys,consentInspector:createDisclosureConsentInspector({decide:i=>{intents.push(i);return 'allow';}}),randomBytes:n=>Buffer.alloc(n,2),fetchImpl:(u,init)=>{sent.push({u,init});return fetch(u,init);}});
 const r=await client.collect({endpointUrl:url,actionId:'read',sourceId:'source'});
 assert.equal(intents.length,1);assert.equal(sent.length,1);assert.equal(intents[0].destination,url);assert.equal(intents[0].planPin,await casePin(JSON.stringify({schema:'sutra-observation-contact/v1',endpoint:url,body:sent[0].init.body})));
 assert.deepEqual(intents[0].scopeOptions,['once']);assert.equal(sent[0].init.credentials,'omit');assert.equal(sent[0].init.redirect,'error');assert.equal(r.authentication,'ED25519_SIGNER_AND_CHALLENGE_VERIFIED');
 assert.equal(Object.isFrozen(r.body),true);
 await assert.rejects(client.collect({endpointUrl:url,actionId:'read',sourceId:'source'}),/CHALLENGE_REUSE/);assert.equal(sent.length,1);
 const imported=await verifyAuthenticatedObservation({receiptText:r.receiptText,receiptPin:r.receiptPin,trustedKeys});assert.equal(imported.authentication,'ED25519_SIGNER_VERIFIED');
});
test('missing consent, denial, revocation, and default remote egress fail before any fetch',async()=>{
 const k=generateKeyPairSync('ed25519'),trustedKeys=[{keyId:'sensor_a',publicKey:pem(k.publicKey,'spki')}],url='http://127.0.0.1:9000/observe';let calls=0;
 const fetchImpl=()=>{calls++;throw Error('unexpected');};
 assert.throws(()=>createAuthenticatedObservationClient({trustedKeys,fetchImpl}),e=>e.code==='INSPECTOR');
 const deny=createAuthenticatedObservationClient({trustedKeys,fetchImpl,consentInspector:createDisclosureConsentInspector({decide:()=> 'deny'})});
 await assert.rejects(deny.collect({endpointUrl:url,actionId:'read',sourceId:'source'}),e=>e.code==='CONSENT_DENIED');
 let inspector;inspector=createDisclosureConsentInspector({decide:()=>{inspector.clearSession();return 'allow';}});
 await assert.rejects(createAuthenticatedObservationClient({trustedKeys,fetchImpl,consentInspector:inspector}).collect({endpointUrl:url,actionId:'read',sourceId:'source'}),e=>e.code==='CANCELLED');
 await assert.rejects(createAuthenticatedObservationClient({trustedKeys,consentInspector:consent()}).collect({endpointUrl:'https://example.com/observe',actionId:'read',sourceId:'source'}),/EGRESS_TRANSPORT_REQUIRED/);
 assert.equal(calls,0);
});
test('oversized, wrong URL, redirected, partial and invalid UTF-8 receipt responses refuse',async()=>{
 const k=generateKeyPairSync('ed25519'),trustedKeys=[{keyId:'sensor_a',publicKey:pem(k.publicKey,'spki')}],url='http://127.0.0.1:9000/observe';
 const mk=body=>new Response(body,{status:200,headers:{'content-type':'application/json'}});
 for(const make of [()=>mk(new Uint8Array(131073)),()=>new Response('x',{headers:{'content-type':'application/json','content-length':'131073'}}),()=>{const r=mk('x');Object.defineProperty(r,'url',{value:'http://127.0.0.1:9001/observe'});return r;},()=>{const r=mk('x');Object.defineProperty(r,'redirected',{value:true});return r;},()=>new Response('x',{status:206,headers:{'content-type':'application/json','content-range':'bytes 0-0/2'}}),()=>mk(new Uint8Array([255]))]){
  const client=createAuthenticatedObservationClient({trustedKeys,fetchImpl:async()=>make(),consentInspector:consent()});await assert.rejects(client.collect({endpointUrl:url,actionId:'read',sourceId:'source'}));
 }
});
test('header and body deadlines bound uncooperative fetch and stream with cancellation',async()=>{
 const k=generateKeyPairSync('ed25519'),trustedKeys=[{keyId:'sensor_a',publicKey:pem(k.publicKey,'spki')}],url='http://127.0.0.1:9000/observe';let cancelled=0;
 // Hold an event-loop handle because AbortSignal.timeout is unref'd.
 const hold=setInterval(()=>{},1000);
 try{
  for(const fetchImpl of [()=>new Promise(()=>{}),async()=>new Response(new ReadableStream({pull(){return new Promise(()=>{});},cancel(){cancelled++;}}),{headers:{'content-type':'application/json'}})]){
   const client=createAuthenticatedObservationClient({trustedKeys,fetchImpl,timeoutMs:25,consentInspector:consent()});
   await assert.rejects(client.collect({endpointUrl:url,actionId:'read',sourceId:'source'}),/CANCELLED/);
  }
  assert.equal(cancelled,1);
 }finally{clearInterval(hold);}
});
test('signed but wrong-source observation cannot satisfy declared action',async t=>{
 const k=generateKeyPairSync('ed25519'),url=await server(t,k),trustedKeys=[{keyId:'sensor_a',publicKey:pem(k.publicKey,'spki')}];
 const client=createAuthenticatedObservationClient({trustedKeys,consentInspector:consent()}),r=await client.collect({endpointUrl:url,actionId:'read',sourceId:'other'});
 const f=await policyFixture(),bundle=JSON.stringify({version:1,tracePin:f.tracePin,receipts:[{receiptText:r.receiptText,receiptPin:r.receiptPin}]});
 await assert.rejects(replayAuthenticatedAcquisitionPath({...f,authenticatedReceiptsText:bundle,authenticatedReceiptsPin:await casePin(bundle),trustedKeys}),/ACQUISITION_PATH_RECEIPT_MAPPING/);
});

test('signed ancestry identifies same public key under different aliases, duplicated source bytes and unknown distinct origins',async t=>{
 const k=generateKeyPairSync('ed25519'),other=generateKeyPairSync('ed25519'),a=await server(t,k,'alias_a'),b=await server(t,k,'alias_b'),c=await server(t,other,'other');
 const trustedKeys=[{keyId:'alias_a',publicKey:pem(k.publicKey,'spki')},{keyId:'alias_b',publicKey:pem(k.publicKey,'spki')},{keyId:'other',publicKey:pem(other.publicKey,'spki')}];
 let n=1;const client=createAuthenticatedObservationClient({trustedKeys,consentInspector:consent(),randomBytes:size=>Buffer.alloc(size,n++)});
 const rows=await Promise.all([client.collect({endpointUrl:a,actionId:'first',sourceId:'s1'}),client.collect({endpointUrl:b,actionId:'second',sourceId:'s2'}),client.collect({endpointUrl:c,actionId:'third',sourceId:'s3'}),client.collect({endpointUrl:a,actionId:'fourth',sourceId:'s1'})]);
 assert.equal(rows[0].signerKeyPin,rows[1].signerKeyPin);assert.notEqual(rows[0].signerKeyPin,rows[2].signerKeyPin);
 const report=observationAncestry(rows);
 assert.deepEqual(report.pairs[0].overlap,['EXACT_SOURCE_BYTES','SIGNER_KEY']);
 assert.deepEqual(report.pairs[1].overlap,['EXACT_SOURCE_BYTES']);
 assert.deepEqual(report.pairs[2].overlap,['DECLARED_SOURCE_ID','EXACT_SOURCE_BYTES','SIGNER_KEY','HOST_OBSERVED_ENDPOINT']);
 assert.equal(report.independentEvidenceCount,null);assert.ok(report.pairs.every(x=>x.independence==='NOT_ESTABLISHED'));
 const imported=await verifyAuthenticatedObservation({receiptText:rows[0].receiptText,receiptPin:rows[0].receiptPin,trustedKeys});assert.equal(observationAncestry([imported]).observations[0].contactEndpoint,null);
 // A different signed document and key still cannot prove independence.
 const body={...rows[2].body,sourceText:'different high',start:10,end:14,sourcePin:await casePin('different high')},bodyText=JSON.stringify(body),bodyPin=await casePin(bodyText),receiptText=JSON.stringify({version:'sutra-authenticated-observation/v1',keyId:'other',bodyText,bodyPin,signature:sign(null,Buffer.from('SUTRA/authenticated-observation/v1\0other\0'+bodyPin),other.privateKey).toString('base64url')});
 const distinct=await verifyAuthenticatedObservation({receiptText,receiptPin:await casePin(receiptText),trustedKeys});
 const p=observationAncestry([imported,distinct]);assert.deepEqual(p.pairs[0].overlap,[]);assert.equal(p.pairs[0].independence,'NOT_ESTABLISHED');assert.equal(p.independentEvidenceCount,null);
});

test('ancestry rejects copied, fabricated and sparse rows; reverified imports do not inherit endpoint claims',async t=>{
 const k=generateKeyPairSync('ed25519'),url=await server(t,k),trustedKeys=[{keyId:'sensor_a',publicKey:pem(k.publicKey,'spki')}];
 const r=await createAuthenticatedObservationClient({trustedKeys,consentInspector:consent()}).collect({endpointUrl:url,actionId:'read',sourceId:'source'});
 assert.equal(observationAncestry([r]).observations[0].contactEndpoint,url);
 for(const row of [{...r},{...r,contactEndpoint:'https://fake.example/observe'},JSON.parse(JSON.stringify(r)),null,{}]){
  assert.throws(()=>observationAncestry([row]),/ANCESTRY_UNVERIFIED/);
 }
 assert.throws(()=>observationAncestry(Array(1)),/ANCESTRY_UNVERIFIED/);
 let ran=0;const accessor=[r];Object.defineProperty(accessor,'0',{enumerable:true,get(){ran++;return r;}});
 assert.throws(()=>observationAncestry(accessor),/ANCESTRY_UNVERIFIED/);assert.equal(ran,0);
 const iterator=[r];iterator[Symbol.iterator]=function*(){ran++;yield r;};
 assert.throws(()=>observationAncestry(iterator),/ANCESTRY_UNVERIFIED/);assert.equal(ran,0);
 assert.throws(()=>observationAncestry(Array(7).fill(r)),/ANCESTRY_LIMIT/);
 const imported=await verifyAuthenticatedObservation({receiptText:r.receiptText,receiptPin:r.receiptPin,trustedKeys});
 assert.equal(observationAncestry([imported]).observations[0].contactEndpoint,null);
 assert.throws(()=>observationAncestry([{...imported,contactEndpoint:url}]),/ANCESTRY_UNVERIFIED/);
 assert.deepEqual(observationAncestry([]).pairs,[]);
});
test('authenticated replay refuses oversized ASCII and multibyte bundles even with recomputed pins',async()=>{
 for(const authenticatedReceiptsText of ['x'.repeat(262145),'é'.repeat(131073)]){
  await assert.rejects(replayAuthenticatedAcquisitionPath({authenticatedReceiptsText,authenticatedReceiptsPin:'sha256:'+createHash('sha256').update(authenticatedReceiptsText).digest('hex')}),/BUNDLE_PIN/);
 }
});

test('authenticated acquisition consumes the same cumulative disclosure budget before egress',async t=>{
 const k=generateKeyPairSync('ed25519'),url=await server(t,k),trustedKeys=[{keyId:'sensor_a',publicKey:pem(k.publicKey,'spki')}],classes={metadata:1000,source_text:1000,raw_binding:1000,derived_result:1000,private_field:1000};
 const budget=createDisclosureBudget({maxBytes:1000,maxFields:4,perRecipientBytes:1000,perRecipientFields:4,maxClassBytes:classes});let contacts=0,n=1;
 const inspector=createDisclosureConsentInspector({decide:()=> 'allow',budget,exposureClass:'raw_binding'});
 const client=createAuthenticatedObservationClient({trustedKeys,consentInspector:inspector,randomBytes:size=>Buffer.alloc(size,n++),fetchImpl:(u,init)=>{contacts++;return fetch(u,init);}});
 const first=await client.collect({endpointUrl:url,actionId:'read',sourceId:'source'});assert.equal(first.authentication,'ED25519_SIGNER_AND_CHALLENGE_VERIFIED');assert.equal(contacts,1);assert.equal(budget.snapshot().used.fields,4);
 await assert.rejects(client.collect({endpointUrl:url,actionId:'read2',sourceId:'source'}),e=>e.code==='EXHAUSTED');assert.equal(contacts,1,'exhausted disclosure budget must refuse before second observation POST');
});
