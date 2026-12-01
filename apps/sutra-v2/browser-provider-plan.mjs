// Plan-only policy and byte pinning; no credentials or provider contacts.
import {createHash} from 'node:crypto';
const sha=t=>'sha256:'+createHash('sha256').update(t).digest('hex');
const endpoints=Object.freeze({otari:'https://api.otari.ai/api/v1',openrouter:'https://openrouter.ai/api/v1',groq:'https://api.groq.com/openai/v1'});
const modelId=/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/;
const fail=code=>{const e=Error(code);e.code=code;throw e;};
export function planBrowserQualification({sourceRevision,inventoryPin,provider,model,costMode,authorizationRef}={}){
 if(!/^[a-f0-9]{40}$/.test(sourceRevision??'')||!/^sha256:[a-f0-9]{64}$/.test(inventoryPin??''))fail('PLAN_BUILD_IDENTITY');
 if(!Object.hasOwn(endpoints,provider)||!modelId.test(model??'')||['mock-1','openrouter/free','openrouter/auto'].includes(model))fail('PLAN_EXACT_ROUTE');
 if(!['verified_free_only','approved_credits_or_cost'].includes(costMode)||typeof authorizationRef!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_.-]{2,79}$/.test(authorizationRef))fail('PLAN_COST_APPROVAL');
 // Only an exact OpenRouter :free variant is supported by this free-only policy.
 // Other routes require separately confirmed credits or cost authorization.
 if(costMode==='verified_free_only'&&(provider!=='openrouter'||!model.endsWith(':free')))fail('PLAN_FREE_ROUTE');
 const baseUrl=endpoints[provider],endpoint=baseUrl+'/chat/completions';
 const plan={schema:'sutra-browser-provider-plan/v1',sourceRevision,inventoryPin,provider,model,baseUrl,endpoint,endpointPin:sha(endpoint),costMode,authorizationRef,maxCalls:3,maxRequestedOutputTokens:288,maxInputBytes:81920,stages:[{kind:'connection',calls:1,outputTokens:32,inputBytes:65536},{kind:'tool',calls:2,outputTokens:128,inputBytes:8192}],automaticRetries:0,automaticFallback:false,disclosure:'Fixed synthetic connection prompt, fixed tool schema and two random synthetic integer inputs/result only; no workspace or peer data.',qualification:'Plan only; the operator must independently verify current price/credits, terms, credential authorization and exact model availability.'};
 return {plan,planPin:sha(JSON.stringify(plan))};
}
export function requireBrowserApproval({preview,approvedPin,approveContact,approveCost,credential}={}){
 if(!preview||approvedPin!==preview.planPin||approveContact!==true||approveCost!==true)fail('PLAN_APPROVAL');
 if(typeof credential!=='string'||!credential||credential.length>4096||/[\r\n\u0000-\u001f\u007f]/.test(credential))fail('PLAN_CREDENTIAL');
 return preview.plan;
}

// The outbound guard is intentionally stricter than the generic adapter.
// Only known synthetic fields may cross this one qualification route.
import {SYNTHETIC_QUALIFICATION_PROMPT,SYNTHETIC_QUALIFICATION_TOOLS} from './src/model-tool-qualification.js';
import {parseUniqueJson} from '../../packages/sutra-consent/strict-json.js';
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function validateSyntheticProbeBody(body,{model,stage,sequence}={}){
 try{
  const tool=stage==='tool',keys=['model','messages','stream','max_tokens',...(tool?['tools','tool_choice']:[])];
  if(!exact(body,keys)||body.model!==model||body.stream!==false||body.max_tokens!==(tool?128:32)||!Array.isArray(body.messages))return false;
  if(stage==='connection')return sequence===1&&same(body.messages,[{role:'user',content:'Reply with OK only.'}]);
  if(!tool||![2,3].includes(sequence)||body.tool_choice!=='auto'||!same(body.tools,SYNTHETIC_QUALIFICATION_TOOLS)||!same(body.messages[0],SYNTHETIC_QUALIFICATION_PROMPT))return false;
  if(sequence===2)return body.messages.length===1;
  if(body.messages.length!==3)return false;
  const [,assistant,result]=body.messages;
  if(!exact(assistant,['role','content','tool_calls'])||assistant.role!=='assistant'||assistant.content!==null||!Array.isArray(assistant.tool_calls)||assistant.tool_calls.length!==1)return false;
  const call=assistant.tool_calls[0];
  if(!exact(call,['id','type','function'])||typeof call.id!=='string'||!call.id||call.id.length>120||call.type!=='function'||!exact(call.function,['name','arguments'])||call.function.name!=='read_synthetic_core'||typeof call.function.arguments!=='string'||call.function.arguments.length>1024)return false;
  const args=parseUniqueJson(call.function.arguments,{maxChars:1024,maxDepth:4});
  if(!exact(args,['fixture'])||args.fixture!=='capacity')return false;
  if(!exact(result,['role','tool_call_id','content'])||result.role!=='tool'||result.tool_call_id!==call.id||typeof result.content!=='string'||result.content.length>2048)return false;
  const v=parseUniqueJson(result.content,{maxChars:2048,maxDepth:8});
  if(!exact(v,['fixture','inputs','value','reportPin','authority'])||v.fixture!=='capacity'||v.authority!=='NONE'||!Array.isArray(v.inputs)||v.inputs.length!==2||!v.inputs.every(x=>typeof x==='string'&&/^[1-8][0-9]{3}$/.test(x))||!/^sha256:[a-f0-9]{64}$/.test(v.reportPin))return false;
  return v.value===String(Number(v.inputs[0])+Number(v.inputs[1]))+'/1';
 }catch{return false;}
}
