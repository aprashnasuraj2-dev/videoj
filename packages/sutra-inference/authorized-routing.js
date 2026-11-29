/* Capability-declared, exact-plan, consent-per-recipient routing; no transport or credential authority. */
import {pinConsentInspector} from '../sutra-consent/index.js';
import {runTaskGraph,compileTaskGraph} from '../sutra-runtime/investigation-tasks.js';
const preparedPlans=new WeakMap();
const invocationPattern=/^call_[a-f0-9]{32}$/;
function routeFail(code){const e=new Error('Provider route orchestration refused ('+code+').');e.code=code;throw e;}

function routeClosed(x,keys){return x!==null&&typeof x==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(x))&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value');});}

function routeDense(x,max){return Array.isArray(x)&&Object.getPrototypeOf(x)===Array.prototype&&x.length<=max&&Reflect.ownKeys(x).length===x.length+1&&Array.from({length:x.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(x,String(i));return d?.enumerable&&Object.hasOwn(d,'value');}).every(Boolean);}

export function capacitySlots(bucket,tokens,inputBytes=1){
 if(!bucket?.limits||!bucket?.used||!Number.isSafeInteger(tokens)||tokens<1||!Number.isSafeInteger(inputBytes)||inputBytes<1)return 0;
 const {limits,used}=bucket;
 return Math.max(0,Math.min(limits.maxConcurrent-used.active,limits.maxCalls-used.calls,Math.floor((limits.maxOutputTokens-used.outputTokens)/tokens),Math.floor((limits.maxInputBytes-used.inputBytes)/inputBytes)));
}

export function rankProviderRoutes(routes,capability,localFirst=false){
 return routes.filter(r=>r.capabilities.includes(capability)).slice().sort((a,b)=>(localFirst?Number(a.transportClass!=='local')-Number(b.transportClass!=='local'):0)||a.priority-b.priority||(a.id<b.id?-1:a.id>b.id?1:0));
}

