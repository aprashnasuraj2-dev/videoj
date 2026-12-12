// Direct-browser Claude Messages JSON/SSE adapter. The user's own API key
// is used only for the fixed Anthropic API. No server-side tools, image blocks
// or thinking. Only complete validated Messages results reach the runtime.
import {readBoundedCatalogResponse,isFullJson} from '../sutra-runtime/bounded-response.js';
import {parseUniqueJson} from '../sutra-runtime/strict-json.js';
import {InferenceError,abortable} from './protocol.js';
import {readAnthropicStream} from './anthropic-stream.js';
import {classifyProviderStatus,retryAfterMillis} from './provider-errors.js';
const fail=code=>{throw new InferenceError(code);};
const endpoint='https://api.anthropic.com/v1/messages';
export function anthropicHeaders(key){return {'x-api-key':key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'};}
function messagesFor(input){
 const system=[],messages=[];
 const add=(role,content)=>{const last=messages.at(-1);if(last?.role===role)last.content.push(...content);else messages.push({role,content});};
 for(const m of input){
  if(m.role==='system'){if(typeof m.content!=='string')fail('CONFIG');system.push(m.content);continue;}
  if(m.role==='tool'){if(typeof m.tool_call_id!=='string'||typeof m.content!=='string')fail('TOOL_SHAPE');add('user',[{type:'tool_result',tool_use_id:m.tool_call_id,content:m.content}]);continue;}
  if(!['user','assistant'].includes(m.role))fail('CONFIG');
  const blocks=[];
  if(typeof m.content==='string'&&m.content)blocks.push({type:'text',text:m.content});
  else if(m.content!=null&&m.content!=='')fail('CONFIG');
  if(m.role==='assistant')for(const call of m.tool_calls??[]){
   let args;try{args=parseUniqueJson(call.function.arguments,{maxChars:8000,maxDepth:16});}catch{fail('TOOL_SHAPE');}
   if(!args||typeof args!=='object'||Array.isArray(args)||typeof call.id!=='string'||typeof call.function.name!=='string')fail('TOOL_SHAPE');
   blocks.push({type:'tool_use',id:call.id,name:call.function.name,input:args});
  }
  if(!blocks.length)fail('CONFIG');add(m.role,blocks);
 }
 if(messages[0]?.role!=='user')fail('CONFIG');
 return {system:system.join('\n\n'),messages};
}
function admit(body){
 if(body?.type!=='message'||body.role!=='assistant'||!Array.isArray(body.content)||body.content.length>24||!['end_turn','tool_use','stop_sequence'].includes(body.stop_reason))fail('INCOMPLETE_RESULT');
 let content='';const toolCalls=[];
 for(const b of body.content){
  if(b.type==='text'&&typeof b.text==='string')content+=b.text;
  else if(b.type==='tool_use'&&typeof b.id==='string'&&b.id.length<=120&&/^[A-Za-z0-9_]{1,80}$/.test(b.name??'')&&b.input&&typeof b.input==='object'&&!Array.isArray(b.input)){
   const args=JSON.stringify(b.input);if(args.length>8000)fail('TOOL_SHAPE');toolCalls.push({id:b.id,type:'function',function:{name:b.name,arguments:args}});
  }else fail('RESPONSE');
 }
 if(content.length>16000||toolCalls.length>2||new Set(toolCalls.map(c=>c.id)).size!==toolCalls.length||(!content.trim()&&!toolCalls.length)||(body.stop_reason==='tool_use')!==!!toolCalls.length)fail('RESPONSE');
 const usage=body.usage;let normalized=null;
 if(usage&&['input_tokens','output_tokens','cache_creation_input_tokens','cache_read_input_tokens'].every(k=>Number.isSafeInteger(usage[k]??0)&&(usage[k]??0)>=0&&(usage[k]??0)<=1000000)&&Number.isSafeInteger(usage.input_tokens)&&Number.isSafeInteger(usage.output_tokens)){const prompt=usage.input_tokens+(usage.cache_creation_input_tokens??0)+(usage.cache_read_input_tokens??0);normalized={promptTokens:prompt,completionTokens:usage.output_tokens,totalTokens:prompt+usage.output_tokens};}
 return {content,toolCalls,finishReason:toolCalls.length?'tool_calls':'stop',...(typeof body.model==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/.test(body.model)?{reportedModel:body.model}:{}),usage:normalized};
}
export function createAnthropicByokAdapter({apiKey,model,fetchImpl=fetch,maxCalls=8,maxOutputTokens=512,timeoutMs=30000,stream=false}={}){
 if(typeof stream!=='boolean'||typeof apiKey!=='string'||!apiKey||apiKey.length>4096||/[\x00-\x20\x7f]/.test(apiKey)||typeof model!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/.test(model)||model==='mock-1'||!Number.isInteger(maxCalls)||maxCalls<1||maxCalls>20||!Number.isInteger(maxOutputTokens)||maxOutputTokens<16||maxOutputTokens>2048||!Number.isInteger(timeoutMs)||timeoutMs<1000||timeoutMs>60000)fail('CONFIG');
 let key=apiKey,calls=0,revoked=false;const controller=new AbortController();
 return Object.freeze({mode:'provider',approvedModel:model,providerLabel:'anthropic',endpoint,revoke(){revoked=true;key='';controller.abort();},async chat({messages,tools=[],signal,onProgress}){
  if(revoked||signal?.aborted)fail('CANCELLED');if(calls>=maxCalls)fail('CALL_LIMIT');
  const body={model,...messagesFor(messages),max_tokens:maxOutputTokens,stream};
  if(tools.length)body.tools=tools.map(t=>({name:t.function.name,description:t.function.description,input_schema:t.function.parameters}));
  const payload=JSON.stringify(body);if(new TextEncoder().encode(payload).length>65536)fail('INPUT_LIMIT');calls++;
  const timeout=AbortSignal.timeout(timeoutMs),active=AbortSignal.any([controller.signal,timeout,...(signal?[signal]:[])]);
  let category=null,result,retry=null;
  if(stream){
   let received;const dispose=r=>{try{void Promise.resolve(r?.body?.cancel()).catch(()=>{});}catch{}};
   try{
    const pending=Promise.resolve().then(()=>{if(active.aborted)fail('CANCELLED');return fetchImpl(endpoint,{method:'POST',mode:'cors',credentials:'omit',redirect:'error',cache:'no-store',referrer:'',referrerPolicy:'no-referrer',headers:{...anthropicHeaders(key),'Content-Type':'application/json',Accept:'text/event-stream'},body:payload,signal:active});});
    pending.then(r=>{if(active.aborted)dispose(r);},()=>{});received=await abortable(pending,active);
    if(active.aborted)fail('CANCELLED');if(received.redirected||received.url&&received.url!==endpoint)fail('TRANSPORT');
    if(received.status!==200){const error=new InferenceError(classifyProviderStatus(received.status));if(error.code==='QUOTA')error.retryAfterMs=retryAfterMillis(received.headers.get('Retry-After'),Date.now());throw error;}
    if(received.headers.has('content-range')||(received.headers.get('content-type')??'').split(';',1)[0].trim().toLowerCase()!=='text/event-stream')fail('STREAM_TYPE');
    const parsed=await readAnthropicStream(received,{signal:active,onProgress});if(active.aborted)fail('CANCELLED');const response=admit(parsed);if(JSON.stringify(response).includes(key))fail('RESPONSE');return response;
   }catch(e){if(e instanceof InferenceError)throw e;fail(active.aborted?'CANCELLED':'TRANSPORT');}finally{dispose(received);}
  }
  try{result=await readBoundedCatalogResponse({url:endpoint,fetchImpl,signal:active,maxBytes:262144,init:{method:'POST',headers:{...anthropicHeaders(key),'Content-Type':'application/json',Accept:'application/json'},body:payload},inspect:r=>{if(r.status!==200){category=classifyProviderStatus(r.status);if(category==='QUOTA')retry=retryAfterMillis(r.headers.get('Retry-After'),Date.now());return false;}if(!isFullJson(r))fail('RESPONSE');return true;}});}catch(e){if(e instanceof InferenceError)throw e;fail(active.aborted?'CANCELLED':'TRANSPORT');}
  if(active.aborted)fail('CANCELLED');if(category){const error=new InferenceError(category);if(category==='QUOTA')error.retryAfterMs=retry;throw error;}
  let parsed;try{parsed=parseUniqueJson(new TextDecoder('utf-8',{fatal:true}).decode(result.bytes),{maxChars:262144,maxDepth:32});}catch{fail('RESPONSE');}
  const response=admit(parsed);if(JSON.stringify(response).includes(key))fail('RESPONSE');return response;
 }});
}
