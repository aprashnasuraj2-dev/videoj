// Offline admission of synthetic browser qualification receipts. No provider or network access.
import {createHash} from 'node:crypto';
import {coreContract,executeCore} from '../../packages/sutra-knowledge/public-core.js';
const sha=t=>'sha256:'+createHash('sha256').update(t).digest('hex'),pin=/^sha256:[a-f0-9]{64}$/,model=/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/;
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const insist=(v,c)=>{if(!v)throw Error(c);},int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const usage=u=>u===null||exact(u,['promptTokens','completionTokens','totalTokens'])&&Object.values(u).every(v=>int(v,0,1000000))&&u.promptTokens+u.completionTokens===u.totalTokens;
const modelOrNull=m=>m===null||typeof m==='string'&&model.test(m);
const code=c=>typeof c==='string'&&/^[A-Z_]{1,80}$/.test(c);
export async function verifyQualificationReceipt(envelope){
 insist(exact(envelope,['payload','pin'])&&pin.test(envelope.pin),'PROBE_ENVELOPE');
 const p=envelope.payload;
 insist(exact(p,['schema','sourceRevision','runId','observedAt','kind','provider','approvedModel','endpointPin','transport','authMode','evidenceClass','result','authority'])&&p.schema==='sutra-provider-qualification-receipt/v1'&&/^[a-f0-9]{40}$/.test(p.sourceRevision)&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(p.runId)&&typeof p.observedAt==='string'&&Number.isFinite(Date.parse(p.observedAt))&&new Date(p.observedAt).toISOString()===p.observedAt&&['connection','tool'].includes(p.kind)&&/^[A-Za-z][A-Za-z0-9_.-]{0,39}$/.test(p.provider)&&model.test(p.approvedModel)&&pin.test(p.endpointPin)&&p.transport==='browser_direct_cors'&&['bearer','none'].includes(p.authMode)&&p.evidenceClass==='browser_observation_unattested'&&p.authority==='NONE','PROBE_METADATA');
 insist(JSON.stringify(p).length<=16384&&sha(JSON.stringify(p))===envelope.pin,'PROBE_PIN');
 const r=p.result;insist(r&&r.authority==='NONE'&&int(r.elapsedMs,0,180000),'PROBE_RESULT');
 let localReplay='NOT_APPLICABLE',responses=0,usageComplete=false,reportedModels=[];
 if(p.kind==='connection'){
  const ok=r.status==='response_received';insist(ok||r.status==='refused','PROBE_STATUS');
  insist(exact(r,['status','elapsedMs','attemptedCalls','requestedMaxOutputTokens','reportedModel','usage','authority',...(ok?[]:['code'])])&&int(r.attemptedCalls,ok?1:0,1)&&r.requestedMaxOutputTokens===32&&modelOrNull(r.reportedModel)&&usage(r.usage)&&(ok||code(r.code)&&r.reportedModel===null&&r.usage===null),'PROBE_CONNECTION');
  responses=ok?1:0;usageComplete=ok&&r.usage!==null;reportedModels=r.reportedModel?[r.reportedModel]:[];
 }else{
  const ok=r.status==='completed';insist(ok||r.status==='refused','PROBE_STATUS');
  const common=['schema','status','attemptedCalls','trace','elapsedMs','authority','qualification'];
  insist(exact(r,[...common,...(ok?['toolName','toolDigest','reportPin','syntheticInputs','expectedValue']:['stage','code'])])&&r.schema==='sutra-browser-model-tool-probe/v1'&&int(r.attemptedCalls,ok?2:0,2)&&Array.isArray(r.trace)&&r.trace.length===r.attemptedCalls&&typeof r.qualification==='string'&&r.qualification.length<300,'PROBE_TOOL');
  for(const [i,t] of r.trace.entries())insist(exact(t,['sequence','stage','status','elapsedMs','reportedModel','usage'])&&t.sequence===i+1&&t.stage===(i===0?'proposal':'dependent_answer')&&['response_received','cancelled','failed'].includes(t.status)&&int(t.elapsedMs,0,120000)&&modelOrNull(t.reportedModel)&&usage(t.usage)&&(t.status==='response_received'||t.reportedModel===null&&t.usage===null),'PROBE_TRACE');
  responses=r.trace.filter(t=>t.status==='response_received').length;usageComplete=r.trace.length>0&&r.trace.every(t=>t.status==='response_received'&&t.usage!==null);reportedModels=[...new Set(r.trace.map(t=>t.reportedModel).filter(Boolean))];
  if(ok){
   insist(responses===2&&r.toolName==='read_synthetic_core'&&pin.test(r.reportPin)&&pin.test(r.toolDigest)&&Array.isArray(r.syntheticInputs)&&r.syntheticInputs.length===2&&r.syntheticInputs.every(v=>typeof v==='string'&&/^[1-8][0-9]{3}$/.test(v)),'PROBE_SYNTHETIC');
   const [a,b]=r.syntheticInputs;insist(r.expectedValue===String(Number(a)+Number(b))+'/1','PROBE_ARITHMETIC');
   const graphText=JSON.stringify({schemaVersion:1,nodes:[{id:'a',kind:'input',value:a,dimension:[0,0,0],basis:'Synthetic qualification input'},{id:'b',kind:'input',value:b,dimension:[0,0,0],basis:'Synthetic qualification input'},{id:'sum',kind:'derive',op:'add',args:['a','b']}]});
   const computed=await executeCore(JSON.stringify({profile:coreContract.profile,operation:'evaluate_graph',input:{graphText}}));
   insist(computed.status==='completed'&&computed.authority==='NONE'&&computed.result.report.receipts.find(x=>x.id==='sum')?.outcome.value===r.expectedValue&&sha(computed.result.reportText)===r.reportPin,'PROBE_REPLAY');
   insist(sha(JSON.stringify({fixture:'capacity',inputs:r.syntheticInputs,value:r.expectedValue,reportPin:r.reportPin,authority:'NONE'}))===r.toolDigest,'PROBE_TOOL_PIN');localReplay='VERIFIED';
  }else{insist(['proposal','local_compute','dependent_answer'].includes(r.stage)&&code(r.code),'PROBE_REFUSAL');localReplay='NOT_COMPLETED';}
 }
 return {schema:'sutra-provider-qualification-validation/v1',receiptPin:envelope.pin,sourceRevision:p.sourceRevision,runId:p.runId,kind:p.kind,provider:p.provider,approvedModel:p.approvedModel,endpointPin:p.endpointPin,reportedModels,reportedModelMatchesApproved:reportedModels.length?reportedModels.every(m=>m===p.approvedModel):null,attemptedCalls:r.attemptedCalls,responses,elapsedMs:r.elapsedMs,usageComplete,localReplay,status:r.status,authority:'NONE',qualification:'Structural and local deterministic replay only. Live provider identity, CORS/auth observation, billing, independence and source revision authenticity require external reviewed evidence.'};
}
