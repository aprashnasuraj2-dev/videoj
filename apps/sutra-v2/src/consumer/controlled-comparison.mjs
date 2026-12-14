import {loadLocalNetwork} from '../../../../packages/sutra-runtime/index.js';
import {createComparisonRecord,sealFixturePack} from '../../../../packages/sutra-workspace/comparison-record.mjs';
import {executeSession,executeDirectResponse} from './session.mjs';
import {readPublicStatus,admitPublicStatus} from './public-status.mjs';
import {createRunPlan,createComparisonCoordinator} from './run-coordinator.mjs';
import {createDeadlinePreset,translationPreset} from './task-presets.mjs';
import {deadlineDeskReferenceFromRead,compareAnswerTextToReference,evaluateDeadlineRecords,checkRequiredDate} from './task-checks.mjs';

const fail=code=>{const e=Error(code);e.code=code;throw e;};
const exactDigest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const exactRevision=v=>typeof v==='string'&&/^[a-f0-9]{7,64}$/.test(v);
const routeFromStatus=(r,now=Date.now())=>{
 if(r.provider!=='publisher_pool')return Object.freeze({routeRef:'public:'+r.inferenceContractId,provider:r.provider,model:r.model,publicRoutePin:null});
 const c=r.publicIntegrated?.comparisonRoute;
 if(!c||c.fallback!==false||c.requestHeader!=='X-Sutra-Publisher-Route'||c.requestValue!==c.provider||c.provider!=='nvidia'||typeof c.model!=='string')fail('COMPARISON_ROUTE_NOT_FIXED');
 const health=r.publicIntegrated?.operationalHealth?.find?.(x=>x?.provider===c.provider);if(health?.circuit==='open'&&Number.isSafeInteger(health.cooldownUntil)&&health.cooldownUntil>now)fail('COMPARISON_ROUTE_COOLDOWN');
 return Object.freeze({routeRef:'public:'+r.inferenceContractId+':'+c.provider+':'+c.model,provider:c.provider,model:c.model,publicRoutePin:Object.freeze({provider:c.provider,model:c.model,header:c.requestHeader,value:c.requestValue})});
};

export async function resolveComparisonRoute({origin,mode,connections,signal,readStatus=readPublicStatus,now=Date.now}={}){
 if(mode==='public'){
  const r=await readStatus({origin,signal});
  const observed=now();if(!admitPublicStatus(r,observed))fail('PUBLIC_ROUTE_UNAVAILABLE');
  return routeFromStatus(r,observed);
 }
 if(mode==='byok'){
  if(!connections||typeof connections.comparisonRoute!=='function')fail('COMPARISON_ROUTE_NOT_FIXED');
  return connections.comparisonRoute();
 }
 fail('COMPARISON_MODE');
}
async function readAppRevision(origin,signal,fetchImpl=fetch){
 const r=await fetchImpl(origin+'/build-info.json',{method:'GET',headers:{Accept:'application/json'},cache:'no-store',signal});
 if(!r.ok||String(r.headers.get('content-type')??'').split(';',1)[0].trim().toLowerCase()!=='application/json')fail('BUILD_ID_UNAVAILABLE');
 const data=await r.json();if(!exactRevision(data?.sourceCommit))fail('BUILD_ID_UNAVAILABLE');return data.sourceCommit;
}
const selectedPeer=peer=>{
 const rows=peer?.selection;
 if(!Array.isArray(rows)||rows.length!==1)fail('PEER_REQUIRED');
 const p=rows[0];
 if(typeof p.peerUrl!=='string'||typeof p.name!=='string'||!p.digests||!exactDigest(p.digests.manifest)||!exactDigest(p.digests.definition))fail('PEER_REQUIRED');
 return p;
};
const usage=row=>Math.max(0,(Number.isSafeInteger(row?.modelCalls)?row.modelCalls:0)+(Number.isSafeInteger(row?.toolCalls)?row.toolCalls:0));
const armCheck=evaluation=>evaluation?.state!=='known'?Object.freeze([{id:'record-match',state:'unknown'}]):evaluation.matched.length?Object.freeze([{id:'record-match',state:'pass',count:evaluation.matched.length}]):evaluation.partial.length?Object.freeze([{id:'record-match',state:'fail',count:0}]):Object.freeze([{id:'record-match',state:'unknown',count:0}]);

