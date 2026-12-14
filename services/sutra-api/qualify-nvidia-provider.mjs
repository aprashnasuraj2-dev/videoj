// PR #106 server-side qualification for the exact NVIDIA publisher route.
// Two bounded calls only: one forced synthetic tool probe and one plain chat.
// No retries, fallback, visitor data, provider response prose, or billing claim.
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readSse,makeAccumulator,InferenceError} from '../../packages/sutra-inference/protocol.js';
import {classifyProviderStatus} from '../../packages/sutra-inference/provider-errors.js';
import {providerCredentialBinding} from './free-admission.js';
import {parseUniqueJson} from '../../packages/sutra-runtime/strict-json.js';

export const NVIDIA_QUALIFICATION_ENDPOINT='https://integrate.api.nvidia.com/v1/chat/completions';
export const NVIDIA_QUALIFICATION_MODEL='nvidia/nemotron-3.5-lightning-30b-a3b';
const TOOL_PROMPT='For this capability test, call the supplied check tool exactly once with value ready. Do not answer in prose.';
const CHAT_PROMPT='Return a short plain-text confirmation that this model can answer a normal chat request.';
const sha=value=>createHash('sha256').update(value).digest('hex');
const fail=code=>{throw Object.assign(new InferenceError(code),{code});};
const revisionPattern=/^[a-f0-9]{40}$/;
const modelPattern=/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/;

export function planNvidiaServerQualification({revision}={}){
 if(typeof revision!=='string'||!revisionPattern.test(revision))fail('BUILD_IDENTITY');
 const plan=Object.freeze({
  profile:'sutra-pr106-nvidia-server-plan/v1',
  revision,
  provider:'nvidia',
  model:NVIDIA_QUALIFICATION_MODEL,
  endpoint:NVIDIA_QUALIFICATION_ENDPOINT,
  transport:'server-to-server',
  stream:true,
  usageRequired:true,
  thinking:false,
  maxCalls:2,
  maxRequestedOutputTokens:192,
  probe:Object.freeze({maxCalls:1,maxOutputTokens:128,forcedTool:'check'}),
  chat:Object.freeze({maxCalls:1,maxOutputTokens:64}),
  retries:0,
  automaticFallback:false,
  qualification:'Technical route/model/tool/SSE/usage observation only. It does not prove billing, future availability, account ownership or production deployment.'
 });
 return Object.freeze({plan,planPin:sha(JSON.stringify(plan))});
}

export function admitNvidiaServerPlan(preview,{pin,approveContact}={}){
 if(!preview?.plan||typeof pin!=='string'||pin!==preview.planPin||sha(JSON.stringify(preview.plan))!==pin||approveContact!==true)fail('PLAN_APPROVAL_REQUIRED');
 return preview.plan;
}

const validKey=key=>typeof key==='string'&&key.length>=8&&key.length<=4096&&!/[\r\n\u0000-\u001f\u007f]/.test(key);
const usageView=u=>Object.freeze({promptTokens:u.prompt_tokens,completionTokens:u.completion_tokens,totalTokens:u.total_tokens});
const aggregateUsage=rows=>Object.freeze({
 promptTokens:rows.reduce((n,x)=>n+x.promptTokens,0),
 completionTokens:rows.reduce((n,x)=>n+x.completionTokens,0),
 totalTokens:rows.reduce((n,x)=>n+x.totalTokens,0)
});

