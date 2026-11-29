// Common trusted-host lifecycle for effectful model, research, MCP and source calls.
// It composes authenticated principal sessions, independently witnessed authority,
// exact consent intent and the established five-scope durable operation authority.
// Operational "units" are always one contact attempt; token, monetary and
// disclosure budgets remain separate authorities with their own dimensions.
import {createHash} from 'node:crypto';
import {bindWitnessedConsent,witnessedIntentPin} from '../sutra-knowledge/witnessed-authority.js';

const PIN=/^sha256:[a-f0-9]{64}$/, ADAPTER=/^[a-z][a-z0-9-]{0,63}$/;
const fail=code=>{throw Object.assign(Error('Host operation boundary refused ('+code+').'),{code});};
const methods=(x,names)=>x&&typeof x==='object'&&names.every(k=>typeof Object.getOwnPropertyDescriptor(x,k)?.value==='function');
const same=(a,b)=>a.principalPin===b.principalPin&&a.generation===b.generation&&a.sessionId===b.sessionId&&a.expiresAt===b.expiresAt;
const pin=text=>'sha256:'+createHash('sha256').update(text).digest('hex');
const identity=x=>{
 if(!x||typeof x!=='object'||Array.isArray(x)||Reflect.ownKeys(x).length!==3||
  typeof x.investigationId!=='string'||!PIN.test(x.investigationId)||
  typeof x.operationId!=='string'||!PIN.test(x.operationId)||
  typeof x.adapterId!=='string'||!ADAPTER.test(x.adapterId))fail('IDENTITY');
 return Object.freeze({investigationId:x.investigationId,operationId:x.operationId,adapterId:x.adapterId});
};
const canonical=state=>({
 reserved:'awaiting_approval',dispatching:'running',unknown:'outcome_unknown',
 settled:'verified_complete',not_contacted:'refused'
})[state]??'failed';

export function createHostOperationBoundary({authenticator,session,authority,operationAuthority,resourceGovernance,purpose='external_contact',onState,clock=Date.now,maxCapabilityMs=60000}={}){
 if(!methods(authenticator,['assertCurrent'])||
  !methods(authority,['snapshot','issue','perform','revoke'])||
  !methods(operationAuthority,['reserve','begin','unknown','cancel','settle','status'])||
  resourceGovernance!==undefined&&!methods(resourceGovernance,['reserve','settle','markUnknown','releaseBeforeEffect','snapshot'])||
  typeof operationAuthority.principalPin!=='string'||!PIN.test(operationAuthority.principalPin)||
  typeof purpose!=='string'||!purpose.length||purpose.length>64||
  onState!==undefined&&typeof onState!=='function'||typeof clock!=='function'||
  !Number.isSafeInteger(maxCapabilityMs)||maxCapabilityMs<1||maxCapabilityMs>300000)fail('CONFIG');
 const emit=(state,detail)=>{try{onState?.(Object.freeze({state,outcomeState:canonical(state),...detail}));}catch{/* telemetry has no authority */}};
 async function current(){
  const c=await authenticator.assertCurrent(session),a=authority.snapshot();
  if(a.mode!=='ready'||a.principalPin!==c.principalPin||a.generation!==c.generation||operationAuthority.principalPin!==c.principalPin)fail('AUTHORITY');
  return c;
 }
 return Object.freeze({
  async perform({investigationId,operationId,adapterId,intent,intentKind='contact',inspector,signal,resourcePlan,dispatchMode='automatic'}={},effect){
   if(typeof effect!=='function'||!['contact','disclosure'].includes(intentKind)||!['automatic','explicit'].includes(dispatchMode))fail('EFFECT');
   const id=identity({investigationId,operationId,adapterId}),c=await current(),binding=witnessedIntentPin(intent,intentKind);
   const now=clock();if(!Number.isSafeInteger(now)||now<0||c.expiresAt<=now)fail('SESSION_EXPIRED');
   let authorityCapability,operationCapability,resourceTicket,contacted=false,completed=false;
   try{authorityCapability=await authority.issue({purpose,binding,expiresAt:Math.min(c.expiresAt,now+maxCapabilityMs)});}
   catch{fail('AUTHORITY');}
   try{
    operationCapability=await operationAuthority.reserve({
     operationId:id.operationId,investigationPin:id.investigationId,
     provider:id.adapterId,kind:id.adapterId,requestPin:binding,units:1
    });
    if(!operationCapability)fail('DUPLICATE_OPERATION');
    emit('reserved',id);
    const guarded=bindWitnessedConsent({authority,capability:authorityCapability,inspector,purpose,binding,intentKind});
    return await guarded.perform(intent,async(approvedIntent,activeSignal)=>{
     const again=await current();if(!same(c,again))fail('SESSION_CHANGED');
     if(resourcePlan!==undefined){if(!resourceGovernance)fail('RESOURCE_GOVERNANCE');resourceTicket=resourceGovernance.reserve(resourcePlan);}
     let dispatchStarted=false;
     const markDispatch=async()=>{
      if(dispatchStarted)fail('DISPATCH_ALREADY_STARTED');
      const latest=await current();if(!same(c,latest))fail('SESSION_CHANGED');
      await operationAuthority.begin(operationCapability);dispatchStarted=true;contacted=true;emit('dispatching',id);
     };
     if(dispatchMode==='automatic')await markDispatch();
     let value;
     try{value=await effect(approvedIntent,activeSignal,markDispatch);}
     catch(error){if(contacted){try{await operationAuthority.unknown(operationCapability);emit('unknown',id);}catch{}try{if(resourceTicket)resourceGovernance.markUnknown(resourceTicket);}catch{}}throw error;}
     if(!contacted)fail('DISPATCH_NOT_STARTED');
     const completionPin=pin(JSON.stringify(['sutra-observed-operation-completion/v1',id.operationId,binding,id.adapterId]));
     await operationAuthority.settle(operationCapability,completionPin);
     if(resourceTicket)resourceGovernance.settle(resourceTicket);
     completed=true;emit('settled',id);return value;
    },{signal});
   }catch(error){
    if(operationCapability&&!contacted){
     try{await operationAuthority.cancel(operationCapability);emit('not_contacted',id);}catch{/* unresolved reservation remains conservative */}
     try{if(resourceTicket)resourceGovernance.releaseBeforeEffect(resourceTicket);}catch{/* cumulative reservations remain conservative */}
    }else if(operationCapability&&contacted&&!completed){
     try{await operationAuthority.unknown(operationCapability);emit('unknown',id);}catch{/* durable dispatch/expiry remains conservative */}
     try{if(resourceTicket)resourceGovernance.markUnknown(resourceTicket);}catch{/* accounting remains conservatively unresolved */}
    }
    throw error;
   }finally{try{authority.revoke(authorityCapability);}catch{}}
  },
  async inspect({investigationId,operationId,adapterId}={}){
   const id=identity({investigationId,operationId,adapterId});await current();
   const row=await operationAuthority.status(id.operationId);
   return Object.freeze({...row,adapterId:id.adapterId,outcomeState:canonical(row.state)});
  }
 });
}
