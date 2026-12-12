import test from 'node:test';import assert from 'node:assert/strict';
import {beginAccountConnection,finishAccountConnection,revokeHostedOtariKey} from './account-connect.js';
const href='https://sutra.test/work?tab=ai#connect',now=1000000;
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),values:()=>[...m.values()]};};
for(const provider of ['otari','openrouter'])test(provider+' hosted PKCE, exact exchange and one-use callback',async()=>{
 const storage=store(),url=new URL(await beginAccountConnection({provider,href,storage,now})),tx=JSON.parse(storage.values()[0]);let restored='',calls=0;
 assert.equal(url.searchParams.get('code_challenge_method'),'S256');assert.equal(url.searchParams.get('state'),tx.state);assert.ok(!url.href.includes(tx.verifier));
 const callback='https://sutra.test/work?code=fixture_code&state='+tx.state+(provider==='otari'?'&iss=https%3A%2F%2Fotari.ai':'');
 const args={href:callback,storage,now:now+1,restore:x=>restored=x,fetchImpl:async(url,init)=>{
  calls++;assert.equal(restored,'/work?tab=ai#connect');assert.equal(init.redirect,'error');assert.equal(init.credentials,'omit');assert.equal(init.referrerPolicy,'no-referrer');
  assert.equal(url,provider==='otari'?'https://otari.ai/api/v1/oauth/apps/token':'https://openrouter.ai/api/v1/auth/keys');
  if(provider==='otari'){assert.equal(init.body.get('code_verifier'),tx.verifier);assert.equal(init.body.get('redirect_uri'),'https://sutra.test/work');}else assert.equal(JSON.parse(init.body).code_verifier,tx.verifier);
  return Response.json(provider==='otari'?{access_token:'otk_v1_eu_FIXTURE'}:{key:'sk-or-FIXTURE'});
 }};
 const r=await finishAccountConnection(args);assert.equal(r.provider,provider==='otari'?'otari_eu':provider);assert.equal(calls,1);assert.deepEqual(storage.values(),[]);assert.equal(await finishAccountConnection(args),null);
});
test('mismatched, duplicate, expired and denied callbacks never exchange',async()=>{
 for(const kind of ['state','issuer','duplicate','expired','denied']){
  const storage=store(),url=new URL(await beginAccountConnection({provider:'otari',href,storage,now}));let calls=0;
  const cb=new URL('https://sutra.test/work');cb.searchParams.set('code','fixture_code');cb.searchParams.set('state',kind==='state'?'bad':url.searchParams.get('state'));cb.searchParams.set('iss',kind==='issuer'?'https://other.test':'https://otari.ai');if(kind==='duplicate')cb.searchParams.append('code','other');if(kind==='denied')cb.searchParams.set('error','access_denied');
  await assert.rejects(finishAccountConnection({href:cb.href,storage,restore:()=>{},now:kind==='expired'?now+1800001:now,fetchImpl:async()=>{calls++;throw Error('unexpected')}}));assert.equal(calls,0);assert.deepEqual(storage.values(),[]);
 }
});

test('Otari key self-revocation requires explicit approval and exact empty success',async()=>{
 const apiKey='otk_v1_eu_FIXTURE_REVOKE';let calls=0;
 const fetchImpl=async(url,init)=>{calls++;assert.equal(url,'https://otari.ai/api/v1/oauth/apps/revoke');assert.equal(init.method,'POST');assert.equal(init.credentials,'omit');assert.equal(init.redirect,'error');assert.equal(init.referrerPolicy,'no-referrer');assert.equal(init.headers.Authorization,undefined);assert.equal(init.body.get('token'),apiKey);assert.equal(init.body.get('token_type_hint'),'access_token');return new Response(null,{status:200});};
 await assert.rejects(revokeHostedOtariKey({apiKey,fetchImpl}),/REVOKE_APPROVAL_REQUIRED/);assert.equal(calls,0);
 assert.deepEqual(await revokeHostedOtariKey({apiKey,approved:true,fetchImpl}),{status:'provider-acknowledged'});assert.equal(calls,1);
 for(const response of [new Response('unexpected',{status:200}),new Response(null,{status:503}),new Response(null,{status:302})]){
  await assert.rejects(revokeHostedOtariKey({apiKey,approved:true,fetchImpl:async()=>response}),/REVOKE_UNCONFIRMED/);
 }
});
