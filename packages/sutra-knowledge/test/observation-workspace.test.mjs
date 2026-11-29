import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {generateKeyPairSync,sign} from 'node:crypto';
import {createObservationWorkspaceHost} from '../observation-workspace-host.mjs';
import {createObservationHostClient,verifyWorkspaceObservation} from '../../../apps/sutra-v2/src/observation-host.js';
import {pinnedPublicHttp} from '../../sutra-research/pinned-public-http.js';
import {casePin} from '../pinned-investigation.js';
import {sealReviewedDraft,draftComparisonProposal} from '../reviewed-draft.js';
import {sealInvestigationVersion} from '../investigation-revision.js';
import {FACETS} from '../semantic-investigation.js';
async function contextFixture(){
 const question='Does the supplied quantity exceed the limit?',source='Quantity: 2; Limit: 3;',type={kind:'ratio',unit:'one',scope:'synthetic',dimension:[0,0,0]};
 const {contractText,pin}=await sealReviewedDraft(JSON.stringify({version:1,question,sources:[{id:'source',lineage:'synthetic',text:source}],bindings:[['x',source.indexOf('2')],['limit',source.indexOf('3')]].map(([id,start])=>({id,sourceId:'source',start,end:start+1,type}))}));
 const proposal=await draftComparisonProposal(contractText,pin,'x','limit','gt'),candidates=['a','b'].map(id=>({id,meaning:id,facets:Object.fromEntries(FACETS.map(k=>[k,null]))}));
 const batchText=JSON.stringify({version:1,contractDigest:pin,proposals:candidates.map(c=>({id:c.id,proposalText:proposal}))}),annotationText=JSON.stringify({version:1,contractDigest:pin,batchDigest:await casePin(batchText),candidates});
 const v=await sealInvestigationVersion({contractText,contractPin:pin,batchText,annotationText,annotationPin:await casePin(annotationText)});
 const gridText=JSON.stringify({version:1,versionDigest:v.digest,axes:[{bindingId:'x',values:['2/1','4/1']}],maxAssignments:16}),gridPin=await casePin(gridText);
 const policyText=JSON.stringify({version:1,versionDigest:v.digest,gridDigest:gridPin,costUnit:'loss_units',exposureUnit:'abstract_units',exposureBudget:1,sourceCosts:[{id:'source',costUpper:1}],initiallyAcquired:[],decisions:[{id:'choose_true',loss:{constraint_satisfied:0,constraint_refuted:10}},{id:'choose_false',loss:{constraint_satisfied:10,constraint_refuted:0}},{id:'abstain',loss:{constraint_satisfied:6,constraint_refuted:6}}],actions:[{id:'read',sourceId:'source',bindingId:'x',readCostUpper:1,exposure:1,outcomes:[{value:'2/1',labels:['low']},{value:'4/1',labels:['high']}]}]}),policyPin=await casePin(policyText);
 const traceText=JSON.stringify({version:1,policyPin,events:[]}),tracePin=await casePin(traceText),receiptsText=JSON.stringify({version:1,tracePin,receipts:[]});
 return {versionText:v.versionText,versionPin:v.digest,gridText,gridPin,policyText,policyPin,traceText,tracePin,receiptsText,receiptsPin:await casePin(receiptsText)};
}
async function setup(t,{delay=false}={}){
 const context=await contextFixture(),keys=generateKeyPairSync('ed25519'),trustedKeys=[{keyId:'sensor',publicKey:keys.publicKey.export({format:'pem',type:'spki'}).toString()}],requests=[];
 let release;const gate=new Promise(r=>release=r);
 const server=createServer(async(req,res)=>{
  let text='';for await(const chunk of req)text+=chunk;const q=JSON.parse(text);requests.push({text,headers:req.headers});if(delay)await gate;
  const sourceText='測定 🧪: high',start=sourceText.indexOf('high'),bodyText=JSON.stringify({version:'sutra-authenticated-observation-body/v1',challenge:q.challenge,actionId:q.actionId,outcome:'high',sourceId:q.sourceId,sourceText,sourcePin:await casePin(sourceText),start,end:start+4}),bodyPin=await casePin(bodyText);
  res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({version:'sutra-authenticated-observation/v1',keyId:'sensor',bodyText,bodyPin,signature:sign(null,Buffer.from('SUTRA/authenticated-observation/v1\0sensor\0'+bodyPin),keys.privateKey).toString('base64url')}));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>{release();server.closeAllConnections();server.close();});
 const endpoint='http://127.0.0.1:'+server.address().port+'/observe';let current=context.versionPin;
 const host=createObservationWorkspaceHost({routes:[{actionId:'read',sourceId:'source',endpoint}],trustedKeys,assertCurrent:p=>{if(p!==current)throw Error('STALE');}});t.after(()=>host.call('cancel',{}));
 return {context,host,trustedKeys,requests,endpoint,release,revoke:()=>current='sha256:'+'0'.repeat(64)};
}
test('browser-to-host signed observation requires exact one-use preview; actual TCP bytes disclose no question or credential',async t=>{
 const f=await setup(t),client=createObservationHostClient(f.host),p=await client.prepare(f.context);
 assert.equal(f.requests.length,0);assert.equal(p.plan.intent.destination,f.endpoint);assert.equal(p.plan.versionPin,f.context.versionPin);assert.deepEqual(p.plan.intent.scopeOptions,['once']);
 await assert.rejects(f.host.call('execute',{planPin:'sha256:'+'0'.repeat(64),contextPin:p.plan.contextPin}),e=>e.code==='PLAN');assert.equal(f.requests.length,0);
 const result=await client.execute(p.planPin);assert.equal(result.status,'OBSERVED');assert.equal(result.receipt.authentication,'ED25519_SIGNER_AND_CHALLENGE_VERIFIED');assert.equal(result.receipt.body.sourceText,'測定 🧪: high');assert.equal(f.requests.length,1);
 assert.deepEqual(Object.keys(JSON.parse(f.requests[0].text)),['version','challenge','actionId','sourceId']);assert.equal(f.requests[0].headers.authorization,undefined);assert.equal(f.requests[0].headers.cookie,undefined);
 await assert.rejects(client.execute(p.planPin),/APPROVAL/);assert.equal(f.requests.length,1);assert.equal(result.authority,'NONE');
});
test('cancelled or revised preview makes zero contacts; cancellation after TCP contact rejects late publication',async t=>{
 const f=await setup(t,{delay:true}),client=createObservationHostClient(f.host),p=await client.prepare(f.context);
 await client.cancel();await assert.rejects(client.execute(p.planPin),/APPROVAL/);assert.equal(f.requests.length,0);
 const q=await client.prepare(f.context),running=client.execute(q.planPin);while(!f.requests.length)await new Promise(r=>setImmediate(r));await client.cancel();f.release();await assert.rejects(running,/STALE/);assert.equal(f.requests.length,1);
 await assert.rejects(client.prepare(f.context),e=>e.code==='ALREADY_ATTEMPTED');assert.equal((await f.host.call('status',{})).attempts[0].status,'OUTCOME_UNKNOWN');f.revoke();await assert.rejects(client.prepare(f.context),/STALE/);assert.equal(f.requests.length,1);
});
test('browser reconstructs challenged signature, context, source and policy; repinned mutations and signer substitution refuse',async t=>{
 const f=await setup(t),contextText=JSON.stringify(f.context),contextPin=await casePin(contextText),prepared=await f.host.call('prepare',{contextText,contextPin}),response=await f.host.call('execute',{planPin:prepared.planPin,contextPin});
 const input={prepared,context:f.context,contextPin,trustedKeys:f.trustedKeys};assert.equal((await verifyWorkspaceObservation({...input,response})).body.outcome,'high');
 for(const mutate of [r=>r.plan.versionPin='sha256:'+'0'.repeat(64),r=>r.receiptPin='sha256:'+'0'.repeat(64),r=>r.authority='TRUTH',r=>{const x=JSON.parse(r.receiptText);x.signature='A'.repeat(86);r.receiptText=JSON.stringify(x);},r=>{const x=JSON.parse(r.receiptText),b=JSON.parse(x.bodyText);b.outcome='low';x.bodyText=JSON.stringify(b);r.receiptText=JSON.stringify(x);}]){
  const r=structuredClone(response);mutate(r);if(r.receiptText!==response.receiptText)r.receiptPin=await casePin(r.receiptText);await assert.rejects(verifyWorkspaceObservation({...input,response:r}));
 }
 const other=generateKeyPairSync('ed25519');await assert.rejects(verifyWorkspaceObservation({...input,response,trustedKeys:[{keyId:'sensor',publicKey:other.publicKey.export({format:'pem',type:'spki'}).toString()}]}));
});
test('public observation egress screens DNS before TLS and never accepts a browser URL override',async()=>{
 const context=await contextFixture(),keys=generateKeyPairSync('ed25519'),trustedKeys=[{keyId:'sensor',publicKey:keys.publicKey.export({format:'pem',type:'spki'}).toString()}];let dials=0,resolves=0;
 const host=createObservationWorkspaceHost({routes:[{actionId:'read',sourceId:'source',endpoint:'https://observations.example.com/read'}],trustedKeys,assertCurrent:()=>{},publicTransport:args=>pinnedPublicHttp(args,{resolveAll:async()=>{resolves++;return [{address:'127.0.0.1',family:4}]},dialTls:()=>{dials++;throw Error('unexpected dial')}})});
 const client=createObservationHostClient(host),p=await client.prepare(context);assert.equal(resolves,0);assert.equal((await client.execute(p.planPin)).status,'OUTCOME_UNKNOWN');assert.equal(resolves,1);assert.equal(dials,0);
 await assert.rejects(host.call('prepare',{contextText:JSON.stringify(context),contextPin:await casePin(JSON.stringify(context)),endpoint:'https://evil.example.com'}),e=>e.code==='CONTEXT');assert.equal(resolves,1);
});