async function runThreeArmComparison({origin,mode,question,connections,peer,appRevision=null,signal,onArmReady,onEvent,dependencies={},preset}={}){
 if(typeof origin!=='string'||!/^https?:\/\//.test(origin)||typeof question!=='string'||!question.trim()||question.length>1000)fail('COMPARISON_INPUT');
 const load=dependencies.loadLocalNetwork??loadLocalNetwork,execute=dependencies.executeSession??executeSession,directExecute=dependencies.executeDirectResponse??executeDirectResponse,readStatus=dependencies.readPublicStatus??readPublicStatus;
 if(!preset||typeof preset.id!=='string'||typeof preset.rubricVersion!=='string')fail('COMPARISON_INPUT');const chosen=selectedPeer(peer);
 const [root,route,revision]=await Promise.all([
  load({baseUrl:origin+'/agents/',networkName:'consumer',expectedOrigin:origin,signal}),
  resolveComparisonRoute({origin,mode,connections,signal,readStatus}),
  appRevision?Promise.resolve(appRevision):readAppRevision(origin,signal,dependencies.fetchImpl??fetch)
 ]);
 if(root.name!=='consumer'||!exactDigest(root.artifactDigests?.definition)||!exactRevision(revision))fail('COMPARISON_BASELINE');
 const plan=createRunPlan({taskId:preset.id,rubricVersion:preset.rubricVersion,mode,routeRef:route.routeRef,provider:route.provider,model:route.model,rootNetwork:{name:root.name,definitionDigest:root.artifactDigests.definition},limits:{maxModelCalls:8,maxToolCalls:6,maxTotalCalls:12},peerPin:{url:chosen.peerUrl,manifestDigest:chosen.digests.manifest,definitionDigest:chosen.digests.definition}});
 const byok=mode==='byok'?{createAdapter:args=>connections.adapterForRun(args)}:undefined;
 const coordinator=createComparisonCoordinator({executeArm:async({name,peerPin,signal:armSignal,budget})=>{
  if(signal?.aborted)fail('CANCELLED');if(!Number.isSafeInteger(budget.remaining)||budget.remaining<1)fail('ARM_CALL_LIMIT');
  const total=Math.min(plan.limits.maxTotalCalls,budget.remaining),limits={maxModelCalls:Math.min(plan.limits.maxModelCalls,total),maxToolCalls:Math.min(plan.limits.maxToolCalls,total),maxTotalCalls:total};
  let ready=null;
  try{
   const common={origin,mode,question,byok,publicRoutePin:mode==='public'?route.publicRoutePin:null,signal:armSignal,onReady:r=>{ready=r;onArmReady?.(name,r);}};
   const result=name==='direct'?await directExecute(common):await execute({...common,peer:peerPin?peer:null,includePeerContributions:!!peerPin,includePeerReadEvaluation:!!peerPin,limits,onEvent:e=>onEvent?.(name,e)});
   const used=usage(result);budget.remaining=Math.max(0,budget.remaining-used);
   if(!ready||ready.routeRef!==plan.routeRef||ready.model!==plan.model)fail('ROUTE_CHANGED');
   const completedPeer=result.completedPeerInvocations?.[0]??null;
   return Object.freeze({routeRef:ready.routeRef,provider:ready.provider??route.provider,model:ready.model,answer:result.text,events:result.events??[],counts:Object.freeze({logicalModelCalls:result.modelCalls??0,observedToolCalls:result.toolCalls??0,reportedTokens:Number.isSafeInteger(result.reportedTokens)?result.reportedTokens:null}),publication:result.publication?Object.freeze({network:result.publication.name,digests:result.publication.digests}):null,...(completedPeer?{peer:Object.freeze({network:completedPeer.name,origin:completedPeer.origin,digests:completedPeer.digests})}:{}),peerReadReceipts:result.peerReadReceipts??[],peerReadEvaluation:result.peerReadEvaluation??[]});
  }catch(error){const used=Number.isSafeInteger(error?.diagnostics?.totalCalls)?error.diagnostics.totalCalls:0;budget.remaining=Math.max(0,budget.remaining-used);throw error;}
 }});
 const abort=()=>coordinator.stop();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 let comparison;try{comparison=await coordinator.run({plan,task:question,rubric:{id:preset.rubricVersion,window:preset.window,requiredFields:preset.requiredFields}});}finally{signal?.removeEventListener('abort',abort);}
 return Object.freeze({comparison,route,revision,chosen});
}

export async function runDeadlineComparison({origin,mode,question,connections,peer,appRevision=null,signal,onArmReady,onEvent,dependencies={}}={}){
 const preset=createDeadlinePreset({startIso:dependencies.nowIso?.()??new Date().toISOString()}),{comparison,route,revision,chosen}=await runThreeArmComparison({origin,mode,question,connections,peer,appRevision,signal,onArmReady,onEvent,dependencies,preset});
 const read=comparison.arms.b?.result?.peerReadEvaluation?.find(row=>row.tool==='find_open_calls');
 const reference=read?deadlineDeskReferenceFromRead(read.projected):Object.freeze({state:'unknown',records:[]});
 const unknown=()=>Object.freeze({state:'unknown',matched:[],partial:[],referenceCount:0});
 const evaluations=reference.state==='known'?Object.freeze({direct:compareAnswerTextToReference(comparison.arms.direct?.result?.answer??'',reference.records,preset.window),a:compareAnswerTextToReference(comparison.arms.a?.result?.answer??'',reference.records,preset.window),b:compareAnswerTextToReference(comparison.arms.b?.result?.answer??'',reference.records,preset.window)}):Object.freeze({direct:unknown(),a:unknown(),b:unknown()});
 const record=createComparisonRecord({appRevision:revision,taskId:preset.id,rubricVersion:preset.rubricVersion,comparison,checksByArm:{direct:armCheck(evaluations.direct),a:armCheck(evaluations.a),b:armCheck(evaluations.b)}});
 let fixturePack=null;
 if(reference.state==='known'){
  const normalized=evaluateDeadlineRecords(reference.records,preset.window).matched.map(row=>({id:row.id,deadline:row.deadline,url:row.url}));
  fixturePack=await sealFixturePack({taskId:preset.id,rubricVersion:preset.rubricVersion,startIso:preset.window.startIso,endExclusiveIso:preset.window.endExclusiveIso,referenceRecords:normalized,sourceLabel:'Deadline Desk browser-observed public read'});
 }
 return Object.freeze({preset,route,comparison,evaluations,record,fixturePack,referenceState:reference.state,peerLabel:chosen.name});
}


const dateCheck=e=>Object.freeze([{id:'required-date',state:['pass','conflict','omitted'].includes(e?.state)?e.state:'unknown'}]);
const dateEvaluation=(arm,required)=>{const e=checkRequiredDate(arm?.status==='completed'?arm.result?.answer:'',required);return Object.freeze({...e,dateState:e.state});};

export async function runTranslationComparison({origin,mode,question=translationPreset.task,connections,peer,appRevision=null,signal,onArmReady,onEvent,dependencies={}}={}){
 const preset=translationPreset,{comparison,route,revision,chosen}=await runThreeArmComparison({origin,mode,question,connections,peer,appRevision,signal,onArmReady,onEvent,dependencies,preset});
 const evaluations=Object.freeze({direct:dateEvaluation(comparison.arms.direct,preset.requiredDate),a:dateEvaluation(comparison.arms.a,preset.requiredDate),b:dateEvaluation(comparison.arms.b,preset.requiredDate)});
 const record=createComparisonRecord({appRevision:revision,taskId:preset.id,rubricVersion:preset.rubricVersion,comparison,checksByArm:{direct:dateCheck(evaluations.direct),a:dateCheck(evaluations.a),b:dateCheck(evaluations.b)}});
 const startIso=preset.requiredDateIso+'T00:00:00.000Z',endExclusiveIso=new Date(Date.parse(startIso)+86400000).toISOString();
 const fixturePack=await sealFixturePack({taskId:preset.id,rubricVersion:preset.rubricVersion,startIso,endExclusiveIso,referenceRecords:[],translationRequiredDate:preset.requiredDate,sourceLabel:'SUTRA deterministic translation-date reference'});
 return Object.freeze({preset,route,comparison,evaluations,record,fixturePack,referenceState:'deterministic-required-date',peerLabel:chosen.name});
}
