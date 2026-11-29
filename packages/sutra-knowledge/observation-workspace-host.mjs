// Explicitly injected trusted local-host capability. No HTTP listener, public
// relay, browser-selected endpoint, credential, automatic retry or source write.
import {createAuthenticatedObservationClient} from './authenticated-acquisition.js';
import {createDisclosureConsentInspector} from '../sutra-consent/index.js';
import {replaySourceBoundAcquisitionPath} from './acquisition-path.js';
import {casePin} from './pinned-investigation.js';
import {parseUniqueJson} from '../sutra-consent/strict-json.js';
import {pinnedPublicHttp} from '../sutra-research/pinned-public-http.js';
const fail=code=>{throw Object.assign(Error('Observation workspace refused ('+code+').'),{code});};
const closed=(x,k)=>x&&typeof x==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(x))&&Reflect.ownKeys(x).length===k.length&&k.every(n=>{const d=Object.getOwnPropertyDescriptor(x,n);return d?.enumerable&&Object.hasOwn(d,'value');});
const ID=/^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
const copy=x=>JSON.parse(JSON.stringify(x));
const CONTEXT=['versionText','versionPin','gridText','gridPin','policyText','policyPin','traceText','tracePin','receiptsText','receiptsPin'];
export function createObservationWorkspaceHost({routes,trustedKeys,assertCurrent,clock=Date.now,ttlMs=120000,publicTransport=pinnedPublicHttp,localTransport=globalThis.fetch}={}){
 if(!Array.isArray(routes)||!routes.length||routes.length>6||typeof assertCurrent!=='function'||typeof clock!=='function'||!Number.isSafeInteger(ttlMs)||ttlMs<1||ttlMs>120000||typeof publicTransport!=='function'||typeof localTransport!=='function')fail('CONFIG');
 const configured=new Map();
 for(const r of routes){
  if(!closed(r,['actionId','sourceId','endpoint'])||!ID.test(r.actionId)||!ID.test(r.sourceId)||configured.has(r.actionId))fail('ROUTES');
  const u=new URL(r.endpoint),local=['127.0.0.1','[::1]'].includes(u.hostname);
  if(u.href!==r.endpoint||u.username||u.password||u.search||u.hash||u.protocol!=='https:'&&!(local&&u.protocol==='http:')||!local&&u.port)fail('ENDPOINT');
  configured.set(r.actionId,Object.freeze({...r,local}));
 }
 let pending=null,sequence=0,busy=false,generation=0;const attempted=new Map();
 const keys=copy(trustedKeys);
 const check=p=>{assertCurrent(p.context.versionPin);if(clock()>=p.expiresAt)fail('EXPIRED');};
 const cancel=()=>{generation++;const p=pending;pending=null;if(p){clearTimeout(p.timer);p.controller.abort();p.inspector.clearSession();}return {status:p?.entered?'OUTCOME_UNKNOWN':'STOPPED_BEFORE_CONTACT'};};
 async function prepare(payload){
  if(busy)fail('BUSY');cancel();busy=true;const ticket=generation;
  try{
   if(!closed(payload,['contextText','contextPin'])||typeof payload.contextText!=='string'||Buffer.byteLength(payload.contextText)>262144||await casePin(payload.contextText)!==payload.contextPin)fail('CONTEXT');
   const context=parseUniqueJson(payload.contextText,{maxChars:262144,maxDepth:4});
   if(!closed(context,CONTEXT)||!CONTEXT.every(k=>typeof context[k]==='string'))fail('CONTEXT');
   assertCurrent(context.versionPin);const path=await replaySourceBoundAcquisitionPath(context);assertCurrent(context.versionPin);
   const actionId=path.path.nextAction,route=configured.get(actionId),policy=parseUniqueJson(context.policyText,{maxChars:262144,maxDepth:12}),action=policy.actions.find(a=>a.id===actionId);
   if(!route||route.sourceId!==action?.sourceId)fail('ROUTE');
   if(attempted.has(context.versionPin+'\0'+actionId))fail('ALREADY_ATTEMPTED');
   if(sequence>=256)fail('SESSION_LIMIT');
   const p={context,contextPin:payload.contextPin,sequence:++sequence,controller:new AbortController(),entered:false,approved:false,expiresAt:clock()+ttlMs};
   let ready,rejectReady;const prepared=new Promise((resolve,reject)=>{ready=resolve;rejectReady=reject;});
   const inspector=createDisclosureConsentInspector({decide:intent=>new Promise(resolve=>{p.intent=copy(intent);p.decide=resolve;ready();})});p.inspector=inspector;
   const client=createAuthenticatedObservationClient({trustedKeys:keys,consentInspector:inspector,fetchImpl:async(url,init)=>{
    check(p);if(p!==pending||!p.approved||url!==route.endpoint||init.signal.aborted)fail('FENCE');p.entered=true;attempted.set(context.versionPin+'\0'+actionId,{versionPin:context.versionPin,actionId,sequence:p.sequence,status:'OUTCOME_UNKNOWN'});
    if(route.local)return localTransport(url,init);
    // Public requests always use DNS screening, pinned TLS identity, bounded
    // bytes and no redirects. An HTTPS label is never an egress guarantee.
    const r=await publicTransport({url:new URL(url),method:'POST',headers:{'content-type':'application/json','accept':'application/json'},body:init.body,maxBytes:131072,signal:init.signal,acceptedTypes:['application/json']});
    return new Response(r.body,{status:r.status,headers:{'content-type':r.mediaType}});
   }});
   if(ticket!==generation)fail('STALE');pending=p;
   p.timer=setTimeout(()=>{if(p===pending)cancel();},ttlMs);p.timer.unref?.();
   p.result=client.collect({endpointUrl:route.endpoint,actionId,sourceId:route.sourceId,signal:p.controller.signal}).then(value=>({value}),error=>{rejectReady(error);return {error};});
   await prepared;check(p);if(p!==pending)fail('STALE');
   p.plan={schema:'sutra-workspace-observation/v1',sequence:p.sequence,contextPin:p.contextPin,versionPin:context.versionPin,policyPin:context.policyPin,tracePin:context.tracePin,expiresAt:p.expiresAt,intent:p.intent,trustedKeys:keys,authority:'NONE'};
   p.planPin=await casePin(JSON.stringify(p.plan));check(p);if(p!==pending)fail('STALE');return {plan:copy(p.plan),planPin:p.planPin};
  }catch(e){cancel();throw e;}finally{busy=false;}
 }
 return Object.freeze({version:1,trustedKeys:Object.freeze(keys.map(Object.freeze)),async call(operation,payload){
  if(operation==='status'){if(!closed(payload,[]))fail('PAYLOAD');return {attempts:[...attempted.values()].map(copy),authority:'NONE'};}
  if(operation==='cancel'){if(!closed(payload,[]))fail('PAYLOAD');return cancel();}
  if(operation==='prepare')return prepare(payload);
  if(operation!=='execute'||!closed(payload,['planPin','contextPin']))fail('OPERATION');
  const p=pending;if(busy||!p||payload.planPin!==p.planPin||payload.contextPin!==p.contextPin||p.approved)fail('PLAN');
  check(p);p.approved=true;busy=true;p.decide('allow');
  try{
   const result=await p.result;
   if(result.error||p!==pending||p.controller.signal.aborted)return {status:p.entered?'OUTCOME_UNKNOWN':'STOPPED_BEFORE_CONTACT',authority:'NONE'};
   check(p);attempted.get(p.context.versionPin+'\0'+p.intent.preview.actionId).status='SIGNED_RESPONSE';
   return {status:'OBSERVED',plan:copy(p.plan),planPin:p.planPin,receiptText:result.value.receiptText,receiptPin:result.value.receiptPin,authority:'NONE'};
  }finally{if(p===pending)pending=null;clearTimeout(p.timer);p.inspector.clearSession();busy=false;}
 }});
}
