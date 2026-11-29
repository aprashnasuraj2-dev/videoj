// Node host adapter. The caller must supply an independently witnessed
// authority, authenticated principal, and provisioned operation ledger.
import {createHash} from 'node:crypto';
import {bindWitnessedConsent,witnessedIntentPin} from './witnessed-authority.js';
const fail=code=>{throw Object.assign(Error('Durable source dispatch refused ('+code+').'),{code});};
const PIN=/^sha256:[a-f0-9]{64}$/;
const hash=x=>'sha256:'+createHash('sha256').update(JSON.stringify(x)).digest('hex');
export function researchSourceIntent(source,planPin){
 return Object.freeze({operation:'public_source_read',destination:source.url,purpose:'Retrieve this exact public document for a quarantined research candidate.',disclosure:Object.freeze(['destination path','network address']),planPin});
}
export function sourceOperationId(principalPin,versionPin,url){
 if(typeof principalPin!=='string'||!PIN.test(principalPin)||typeof versionPin!=='string'||!PIN.test(versionPin)||typeof url!=='string')fail('IDENTITY');
 // The same logical source cannot be retried by renaming a source or editing
 // a plan's unrelated slots. A new investigation version is a new identity.
 return hash(['sutra-static-source-operation/v1',principalPin,versionPin,url]);
}
export function createWitnessedResearchDispatch({authority,ledger,capabilities}={}){
 if(!authority||!['snapshot','perform','assertCurrent'].every(k=>typeof authority[k]==='function')||!ledger||!['reserve','begin','cancel','settle'].every(k=>typeof ledger[k]==='function')||!(capabilities instanceof Map)||capabilities.size<1||capabilities.size>4)fail('CONFIG');
 const principalPin=authority.snapshot().principalPin;
 if(typeof principalPin!=='string'||!PIN.test(principalPin)||ledger.principalPin!==principalPin)fail('PRINCIPAL');
 const caps=new Map(capabilities);
 for(const [binding,cap] of caps)if(typeof binding!=='string'||!PIN.test(binding)||!cap)fail('CAPABILITY');
 return Object.freeze({async perform({source,planPin,versionPin,inspector,signal,read}={}){
  if(typeof read!=='function')fail('READ');
  const intent=researchSourceIntent(source,planPin),binding=witnessedIntentPin(intent,'disclosure'),purpose='research-source-read',capability=caps.get(binding);
  if(!capability)fail('CAPABILITY');
  const witnessed=bindWitnessedConsent({authority,capability,inspector,purpose,binding,intentKind:'disclosure'});
  const operationId=sourceOperationId(principalPin,versionPin,source.url);
  const requestPin=hash(['sutra-static-source-request/v1',versionPin,planPin,source.id,source.url,source.mediaType,source.maxBytes]);
  return witnessed.perform(intent,async(_intent,active)=>{
   if(active.aborted)fail('CANCELLED');
   const lease=await ledger.reserve({operationId,investigationPin:versionPin,provider:'public-https',kind:'source-read',requestPin,units:source.maxBytes});
   if(!lease)fail('DUPLICATE_OR_UNRESOLVED');
   let beginAttempted=false;
   try{
    await authority.assertCurrent(capability,{purpose,binding});
    if(active.aborted)fail('CANCELLED');
    // Set the fence before awaiting acknowledgement. On an ambiguous commit,
    // never call read and never relabel this reservation as uncontacted.
    beginAttempted=true;
    await ledger.begin(lease);
    await authority.assertCurrent(capability,{purpose,binding});
    if(active.aborted)fail('CANCELLED');
    const result=await read(_intent,active);
    if(typeof result?.contentDigest!=='string'||!PIN.test(result.contentDigest)||result.sourceId!==source.id||result.url!==source.url||result.mediaType!==source.mediaType||!Number.isSafeInteger(result.bytes)||result.bytes<1||result.bytes>source.maxBytes||typeof result.sourceCandidate?.text!=='string'||Buffer.byteLength(result.sourceCandidate.text)!==result.bytes||'sha256:'+createHash('sha256').update(result.sourceCandidate.text).digest('hex')!==result.contentDigest||result.truthStatus!=='UNVERIFIED'||result.adoption!=='NONE')fail('RESULT');
    const outcomePin=hash(['sutra-static-source-outcome/v1',requestPin,result.contentDigest,result.bytes,result.retrievedAt]);
    await ledger.settle(lease,outcomePin);
    // bindWitnessedConsent performs a fresh witness check before publishing.
    // A known outcome is accounting, not an authorization to publish.
    return result;
   }catch(e){
    if(!beginAttempted)try{await ledger.cancel(lease);}catch{/* Durable reservation may require expiry. */}
    throw e;
   }
  },{signal});
 }});
}
