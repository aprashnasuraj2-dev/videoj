// Trusted Node host identity boundary. The external issuer and current-generation
// source must be separately provisioned; neither is derived from request bodies.
import {createHash,createPublicKey,verify} from 'node:crypto';
import {parseUniqueJson} from './strict-json.js';
const ID=/^[A-Za-z0-9][A-Za-z0-9_.:@-]{0,127}$/, PIN=/^sha256:[a-f0-9]{64}$/;
const fail=code=>{throw Object.assign(Error('Principal authority refused ('+code+').'),{code});};
const id=x=>typeof x==='string'&&ID.test(x);
const integer=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
function closed(x,keys){return x&&typeof x==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(x))&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value');});}
export function normalizePrincipalIdentity(p){
 if(!closed(p,['tenantId','ownerId'])||!id(p.tenantId)||!id(p.ownerId))fail('PRINCIPAL');
 return Object.freeze({tenantId:p.tenantId,ownerId:p.ownerId});
}
// Keep the existing recovery-checkpoint domain and pin exactly compatible.
export function principalIdentityPin(p){
 const {tenantId,ownerId}=normalizePrincipalIdentity(p);
 return 'sha256:'+createHash('sha256').update(JSON.stringify(['sutra-recovery-principal/v1',tenantId,ownerId])).digest('hex');
}
const keyIndex=(issuer,keyId)=>JSON.stringify([issuer,keyId]);
const message=(keyId,text)=>Buffer.from('SUTRA/authenticated-principal/v1\0'+keyId+'\0'+text,'utf8');
export function createPrincipalAuthenticator({issuers,audience,getCurrentGeneration,now=Date.now,maxLifetimeMs=900000,maxSessions=1024}={}){
 if(!Array.isArray(issuers)||issuers.length<1||issuers.length>32||!id(audience)||typeof getCurrentGeneration!=='function'||typeof now!=='function'||!integer(maxLifetimeMs,1,900000)||!integer(maxSessions,1,4096))fail('CONFIG');
 const trusted=new Map();
 for(const entry of issuers){
  if(!closed(entry,['issuer','keyId','publicKey'])||!id(entry.issuer)||!id(entry.keyId)||typeof entry.publicKey!=='string'||entry.publicKey.length>2048)fail('CONFIG');
  const idx=keyIndex(entry.issuer,entry.keyId);if(trusted.has(idx))fail('CONFIG');
  let key;try{key=createPublicKey(entry.publicKey);}catch{fail('CONFIG');}
  if(key.asymmetricKeyType!=='ed25519')fail('CONFIG');trusted.set(idx,key);
 }
 const handles=new WeakMap(),active=new Set();let previous=-1,closedHost=false;
 const clock=()=>{const t=now();if(!integer(t,0,Number.MAX_SAFE_INTEGER)||t<previous)fail('CLOCK');previous=t;return t;};
 const ensure=()=>{if(closedHost)fail('CLOSED');};
 const prune=t=>{for(const h of active)if(handles.get(h).expiresAt<=t){active.delete(h);handles.delete(h);}};
 function timeCheck(c){const t=clock();if(c.issuedAt>t||c.expiresAt<=t||c.expiresAt-c.issuedAt>maxLifetimeMs)fail('EXPIRED');return t;}
 async function current(c){
  ensure();timeCheck(c);let generation;
  try{generation=await getCurrentGeneration(c.principalPin);}catch{fail('GENERATION_UNAVAILABLE');}
  ensure();timeCheck(c);
  if(!integer(generation,1,2147483647)||generation!==c.generation)fail('GENERATION');
 }
 async function authenticate(envelope){
  ensure();
  if(!closed(envelope,['keyId','claimsText','signature'])||!id(envelope.keyId)||typeof envelope.claimsText!=='string'||Buffer.byteLength(envelope.claimsText)>4096||typeof envelope.signature!=='string'||! /^[A-Za-z0-9_-]{86}$/.test(envelope.signature))fail('ENVELOPE');
  let c;try{c=parseUniqueJson(envelope.claimsText,{maxChars:4096,maxDepth:4});}catch{fail('CLAIMS');}
  if(!closed(c,['version','issuer','audience','tenantId','ownerId','issuedAt','expiresAt','generation','sessionId'])||c.version!=='sutra-authenticated-principal/v1'||!id(c.issuer)||c.audience!==audience||!id(c.sessionId)||!integer(c.issuedAt,0,Number.MAX_SAFE_INTEGER)||!integer(c.expiresAt,c.issuedAt+1,Number.MAX_SAFE_INTEGER)||!integer(c.generation,1,2147483647))fail('CLAIMS');
  const principal=normalizePrincipalIdentity({tenantId:c.tenantId,ownerId:c.ownerId}),key=trusted.get(keyIndex(c.issuer,envelope.keyId));
  const sig=Buffer.from(envelope.signature,'base64url');
  if(!key||sig.length!==64||sig.toString('base64url')!==envelope.signature||!verify(null,message(envelope.keyId,envelope.claimsText),key,sig))fail('SIGNATURE');
  const state={...c,principal,principalPin:principalIdentityPin(principal)};
  await current(state);
  prune(clock());if(active.size>=maxSessions)fail('SESSION_LIMIT');
  const h=Object.freeze(Object.create(null));handles.set(h,state);active.add(h);return h;
 }
 async function assertCurrent(handle){
  ensure();const c=handles.get(handle);if(!c)fail('SESSION');
  await current(c);
  if(handles.get(handle)!==c)fail('SESSION');
  return Object.freeze({principal:c.principal,principalPin:c.principalPin,generation:c.generation,sessionId:c.sessionId,expiresAt:c.expiresAt});
 }
 function revokeLocal(handle){if(!handles.has(handle))fail('SESSION');handles.delete(handle);active.delete(handle);}
 return Object.freeze({authenticate,assertCurrent,revokeLocal,close(){closedHost=true;for(const h of active)handles.delete(h);active.clear();}});
}
// Bearer assertion: the trusted issuer may intentionally reissue the same
// session. This is authentication, not operation idempotency or proof of possession.
