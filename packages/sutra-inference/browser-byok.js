// Direct browser-owned OpenAI-compatible model adapter.
// Credentials remain only in this closure and are never persisted, logged or sent to SUTRA.
import {InferenceError,abortable,readSse,makeAccumulator,streamObserver,plain} from './protocol.js';
import {retryAfterMillis} from './provider-errors.js';
import {parseUniqueJson} from '../sutra-consent/strict-json.js';

const MODEL=/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/;
const loopback=h=>['localhost','127.0.0.1','[::1]'].includes(h);
const fail=code=>{throw new InferenceError(code);};
function endpointFor(baseUrl){
 let u;try{u=new URL(baseUrl);}catch{fail('CONFIG');}
 if(u.username||u.password||u.search||u.hash||!(u.protocol==='https:'||u.protocol==='http:'&&loopback(u.hostname)))fail('CONFIG');
 if(u.href.length>2048)fail('CONFIG');
 if(!/\/chat\/completions\/?$/.test(u.pathname)){if(!u.pathname.endsWith('/'))u.pathname+='/';u.pathname+='chat/completions';}
 return u.href;
}
async function readJson(response,signal,maxBytes=262144){
 if(!response?.body?.getReader)fail('TRANSPORT');
 const reader=response.body.getReader(),bytes=new Uint8Array(maxBytes);let total=0,complete=false,empty=0,chunks=0;
 try{for(;;){if(signal.aborted)fail('CANCELLED');const {value,done}=await abortable(reader.read(),signal);if(signal.aborted)fail('CANCELLED');if(done){complete=true;break;}if(!(value instanceof Uint8Array)||value.byteLength>maxBytes-total||!value.byteLength&&++empty>256||++chunks>65536)fail('RESPONSE');bytes.set(value,total);total+=value.byteLength;if(chunks%1024===0)await new Promise(r=>setTimeout(r,0));}}
 finally{if(!complete)try{void Promise.resolve(reader.cancel()).catch(()=>{});}catch{}try{reader.releaseLock();}catch{}}
 let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,total));}catch{fail('RESPONSE');}
 try{return parseUniqueJson(text,{maxChars:maxBytes,maxDepth:32});}catch{fail('RESPONSE');}
}
// Groq's official streaming client exposes the terminal usage in
// x_groq.usage. Project only the three standard integer token counters.
// Never silently prefer one conflicting report over another.
function groqUsageChunk(raw){
 const native=raw?.x_groq?.usage;if(native==null)return raw;
 const keys=['prompt_tokens','completion_tokens','total_tokens'];
 if(!plain(native)||keys.some(k=>!Number.isSafeInteger(native[k])||native[k]<0||native[k]>1000000)||native.prompt_tokens+native.completion_tokens!==native.total_tokens)fail('USAGE_INCONSISTENT');
 if(raw.usage!=null&&(!plain(raw.usage)||keys.some(k=>raw.usage[k]!==native[k])))fail('USAGE_INCONSISTENT');
 return {...raw,usage:Object.fromEntries(keys.map(k=>[k,native[k]]))};
}
function admit(body){
 const message=body?.choices?.[0]?.message;if(!message||typeof message!=='object')fail('RESPONSE');
 if(message.content!=null&&typeof message.content!=='string')fail('RESPONSE');const content=message.content??'';
 const finish=body.choices[0].finish_reason;if(finish!=null&&!['stop','tool_calls'].includes(finish))fail('INCOMPLETE_RESULT');if(content.length>120000)fail('RESPONSE');
 const raw=message.tool_calls??[];if(!Array.isArray(raw)||raw.length>16)fail('RESPONSE');
 const toolCalls=raw.map((call,index)=>{const fn=call?.function;if(!fn||typeof fn.name!=='string'||!/^[A-Za-z0-9_]{1,80}$/.test(fn.name)||typeof fn.arguments!=='string'||fn.arguments.length>8000)fail('RESPONSE');return {id:typeof call.id==='string'&&call.id.length<=120?call.id:'browser-tool-'+index,type:'function',function:{name:fn.name,arguments:fn.arguments}};});
 if(!content.trim()&&!toolCalls.length)fail('RESPONSE');
 const model=typeof body.model==='string'&&MODEL.test(body.model)?body.model:null;let usage=null;
 const u=body.usage;if(u&&['prompt_tokens','completion_tokens','total_tokens'].every(k=>Number.isSafeInteger(u[k])&&u[k]>=0&&u[k]<=1000000)&&u.prompt_tokens+u.completion_tokens===u.total_tokens)usage=Object.freeze({promptTokens:u.prompt_tokens,completionTokens:u.completion_tokens,totalTokens:u.total_tokens});
 return Object.freeze({content,toolCalls:Object.freeze(toolCalls),...(model?{reportedModel:model}:{}),...(usage?{usage}:{}),...(finish?{finishReason:finish}:{})});
}
export function createBrowserByokAdapter({baseUrl,model,apiKey='',providerLabel='browser_byok',fetchImpl=fetch,timeoutMs=30000,maxCalls=20,maxOutputTokens=512,maxInputBytes=65536,stream=false}={}){
 const endpoint=endpointFor(baseUrl);
 if(typeof stream!=='boolean')fail('CONFIG');
 if(typeof model!=='string'||!MODEL.test(model)||model==='mock-1'||typeof apiKey!=='string'||apiKey.length>4096||/[\r\n\u0000-\u001f\u007f]/.test(apiKey)||typeof fetchImpl!=='function'||!Number.isInteger(timeoutMs)||timeoutMs<1000||timeoutMs>60000)fail('CONFIG');
 if(typeof providerLabel!=='string'||!/^[A-Za-z][A-Za-z0-9_.-]{0,39}$/.test(providerLabel))fail('CONFIG');
 if(!Number.isSafeInteger(maxCalls)||maxCalls<1||maxCalls>20||!Number.isSafeInteger(maxOutputTokens)||maxOutputTokens<16||maxOutputTokens>2048||!Number.isSafeInteger(maxInputBytes)||maxInputBytes<256||maxInputBytes>65536)fail('CONFIG');
 let secret=apiKey,calls=0,revoked=false;const active=new Set(),limits=Object.freeze({maxCalls,maxOutputTokens,maxInputBytes});
 return Object.freeze({mode:'provider',approvedModel:model,endpoint,providerLabel,limits,budget:()=>Object.freeze({attemptedCalls:calls,reservedOutputTokens:calls*maxOutputTokens,remainingCalls:maxCalls-calls,usage:'unverified'}),revoke(){revoked=true;secret='';for(const c of active)c.abort();},async chat({messages,tools=[],signal,onProgress}={}){
  if(signal?.aborted||revoked)fail('CANCELLED');
  if(calls>=maxCalls)fail('CALL_LIMIT');
  const body={model,messages,stream,max_tokens:maxOutputTokens,...(stream&&providerLabel==='openrouter'?{stream_options:{include_usage:true}}:{}),...(tools.length?{tools,tool_choice:'auto'}:{})},payload=JSON.stringify(body);
  if(new TextEncoder().encode(payload).length>maxInputBytes)fail('INPUT_LIMIT');calls++;const controller=new AbortController(),abort=()=>controller.abort();
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();const timer=setTimeout(abort,timeoutMs);active.add(controller);
  const headers={'Content-Type':'application/json','Accept':stream?'text/event-stream':'application/json'};if(secret)headers.Authorization='Bearer '+secret;
  let completed=false;
  try{
   let response;try{const pending=Promise.resolve().then(()=>{if(controller.signal.aborted)fail('CANCELLED');return fetchImpl(endpoint,{method:'POST',mode:'cors',credentials:'omit',redirect:'error',cache:'no-store',referrer:'',referrerPolicy:'no-referrer',headers,body:payload,signal:controller.signal});});pending.then(r=>{if(controller.signal.aborted)try{void Promise.resolve(r?.body?.cancel()).catch(()=>{});}catch{}},()=>{});response=await abortable(pending,controller.signal);}catch{fail(controller.signal.aborted?'CANCELLED':'TRANSPORT');}
   if(controller.signal.aborted)fail('CANCELLED');if(response.redirected||response.url&&response.url!==endpoint)fail('TRANSPORT');if(response.status===401)fail('AUTHENTICATION');if(response.status===403)fail('FORBIDDEN');if(response.status===404)fail('MODEL_OR_ENDPOINT_NOT_FOUND');if(response.status===429){const error=new InferenceError('QUOTA');error.retryAfterMs=retryAfterMillis(response.headers.get('Retry-After'),Date.now());throw error;}if(response.status>=500)fail('UNAVAILABLE');if(response.status===402)fail('PAYMENT_REQUIRED');if(response.status!==200||!response.ok||response.headers.has('content-range'))fail('REQUEST_REJECTED');if(stream){
    if(!/^text\/event-stream(?:\s*;|$)/i.test(response.headers.get('content-type')??''))fail('STREAM_TYPE');
    const accumulator=makeAccumulator(),observe=streamObserver(onProgress);let reportedModel=null;
    for await(const event of readSse(response,{signal:controller.signal})){
     if(event.done){
      const result=accumulator.finish();if(controller.signal.aborted||revoked)fail('CANCELLED');
      const u=result.usage;completed=true;
      return Object.freeze({...result,...(reportedModel?{reportedModel}:{}),usage:u?Object.freeze({promptTokens:u.prompt_tokens,completionTokens:u.completion_tokens,totalTokens:u.total_tokens}):null});
     }
     const m=event.data.model;if(typeof m==='string'&&MODEL.test(m)){if(reportedModel&&reportedModel!==m)fail('STREAM_MODEL_CHANGED');reportedModel=m;}
     observe(accumulator.accept(providerLabel==='groq'?groqUsageChunk(event.data):event.data));
    }
    fail('INCOMPLETE_STREAM');
   }
   if(!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')??''))fail('RESPONSE');
   const result=admit(await readJson(response,controller.signal));if(controller.signal.aborted||revoked)fail('CANCELLED');completed=true;return result;
  }finally{clearTimeout(timer);active.delete(controller);signal?.removeEventListener('abort',abort);if(!completed)controller.abort();}
 }});
}
export function inspectBrowserModelConfig({baseUrl,model,providerLabel='browser_byok'}={}){
 const endpoint=endpointFor(baseUrl);if(typeof model!=='string'||!MODEL.test(model)||typeof providerLabel!=='string'||!/^[A-Za-z][A-Za-z0-9_.-]{0,39}$/.test(providerLabel))fail('CONFIG');
 return Object.freeze({endpoint,model,providerLabel,transport:'direct_browser_cors',credentialPersistence:'none'});
}
