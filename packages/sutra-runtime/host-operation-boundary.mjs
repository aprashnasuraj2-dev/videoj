// Common trusted-host lifecycle for effectful model, research, MCP and source calls.
// It composes authenticated principal sessions, independently witnessed authority,
// exact consent intent and a durable metadata-only operation ledger.
import {bindWitnessedConsent,witnessedIntentPin} from '../sutra-knowledge/witnessed-authority.js';
import {classifyOutcomeState} from './outcome-state.js';

const PIN=/^sha256:[a-f0-9]{64}$/, OP=/^op_[a-f0-9]{32}$/, ADAPTER=/^[a-z][a-z0-9-]{0,47}$/;
const fail=code=>{throw Object.assign(Error('Host operation boundary refused ('+code+').'),{code});};
const methods=(x,names)=>x&&typeof x==='object'&&names.every(k=>typeof Object.getOwnPropertyDescriptor(x,k)?.value==='function');
const same=(a,b)=>a.principalPin===b.principalPin&&a.generation===b.generation&&a.sessionId===b.sessionId&&a.expiresAt===b.expiresAt;
const identity=x=>{
 if(!x||typeof x!=='object'||Array.isArray(x)||Reflect.ownKeys(x).length!==3||!PIN.test(x.investigationId)||!OP.test(x.operationId)||!ADAPTER.test(x.adapterId))fail('IDENTITY');
 return Object.freeze({investigationId:x.investigationId,operationId:x.operationId,adapterId:x.adapterId});
};
export function createHostOperationBoundary({authenticator,session,authority,store,purpose='external_contact',onState,clock=Date.now,maxCapabilityMs=60000}={}){
 if(!methods(authenticator,['assertCurrent'])||!methods(authority,['snapshot','issue','perform','revoke'])||!methods(store,['claim','markContactStarted','complete','markUnknown','releaseBeforeEffect','inspect'])||typeof purpose!=='string'||!purpose.length||purpose.length>64||onState!==undefined&&typeof onState!=='function'||typeof clock!=='function'||!Number.isSafeInteger(maxCapabilityMs)||maxCapabilityMs<1||maxCapabilityMs>300000)fail('CONFIG');
 const emit=(state,detail)=>{try{onState?.(Object.freeze({state,...detail}));}catch{/* telemetry has no authority */}};
 async function current(){
  const c=await authenticator.assertCurrent(session),a=authority.snapshot();
  if(a.mode!=='ready'||a.principalPin!==c.principalPin||a.generation!==c.generation)fail('AUTHORITY');
  return c;
 }
 return Object.freeze({
  async perform({investigationId,operationId,adapterId,contact,inspector,signal}={},effect){
   if(typeof effect!=='function')fail('EFFECT');
   const id=identity({investigationId,operationId,adapterId}),c=await current(),binding=witnessedIntentPin(contact);
   let capability;const now=clock();if(!Number.isSafeInteger(now)||now<0||c.expiresAt<=now)fail('SESSION_EXPIRED');
   try{capability=await authority.issue({purpose,binding,expiresAt:Math.min(c.expiresAt,now+maxCapabilityMs)});}
   catch{fail('AUTHORITY');}
   let claimed=false,contacted=false,completed=false;
   try{
    const admitted=await store.claim(c,id);claimed=admitted===true;
    if(!claimed)fail('DUPLICATE_OPERATION');
    emit('awaiting_approval',{...id,outcomeState:'awaiting_approval'});
    const guarded=bindWitnessedConsent({authority,capability,inspector,purpose,binding});
    const value=await guarded.perform(contact,async(intent,activeSignal)=>{
     const again=await current();if(!same(c,again))fail('SESSION_CHANGED');
     await store.markContactStarted(c,id);contacted=true;emit('running',{...id,outcomeState:'running'});
     let result;
     try{result=await effect(intent,activeSignal);}
     catch(error){throw error;}
     await store.complete(c,id);completed=true;emit('verified_complete',{...id,outcomeState:'verified_complete'});return result;
    },{signal});
    return value;
   }catch(error){
    if(claimed&&!contacted){
     try{await store.releaseBeforeEffect(c,id);emit('refused',{...id,outcomeState:'refused'});}catch{/* conservative persisted reservation */}
    }else if(claimed&&!completed){
     try{await store.markUnknown(c,id);emit('outcome_unknown',{...id,outcomeState:'outcome_unknown'});}catch{/* conservative persisted reservation */}
    }
    throw error;
   }finally{try{authority.revoke(capability);}catch{}}
  },
  async inspect({investigationId,operationId,adapterId}={}){
   const c=await current(),row=await store.inspect(c,identity({investigationId,operationId,adapterId}));
   return row?Object.freeze({...row,outcomeState:row.outcomeState??classifyOutcomeState({status:row.persistedState})}):null;
  }
 });
}