export async function prepareAuthorizedProviderTask({workspace,routes,capability,operation,disclosure,version,investigationLimits,invocationId,localFirst=false,maxOutputTokens=256,timeoutMs=15000,assertCurrent=()=>{}}={}){
 const label=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(x);
 const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
 if(workspace?.transportMode!=='injected-protocol-laboratory'||!['describeRoute','capturePublicationFence','admitOperation','dispatchCapacity','prepareRequest','ensureInvestigation','hasDispatched'].every(k=>typeof workspace[k]==='function')||!routeDense(routes,8)||!routes.length||!label(capability)||typeof version!=='string'||!/^sha256:[a-f0-9]{64}$/.test(version)||!routeDense(disclosure,12)||!disclosure.length||!disclosure.every(label)||new Set(disclosure).size!==disclosure.length||typeof localFirst!=='boolean'||!int(maxOutputTokens,1,8192)||!int(timeoutMs,1,30000)||typeof assertCurrent!=='function')routeFail('CONFIG');
 const fence=workspace.capturePublicationFence(),check=()=>{fence();assertCurrent();};
 check();const ids=new Set(),identities=new Set(),captured=[];
 for(const route of routes){
  if(!routeClosed(route,['id','handle','model','capabilities','priority'])||!label(route.id)||ids.has(route.id)||!routeDense(route.capabilities,16)||!route.capabilities.length||!route.capabilities.every(label)||new Set(route.capabilities).size!==route.capabilities.length||!int(route.priority,0,1000))routeFail('ROUTE');
  const profile=workspace.describeRoute(route.handle),conn=workspace.connections.find(c=>c.id===profile.providerId);
  if(!conn||!profile.models.includes(route.model)||!conn.models.includes(route.model)||identities.has(profile.profileId+'/'+route.model))routeFail('ROUTE');
  ids.add(route.id);identities.add(profile.profileId+'/'+route.model);
  captured.push(Object.freeze({id:route.id,handle:route.handle,profileId:profile.profileId,providerId:profile.providerId,model:route.model,protocol:conn.protocol,transportClass:conn.transportClass,capabilities:Object.freeze([...route.capabilities]),priority:route.priority}));
 }
 const eligible=rankProviderRoutes(captured,capability,localFirst);
 if(!eligible.length)routeFail('CAPABILITY');
 const payload=workspace.admitOperation(operation);
 const disclosurePreview=disclosure.every(k=>Object.hasOwn(payload,k)&&typeof payload[k]==='string'&&payload[k].trim()&&payload[k].length<=240&&!/[\u0000-\u001f\u007f]/.test(payload[k]))?Object.freeze(Object.fromEntries(disclosure.map(k=>[k,payload[k]]))):undefined;
 const investigationBudget=workspace.ensureInvestigation(version,investigationLimits).limits;
 const invocation=invocationId===undefined?'call_'+crypto.randomUUID().replaceAll('-',''):invocationId;
 if(typeof invocation!=='string'||!invocationPattern.test(invocation))routeFail('INVOCATION');
 workspace.admitOperation(invocation);
 const estimate=Math.max(1,new TextEncoder().encode(JSON.stringify(payload)).length),prepared=new Map(),wires=new Map();
 for(const route of eligible){
  const request=workspace.prepareRequest({handle:route.handle,model:route.model,inputBytes:estimate,maxOutputTokens,operation:payload},{investigationVersion:version,invocationId:invocation});
  const wire=await request.describeWire();
  check();
  if(wire.protocol!==route.protocol||wire.model!==route.model||wire.inputBytes!==request.inputBytes)routeFail('WIRE');
  const destination=route.providerId+'/'+route.profileId+'/'+route.model+' @ '+wire.endpoint;
  if(destination.length>1024)routeFail('DESTINATION');
  prepared.set(route.id,request);wires.set(route.id,Object.freeze({...wire,destination}));
 }
 const plan=workspace.admitOperation({schema:'sutra-provider-task/v1',version,investigationBudget,invocationId:invocation,dispatchPolicy:workspace.dispatchPolicy,capability,operation:payload,disclosure:[...disclosure],maxOutputTokens,timeoutMs,localFirst,routes:eligible.map(({handle,...meta})=>({...meta,...wires.get(meta.id)})),qualification:'Host-declared capability; capacity is a hint. Each selected exact destination and wire request needs separate consent. No retry after dispatch.'});
 const bytes=new TextEncoder().encode(JSON.stringify(plan)),digest=await crypto.subtle.digest('SHA-256',bytes);
 const planPin='sha256:'+Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
 check();let consumed=false;
 const availability=route=>{
  const inputBytes=prepared.get(route.id).inputBytes;
  const cap=workspace.dispatchCapacity(),profile=cap.profiles.find(p=>p.profileId===route.profileId);
  if(!profile?.enabled)return 'PROFILE_DISABLED';
  const provider=cap.providerGroups.find(p=>p.providerId===route.providerId),investigation=cap.investigations.find(p=>p.version===version);
  if([cap.global,profile,provider,investigation].some(bucket=>!capacitySlots(bucket,maxOutputTokens,inputBytes)))return 'BUDGET';
  return 'CAPACITY_HINT';
 };
 const preparedPlan=Object.freeze({plan,planPin,async execute({approvedPlanPin,consentInspector,signal,assertCurrent:executionFence=()=>{},onRouteEvent}={}){
  if(consumed)routeFail('CONSUMED');
  if(approvedPlanPin!==planPin)routeFail('PIN');
  const inspector=pinConsentInspector(consentInspector);
  if(typeof executionFence!=='function'||onRouteEvent!==undefined&&typeof onRouteEvent!=='function')routeFail('CONFIG');
  consumed=true;const deadline=AbortSignal.timeout(timeoutMs),active=signal?AbortSignal.any([signal,deadline]):deadline;
  const assertLive=()=>{if(active.aborted)routeFail('CANCELLED');check();executionFence();};
  const decisions=[];
  const note=(route,phase)=>{try{onRouteEvent?.(Object.freeze({routeId:route.id,planPin,phase}));}catch{/* observers have no transport authority */}};
  const skipped=(route,reason)=>{decisions.push(Object.freeze({routeId:route.id,decision:reason}));note(route,reason==='PROFILE_DISABLED'?'skip-profile':'skip-budget');};
  for(const route of eligible){
   assertLive();if(workspace.hasDispatched(version,invocation))routeFail('DUPLICATE_DISPATCH');const before=availability(route);if(before!=='CAPACITY_HINT'){skipped(route,before);continue;}
   const intent={operation:'model_inference',destination:wires.get(route.id).destination,purpose:'Execute the exact reviewed provider task for this selected recipient.',disclosure:[...plan.disclosure],planPin,...(disclosurePreview?{preview:disclosurePreview}:{})};
   // A denial, revoked grant, unknown provider outcome or dispatch failure is terminal.
   note(route,'consent-requested');let stage='consent';
   let outcome;
   try{
    assertLive();
    outcome=await inspector.perform(intent,async(_intent,grantSignal)=>{
     const dispatchSignal=grantSignal?AbortSignal.any([active,grantSignal]):active;
     if(dispatchSignal.aborted)routeFail('CANCELLED');assertLive();note(route,'consent-granted');stage='granted';
     if(dispatchSignal.aborted)routeFail('CANCELLED');assertLive();
     if(workspace.hasDispatched(version,invocation))routeFail('DUPLICATE_DISPATCH');
     const recheck=availability(route);
     if(recheck!=='CAPACITY_HINT')return {skipped:recheck};
     decisions.push(Object.freeze({routeId:route.id,decision:'DISPATCHED'}));note(route,'dispatch-attempt');stage='dispatch-attempt';
     if(dispatchSignal.aborted)routeFail('CANCELLED');assertLive();
     const result=await prepared.get(route.id).execute({signal:dispatchSignal,assertDispatchCurrent:assertLive});
     if(dispatchSignal.aborted)routeFail('CANCELLED');assertLive();
     const receipt=result.wireReceipt,wire=wires.get(route.id);
     if(result.profile?.profileId!==route.profileId||result.profile?.providerId!==route.providerId||result.model!==route.model||result.lease?.investigationVersion!==version||result.lease?.invocationId!==invocation||receipt?.requestDigest!==wire.requestDigest||receipt?.endpoint!==wire.endpoint||receipt?.protocol!==route.protocol)routeFail('RESULT');
     return {result};
    },{signal:active});
    assertLive();
   }catch(error){
    note(route,stage==='consent'&&error?.code==='CONSENT_DENIED'?'consent-denied':active.aborted||error?.code==='CANCELLED'?'cancelled':'refused');throw error;
   }
   if(outcome.skipped){skipped(route,outcome.skipped);continue;}
   note(route,'response');assertLive();
   return Object.freeze({status:'completed',routeId:route.id,planPin,result:outcome.result,decisions:Object.freeze(decisions),qualification:'Transport result only; not artifact admission or proof.'});
  }
  return Object.freeze({status:'unavailable',planPin,decisions:Object.freeze(decisions)});
 }});
 preparedPlans.set(preparedPlan,Object.freeze({workspace,invocation}));return preparedPlan;
}

