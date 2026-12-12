// Hosted provider connection, based on the official agentic-web starter's
// otari-connect.js and openrouter-connect.js. No provider passwords or API keys
// in storage; only a short-lived, one-use PKCE transaction survives redirect.
import {readBoundedResponse,isFullJson} from '../sutra-runtime/bounded-response.js';
import {parseUniqueJson} from '../sutra-runtime/strict-json.js';
const pendingKey='sutra-provider-connect/v1';
const profiles=Object.freeze({
 otari:Object.freeze({auth:'https://otari.ai/api/v1/oauth/apps/authorize',token:'https://otari.ai/api/v1/oauth/apps/token',issuer:'https://otari.ai',ttl:1800000,prefix:'otk_',manage:'https://otari.ai/dashboard#/keys'}),
 openrouter:Object.freeze({auth:'https://openrouter.ai/auth',token:'https://openrouter.ai/api/v1/auth/keys',ttl:600000,prefix:'sk-or-',manage:'https://openrouter.ai/keys'})
});
const fail=code=>{throw Error(code);};
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const random=n=>b64(crypto.getRandomValues(new Uint8Array(n)));
const tokenText=v=>typeof v==='string'&&/^[A-Za-z0-9._~-]{8,4096}$/.test(v);
function locationFor(href){
 const u=new URL(href);
 if(u.username||u.password||!(u.protocol==='https:'||u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname))||u.origin.length>128)fail('CONNECT_ORIGIN');
 return u;
}
export async function beginAccountConnection({provider,href,storage,now=Date.now()}){
 if(!Object.hasOwn(profiles,provider))fail('CONNECT_PROVIDER');
 const u=locationFor(href),p=profiles[provider],verifier=random(32),state=random(24);
 const challenge=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
 const redirect=u.origin+u.pathname;
 const tx={provider,verifier,state,redirect,original:u.pathname+u.search+u.hash,startedAt:now};
 storage.setItem(pendingKey,JSON.stringify(tx));
 const url=new URL(p.auth);
 const params=provider==='otari'?{client_id:u.origin,redirect_uri:redirect,response_type:'code',limit:'5',expiration:'30-days'}:{callback_url:redirect,key_label:('SUTRA ('+u.host+')').slice(0,100)};
 for(const [k,v] of Object.entries({...params,state,code_challenge:challenge,code_challenge_method:'S256'}))url.searchParams.set(k,v);
 return url.href;
}
export async function finishAccountConnection({href,storage,restore,fetchImpl=fetch,now=Date.now(),signal}){
 const raw=storage.getItem(pendingKey);if(raw===null)return null;
 storage.removeItem(pendingKey);
 let tx;try{tx=parseUniqueJson(raw,{maxChars:8192,maxDepth:4});}catch{fail('CONNECT_TRANSACTION');}
 const u=locationFor(href),p=Object.hasOwn(profiles,tx?.provider)?profiles[tx.provider]:null;
 if(!p||tx.redirect!==u.origin+u.pathname||typeof tx.original!=='string'||tx.original.length>4096||!tx.original.startsWith('/')||tx.original.startsWith('//')||new URL(tx.original,u.origin).origin!==u.origin||!tokenText(tx.verifier)||!tokenText(tx.state))fail('CONNECT_TRANSACTION');
 // Strip the returned code before network exchange; never leave it in history.
 restore(tx.original);
 for(const k of ['code','state','iss','error'])if(u.searchParams.getAll(k).length>1)fail('CONNECT_CALLBACK');
 if(!Number.isSafeInteger(tx.startedAt)||tx.startedAt>now||now-tx.startedAt>p.ttl||u.searchParams.get('state')!==tx.state)fail('CONNECT_STATE');
 if(p.issuer&&u.searchParams.get('iss')!==p.issuer)fail('CONNECT_ISSUER');
 if(u.searchParams.has('error'))fail('CONNECT_DENIED');
 const code=u.searchParams.get('code');if(!tokenText(code))fail('CONNECT_CODE');
 const otari=tx.provider==='otari';
 const body=otari?new URLSearchParams({grant_type:'authorization_code',client_id:u.origin,redirect_uri:tx.redirect,code,code_verifier:tx.verifier}):JSON.stringify({code,code_verifier:tx.verifier,code_challenge_method:'S256'});
 const timeout=AbortSignal.timeout(15000),combined=signal?AbortSignal.any([timeout,signal]):timeout;
 let response;
 try{response=await readBoundedResponse({url:p.token,fetchImpl,signal:combined,maxBytes:16384,init:{method:'POST',headers:{'Content-Type':otari?'application/x-www-form-urlencoded':'application/json',Accept:'application/json'},body},inspect:isFullJson});}catch{fail('CONNECT_EXCHANGE');}
 if(!response.bytes)fail('CONNECT_EXCHANGE');
 let reply;try{reply=parseUniqueJson(new TextDecoder('utf-8',{fatal:true}).decode(response.bytes),{maxChars:16384,maxDepth:8});}catch{fail('CONNECT_RESPONSE');}
 const apiKey=otari?reply.access_token:reply.key;
 if(!tokenText(apiKey)||!apiKey.startsWith(p.prefix))fail('CONNECT_RESPONSE');
 const provider=otari&&apiKey.startsWith('otk_v1_eu_')?'otari_eu':tx.provider;
 return {provider,apiKey,manageUrl:p.manage,connectionSource:'hosted'};
}

 // Official Otari OAuth key self-revocation. Only the credential presented in
 // the POST can be revoked. No automatic retries or redirect following.
 export async function revokeHostedOtariKey({apiKey,approved=false,fetchImpl=fetch,signal}={}){
  if(approved!==true)fail('REVOKE_APPROVAL_REQUIRED');
  if(!tokenText(apiKey)||!apiKey.startsWith('otk_')||typeof fetchImpl!=='function')fail('REVOKE_CONFIG');
  const timeout=AbortSignal.timeout(10000),active=signal?AbortSignal.any([signal,timeout]):timeout;
  try{
   const response=await readBoundedResponse({url:'https://otari.ai/api/v1/oauth/apps/revoke',fetchImpl,signal:active,maxBytes:0,init:{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({token:apiKey,token_type_hint:'access_token'})},inspect:r=>{
    if(r.status!==200||r.headers.has('content-range')||r.headers.has('content-length')&&r.headers.get('content-length')!=='0')fail('REVOKE_RESPONSE');
    return r.body!==null;
   }});
   if(active.aborted||response.bytes?.byteLength)fail('REVOKE_RESPONSE');
   return Object.freeze({status:'provider-acknowledged'});
  }catch{fail('REVOKE_UNCONFIRMED');}
 }