async function executeCall({plan,key,kind,fetchImpl,timeoutMs}){
 const tool=kind==='probe';
 const body={
  model:plan.model,
  messages:[{role:'user',content:tool?TOOL_PROMPT:CHAT_PROMPT}],
  stream:true,
  max_tokens:tool?plan.probe.maxOutputTokens:plan.chat.maxOutputTokens,
  stream_options:{include_usage:true},
  chat_template_kwargs:{enable_thinking:false},
  ...(tool?{
   tools:[{type:'function',function:{name:'check',description:'Synthetic capability check with no side effects.',parameters:{type:'object',properties:{value:{type:'string',enum:['ready']}},required:['value'],additionalProperties:false}}}],
   tool_choice:{type:'function',function:{name:'check'}}
  }:{})
 };
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
 let response;
 try{
  try{
   response=await fetchImpl(plan.endpoint,{method:'POST',redirect:'manual',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json',Accept:'text/event-stream',Authorization:'Bearer '+key},body:JSON.stringify(body),signal:controller.signal});
  }catch{fail(controller.signal.aborted?'TOTAL_TIMEOUT':'TRANSPORT');}
  if(controller.signal.aborted)fail('TOTAL_TIMEOUT');
  if(!response||response.redirected||response.url&&response.url!==plan.endpoint)fail('TRANSPORT');
  if(response.status!==200){
   const code=Number.isInteger(response.status)?classifyProviderStatus(response.status):'TRANSPORT';
   try{void Promise.resolve(response.body?.cancel()).catch(()=>{});}catch{}
   fail(code);
  }
  if(!/^text\/event-stream(?:\s*;|$)/i.test(response.headers.get('content-type')??''))fail('STREAM_TYPE');
  const accumulator=makeAccumulator();let sawDone=false,reportedModel=null;
  for await(const event of readSse(response,{signal:controller.signal})){
   if(event.done){sawDone=true;break;}
   const m=event.data?.model;
   if(m!==undefined){
    if(typeof m!=='string'||!modelPattern.test(m)||reportedModel&&reportedModel!==m)fail('MODEL_REPORT');
    reportedModel=m;
   }
   accumulator.accept(event.data);
  }
  if(!sawDone)fail('INCOMPLETE_STREAM');
  const result=accumulator.finish();
  if(!result.usage)fail('USAGE_REQUIRED');
  if(tool){
   if(result.finishReason!=='tool_calls'||result.toolCalls.length!==1||result.toolCalls[0].function.name!=='check'||result.content.trim())fail('TOOL_PROBE');
   let args;try{args=parseUniqueJson(result.toolCalls[0].function.arguments,{maxChars:256,maxDepth:4});}catch{fail('TOOL_PROBE');}
   if(!args||typeof args!=='object'||Array.isArray(args)||Object.keys(args).length!==1||args.value!=='ready')fail('TOOL_PROBE');
  }else if(result.finishReason!=='stop'||result.toolCalls.length||!result.content.trim())fail('CHAT_PROBE');
  return Object.freeze({kind,usage:usageView(result.usage),reportedModel});
 }catch(e){
  if(controller.signal.aborted&&e?.code==='CANCELLED')fail('TOTAL_TIMEOUT');
  throw e;
 }finally{clearTimeout(timer);}
}

export async function executeNvidiaServerQualification({plan,planPin,key,fetchImpl=fetch,clock=Date.now,timeoutMs=30000}={}){
 const base={profile:'sutra-pr106-nvidia-server-observation/v1',revision:plan?.revision??null,planPin,provider:'nvidia',requestedModel:NVIDIA_QUALIFICATION_MODEL,endpoint:NVIDIA_QUALIFICATION_ENDPOINT,observedAt:new Date(clock()).toISOString(),authority:'technical-route-observation-not-billing'};
 let stage='preflight',callsAttempted=0;
 try{
  if(!plan||plan.profile!=='sutra-pr106-nvidia-server-plan/v1'||plan.provider!=='nvidia'||plan.model!==NVIDIA_QUALIFICATION_MODEL||plan.endpoint!==NVIDIA_QUALIFICATION_ENDPOINT||plan.maxCalls!==2||plan.retries!==0||plan.automaticFallback!==false||plan.usageRequired!==true||plan.thinking!==false||planPin!==sha(JSON.stringify(plan)))fail('PLAN_INVALID');
  if(!validKey(key))fail('CREDENTIAL_REQUIRED');
  if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1000||timeoutMs>30000)fail('TIMEOUT_INVALID');
  stage='tool-probe';callsAttempted++;const tool=await executeCall({plan,key,kind:'probe',fetchImpl,timeoutMs});
  stage='chat-probe';callsAttempted++;const chat=await executeCall({plan,key,kind:'chat',fetchImpl,timeoutMs});
  const usage=aggregateUsage([tool.usage,chat.usage]),credentialBinding=await providerCredentialBinding('nvidia',plan.model,key);
  return Object.freeze({...base,status:'passed',callsAttempted,completedCalls:2,toolCallVerified:true,chatVerified:true,usageComplete:true,usage,reportedModels:Object.freeze([tool.reportedModel,chat.reportedModel]),credentialBinding});
 }catch(e){
  const code=typeof e?.code==='string'&&/^[A-Z_]{1,80}$/.test(e.code)?e.code:'QUALIFICATION_REFUSED';
  return Object.freeze({...base,status:'refused',stage,callsAttempted,completedCalls:Math.max(0,callsAttempted-1),toolCallVerified:stage==='chat-probe',chatVerified:false,usageComplete:false,code});
 }finally{key='';}
}

function exactRevision(){
 const revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
 if(!revisionPattern.test(revision))fail('BUILD_IDENTITY');
 if(execFileSync('git',['status','--porcelain'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim())fail('DIRTY_CHECKOUT');
 return revision;
}

async function main(){
 const args=process.argv.slice(2),preview=args[0]==='--plan';
 if(preview){
  if(args.length!==1)fail('ARGUMENTS');
  console.log(JSON.stringify(planNvidiaServerQualification({revision:exactRevision()}),null,2));return;
 }
 if(args.length!==4||args[0]!=='--execute'||args[1]!=='--approve-provider-contact'||args[2]!=='--approve-plan'||!/^[a-f0-9]{64}$/.test(args[3]))fail('ARGUMENTS');
 const previewPlan=planNvidiaServerQualification({revision:exactRevision()}),plan=admitNvidiaServerPlan(previewPlan,{pin:args[3],approveContact:true});
 let key=process.env.SUTRA_NVIDIA_QUALIFICATION_KEY;delete process.env.SUTRA_NVIDIA_QUALIFICATION_KEY;
 const result=await executeNvidiaServerQualification({plan,planPin:previewPlan.planPin,key});key='';
 console.log(JSON.stringify(result,null,2));if(result.status!=='passed')process.exitCode=1;
}
if(process.argv[1]&&new URL(import.meta.url).pathname.endsWith(process.argv[1].replaceAll('\\','/')))main().catch(e=>{console.log(JSON.stringify({status:'refused',code:typeof e?.code==='string'&&/^[A-Z_]{1,80}$/.test(e.code)?e.code:'QUALIFICATION_REFUSED'}));process.exitCode=1;});