// Explicit host adapter over the same typed DAG. Each task requires a separately
// prepared and approved exact operation; inputs are for local artifact admission
// only and are NEVER automatically appended to a model request.
export async function runAuthorizedProviderGraph({tasks,approvals,runId,version,concurrency=2,timeoutMs=30000,signal,onEvent,onExecutionEvent,assertCurrent=()=>{}}={}){
 if(!routeDense(approvals,64)||!approvals.length||typeof assertCurrent!=='function'||typeof version!=='string'||!/^sha256:[a-f0-9]{64}$/.test(version))routeFail('CONFIG');
 const byTask=new Map(),plans=new Set(),invocations=new Set();let sharedWorkspace;
 for(const entry of approvals){
  if(!routeClosed(entry,['taskId','prepared','approvedPlanPin','consentInspector','admit'])||typeof entry.taskId!=='string'||byTask.has(entry.taskId)||!preparedPlans.has(entry.prepared)||plans.has(entry.prepared)||entry.prepared.plan.version!==version||entry.approvedPlanPin!==entry.prepared.planPin||typeof entry.admit!=='function')routeFail('GRAPH_APPROVAL');
  const meta=preparedPlans.get(entry.prepared);
  if(sharedWorkspace!==undefined&&sharedWorkspace!==meta.workspace||invocations.has(meta.invocation))routeFail('GRAPH_APPROVAL');
  sharedWorkspace=meta.workspace;invocations.add(meta.invocation);
  const consentInspector=pinConsentInspector(entry.consentInspector);
  plans.add(entry.prepared);byTask.set(entry.taskId,Object.freeze({...entry,consentInspector}));
 }
 const handlers={provider_task:{
  async execute({task,signal:taskSignal,observeProvider}){
   const a=byTask.get(task.id),out=await a.prepared.execute({approvedPlanPin:a.approvedPlanPin,consentInspector:a.consentInspector,signal:taskSignal,assertCurrent,onRouteEvent:observeProvider});
   if(out.status!=='completed'||typeof out.result?.value?.text!=='string')routeFail('UNAVAILABLE');
   return Object.freeze({planPin:out.planPin,routeId:out.routeId,text:out.result.value.text,wireReceipt:out.result.wireReceipt,invocationId:out.result.lease.invocationId});
  },
  admit(value,context){
   // Local host admission can use predecessor artifacts; provider payload remains pinned.
   return byTask.get(context.task.id).admit(value,context);
  }
 }};
 const graph=compileTaskGraph(tasks,handlers);
 if(graph.order.length!==byTask.size||graph.order.some(t=>!byTask.has(t.id)))routeFail('GRAPH_APPROVAL');
 return runTaskGraph({tasks:graph.order,handlers,runId,version,concurrency,timeoutMs,signal,onEvent,onExecutionEvent,executionOrigin:'authorized-provider',assertCurrent});
}
