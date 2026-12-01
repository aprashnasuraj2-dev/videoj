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
