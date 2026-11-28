// Trusted Node host only. One explicitly approved attempt at a time; no
// automatic dispatch, retry, source mutation or browser authority transfer.
import {casePin} from './pinned-investigation.js';
import {parseUniqueJson} from '../sutra-consent/strict-json.js';
import {createAuthenticatedObservationClient,observationAncestry} from './authenticated-acquisition.js';
import {replanJointAcquisition} from './joint-acquisition.js';
const fail=c=>{const e=Error('Joint acquisition host refused ('+c+').');e.code=c;throw e;};
const id=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(x);
const fields=(x,k)=>x!==null&&typeof x==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(x))&&Reflect.ownKeys(x).length===k.length&&k.every(y=>{const d=Object.getOwnPropertyDescriptor(x,y);return d?.enumerable&&Object.hasOwn(d,'value');});
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const parse=s=>parseUniqueJson(s,{maxChars:262144,maxDepth:12});
const INPUT=['versionText','versionPin','gridText','gridPin','policyText','policyPin','jointText','jointPin'];
function endpoint(value,explicitTransport){
 if(typeof value!=='string'||value.length>1024)fail('ENDPOINT');
 let u;try{u=new URL(value);}catch{fail('ENDPOINT');}
 const loopback=['127.0.0.1','[::1]','localhost'].includes(u.hostname);
 if(u.href!==value||u.username||u.password||u.search||u.hash||(!loopback&&!explicitTransport)||u.protocol!=='https:'&&!(loopback&&u.protocol==='http:'))fail('ENDPOINT');
 return u.href;
}
export async function createJointAcquisitionHost({input,routes,trustedKeys,consentInspector,fetchImpl,randomBytes,timeoutMs,criterion='minimax',assertCurrent=()=>{}}={}){
 if(!fields(input,INPUT)||!INPUT.every(k=>typeof input[k]==='string')||!Array.isArray(routes)||routes.length>6||!['minimax','regret','expected'].includes(criterion)||typeof assertCurrent!=='function'||fetchImpl!==undefined&&typeof fetchImpl!=='function')fail('CONFIG');
 const captured=Object.freeze({...input}),p=parse(captured.policyText),configured=new Map();
 if(!Array.isArray(p.actions)||routes.length!==p.actions.length)fail('ROUTES');
 for(const route of routes){
  if(!fields(route,['actionId','endpoint'])||!id(route.actionId)||configured.has(route.actionId)||!p.actions.some(a=>a.id===route.actionId))fail('ROUTES');
  configured.set(route.actionId,endpoint(route.endpoint,fetchImpl!==undefined));
 }
 let active=null,busy=false,sequence=0,prepared=null,attempts=[],receipts=[],verifiedObservations=[],state;
 const check=()=>{assertCurrent();};
 const replan=async rows=>{
  const attemptText=JSON.stringify({version:1,jointPin:captured.jointPin,attempts:rows}),attemptPin=await casePin(attemptText);
  const result=await replanJointAcquisition({...captured,attemptText,attemptPin});
  return freeze({attemptText,attemptPin,result});
 };
 check();state=await replan(attempts);check();
 const selected=()=>state.result.strategies.find(s=>s.criterion===criterion&&s.costBound==='upper')?.plan;
 if(!selected())fail('CRITERION');
 const client=createAuthenticatedObservationClient({trustedKeys,consentInspector,randomBytes,timeoutMs,fetchImpl:(url,init)=>{
  // This is the last local authority fence, after one-time consent and
  // immediately before entering the trusted transport.
  if(!active||active.endpoint!==url||init.signal?.aborted||active.signal?.aborted)fail('CONTACT_FENCE');
  check();active.entered=true;return (fetchImpl??globalThis.fetch)(url,init);
 }});
 const snapshot=()=>freeze({schema:'sutra-joint-host-snapshot/v1',versionPin:captured.versionPin,jointPin:captured.jointPin,...state,receipts:receipts.map(x=>({...x})),ancestry:observationAncestry(verifiedObservations),decisionAuthority:'NONE',qualification:'Local ephemeral host session; receipt identity is not calibration or truth. No restart, cross-process, billing or action authority guarantee.'});
 return Object.freeze({snapshot,
  async prepareNext(){
   if(busy)fail('BUSY');busy=true;prepared=null;
   try{
    check();const node=selected();if(!node||node.kind!=='observe')return null;
    const action=p.actions.find(a=>a.id===node.actionId),target=configured.get(action.id);
    const plan=freeze({schema:'sutra-joint-host-attempt/v1',sequence:++sequence,versionPin:captured.versionPin,jointPin:captured.jointPin,attemptPin:state.attemptPin,criterion,actionId:action.id,sourceId:action.sourceId,endpoint:target,decisionAuthority:'NONE'});
    const planPin=await casePin(JSON.stringify(plan));check();prepared={plan,planPin};return freeze({plan,planPin});
   }finally{busy=false;}
  },
  async executeNext({approvedPlanPin,signal}={}){
   if(busy)fail('BUSY');
   if(!prepared||approvedPlanPin!==prepared.planPin||prepared.plan.attemptPin!==state.attemptPin)fail('PLAN_PIN');
   const {plan}=prepared;prepared=null;busy=true;
   try{
    check();if(signal?.aborted)fail('CANCELLED');
    const failed={actionId:plan.actionId,status:'FAILED_UNKNOWN',outcome:null};
    // Compute the safe failure state before allowing contact. A local denial
    // before transport does not consume the modeled action. After entering the
    // transport, uncertainty consumes it even if the request never arrived.
    const pessimistic=await replan([...attempts,failed]);check();if(signal?.aborted)fail('CANCELLED');
    active={endpoint:plan.endpoint,entered:false,signal};
    let receipt,observed;
    try{
     receipt=await client.collect({endpointUrl:plan.endpoint,actionId:plan.actionId,sourceId:plan.sourceId,signal});
     check();if(signal?.aborted)fail('CANCELLED');
     const row={actionId:plan.actionId,status:'OBSERVED',outcome:receipt.body.outcome};
     observed=await replan([...attempts,row]);check();if(signal?.aborted)fail('CANCELLED');
     attempts=[...attempts,row];state=observed;receipts=[...receipts,{actionId:plan.actionId,receiptPin:receipt.receiptPin,receiptText:receipt.receiptText,keyId:receipt.keyId}];verifiedObservations=[...verifiedObservations,receipt];
     return freeze({status:'OBSERVED',snapshot:snapshot(),decisionAuthority:'NONE'});
    }catch(error){
     if(active.entered){attempts=[...attempts,failed];state=pessimistic;return freeze({status:'FAILED_UNKNOWN',snapshot:snapshot(),decisionAuthority:'NONE'});}
     return freeze({status:error?.code==='CONSENT_DENIED'?'REFUSED_BEFORE_CONTACT':'STOPPED_BEFORE_CONTACT',snapshot:snapshot(),decisionAuthority:'NONE'});
    }finally{active=null;}
   }finally{busy=false;}
  }
 });
}
