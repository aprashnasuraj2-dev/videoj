// Ephemeral credential boundary candidate for future SUTRA multi-provider BYOK.
//
// This module deliberately does NOT persist secrets, contact a provider, expose a
// browser form, or enable inference. Secret values live only in a closure and are
// released solely to an explicitly injected trusted callback. Opaque handles are
// identity-bound; cloning/forging the public metadata cannot recover a secret.
// JavaScript cannot guarantee memory zeroization after removal.
export class CredentialVaultError extends Error{
 constructor(code){super('Credential vault refused ('+code+').');this.name='CredentialVaultError';this.code=code;}
}
const stop=code=>{throw new CredentialVaultError(code);};
const plain=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
const closed=(value,keys)=>{
 if(!plain(value))return false;
 const descriptors=Object.getOwnPropertyDescriptors(value);
 if(Object.values(descriptors).some(d=>typeof d.get==='function'||typeof d.set==='function'))return false;
 const actual=Reflect.ownKeys(value);
 return actual.length===keys.length&&actual.every(k=>typeof k==='string'&&keys.includes(k));
};
const dense=x=>Array.isArray(x)&&Object.getPrototypeOf(x)===Array.prototype&&Reflect.ownKeys(x).length===x.length+1&&Array.from({length:x.length},(_,i)=>i).every(i=>{const d=Object.getOwnPropertyDescriptor(x,String(i));return d?.enumerable&&Object.hasOwn(d,'value');});
const providerPattern=/^[a-z][a-z0-9-]{0,31}$/;
const modelPattern=/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,99}$/;
const labelPattern=/^[^\u0000-\u001f\u007f]{1,64}$/;
const secretValid=secret=>typeof secret==='string'&&secret.length>=8&&secret.length<=512&&secret.trim()===secret&&!/[\u0000-\u001f\u007f]/.test(secret);
const bytesToHex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
// Finite canary representations, not a general DLP engine. No recursive decode,
// fuzzy matching or secret-derived material leaves the ephemeral vault.
const encoder=new TextEncoder();
function secretForms(secret){
 const bytes=encoder.encode(secret),hex=bytesToHex(bytes);
 const base64=btoa(String.fromCharCode(...bytes)),unpadded=base64.replace(/=+$/,'');
 return [...new Set([secret,hex,hex.toUpperCase(),base64,unpadded,unpadded.replace(/\+/g,'-').replace(/\//g,'_')])];
}
function hasCanary(text,forms){
 if(typeof text!=='string')return false;
 if(forms.some(form=>text.includes(form)))return true;
 // Decode only contiguous valid percent escapes, once. Malformed unrelated
 // escapes must not hide a valid later sequence. Do not decode arbitrary URLs.
 const decoded=text.replace(/(?:%[0-9a-fA-F]{2})+/g,run=>{try{return decodeURIComponent(run);}catch{return run;}});
 return decoded!==text&&forms.some(form=>decoded.includes(form));
}

function normalizeCatalog(catalog){
 if(!Array.isArray(catalog)||catalog.length<1||catalog.length>8||!dense(catalog))stop('CATALOG');
 const seen=new Set();
 return Object.freeze(catalog.map(entry=>{
  if(!closed(entry,['id','label','models'])||typeof entry.id!=='string'||!providerPattern.test(entry.id)||typeof entry.label!=='string'||!labelPattern.test(entry.label)||
   !Array.isArray(entry.models)||entry.models.length<1||entry.models.length>16||!dense(entry.models)||
   entry.models.some(model=>typeof model!=='string'||!modelPattern.test(model))||
   new Set(entry.models).size!==entry.models.length||seen.has(entry.id))stop('CATALOG');
  seen.add(entry.id);
  return Object.freeze({id:entry.id,label:entry.label,models:Object.freeze([...entry.models])});
 }));
}

export function createEphemeralCredentialVault({catalog,randomBytes}={}){
 const providers=normalizeCatalog(catalog);
 const providerById=new Map(providers.map(p=>[p.id,p]));
 const fill=randomBytes??(length=>{
  if(!globalThis.crypto?.getRandomValues)stop('RANDOM');
  const bytes=new Uint8Array(length);globalThis.crypto.getRandomValues(bytes);return bytes;
 });
 if(typeof fill!=='function')stop('RANDOM');
 const profiles=new Map(),retiredIds=new Set();
 // Bounded lifetime allocation registry: profile identity is never reused in this vault.
 const MAX_LIFETIME_PROFILES=4096;
 const handles=new WeakMap();let adding=false;

 const allocateId=()=>{
  for(let attempt=0;attempt<4;attempt++){
   const bytes=fill(16);
   if(!(bytes instanceof Uint8Array)||bytes.length!==16)stop('RANDOM');
   const id=bytesToHex(bytes);
   if(!/^([0-9a-f]{32})$/.test(id)||/^0+$/.test(id))stop('RANDOM');
   if(!profiles.has(id)&&!retiredIds.has(id))return id;
  }
  stop('RANDOM_COLLISION');
 };
 const metadata=profile=>Object.freeze({
  profileId:profile.id,
  providerId:profile.provider.id,
  providerLabel:profile.provider.label,
  label:profile.label,
  models:profile.provider.models
 });
 const profileForHandle=handle=>{
  if(!plain(handle))stop('HANDLE');
  const id=handles.get(handle);
  const profile=id&&profiles.get(id);
  if(!profile||profile.handle!==handle)stop('HANDLE');
  return profile;
 };
 const listProfiles=()=>Object.freeze([...profiles.values()].map(metadata));
 const containsSecret=text=>typeof text==='string'&&[...profiles.values()].some(p=>hasCanary(text,p.forms));
 const publicFields=()=>['sutra-credential-handle-v1',...providers.flatMap(p=>[p.id,p.label,...p.models]),...[...profiles.values()].flatMap(p=>[p.id,p.label])];

 return Object.freeze({
  mode:'ephemeral-credential-vault',
  providers,
  addProfile(input){
   if(adding)stop('REENTRANT');adding=true;
   try{
   if(!closed(input,['providerId','label','credential'])||typeof input.providerId!=='string'||!providerById.has(input.providerId)||typeof input.label!=='string'||!labelPattern.test(input.label)||!secretValid(input.credential))stop('PROFILE');
   const forms=secretForms(input.credential);
   if(hasCanary(input.label,forms))stop('SECRET_LABEL');
   if(containsSecret(input.label))stop('SECRET_LABEL');
   if(publicFields().some(x=>hasCanary(x,forms)))stop('SECRET_METADATA');
   if(profiles.size>=8)stop('PROFILE_LIMIT');
   if(profiles.size+retiredIds.size>=MAX_LIFETIME_PROFILES)stop('LIFETIME_PROFILE_LIMIT');
   const id=allocateId(),provider=providerById.get(input.providerId);
   if(hasCanary(id,forms)||containsSecret(id))stop('SECRET_METADATA');
   const handle=Object.freeze(Object.assign(Object.create(null),{kind:'sutra-credential-handle-v1',profileId:id}));
   const profile={id,provider,label:input.label,secret:input.credential,forms,handle};
   profiles.set(id,profile);handles.set(handle,id);
   return Object.freeze({handle,profile:metadata(profile)});
   }finally{adding=false;}
  },
  list(){return listProfiles();},
  // Host-only bounded representation canary check; no secret value is returned. Not general DLP.
  containsSecret,
  getHandle(profileId){
   if(typeof profileId!=='string'||!profiles.has(profileId))stop('MISSING');
   return profiles.get(profileId).handle;
  },
  describe(handle){return metadata(profileForHandle(handle));},
  remove(handle){
   if(adding)stop('REENTRANT');
   const profile=profileForHandle(handle);
   handles.delete(handle);profiles.delete(profile.id);retiredIds.add(profile.id);profile.secret='';profile.forms.length=0;
   return true;
  },
  clear(){
   if(adding)stop('REENTRANT');
   for(const profile of profiles.values()){handles.delete(profile.handle);retiredIds.add(profile.id);profile.secret='';profile.forms.length=0;}
   profiles.clear();
  },
  use(handle,providerId,callback){
   const profile=profileForHandle(handle);
   if(providerId!==profile.provider.id)stop('PROVIDER_MISMATCH');
   if(typeof callback!=='function')stop('CALLBACK');
   return callback(profile.secret,metadata(profile));
  },
  exportMetadata(){
   return Object.freeze({version:'sutra-provider-profiles-v1',profiles:listProfiles()});
  }
 });
}
