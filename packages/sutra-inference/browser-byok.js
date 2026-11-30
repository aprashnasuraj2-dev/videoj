// Direct browser-owned OpenAI-compatible model adapter.
// Credentials remain only in this closure and are never persisted, logged or sent to SUTRA.
import {InferenceError} from './protocol.js';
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
 const reader=response.body.getReader(),chunks=[];let total=0,complete=false;
 try{for(;;){if(signal.aborted)fail('CANCELLED');const {value,done}=await reader.read();if(done){complete=true;break;}total+=value.byteLength;if(total>maxBytes)fail('RESPONSE');chunks.push(value);}}
 finally{if(!complete)try{await reader.cancel();}catch{}try{reader.releaseLock();}catch{}}
 const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{fail('RESPONSE');}
 try{return parseUniqueJson(text,{maxChars:maxBytes,maxDepth:32});}catch{fail('RESPONSE');}
}
function admit(body){
 const message=body?.choices?.[0]?.message;if(!message||typeof message!=='object')fail('RESPONSE');
 const content=message.content==null?'':String(message.content);if(content.length>120000)fail('RESPONSE');
 const raw=message.tool_calls??[];if(!Array.isArray(raw)||raw.length>16)fail('RESPONSE');
 const toolCalls=raw.map((call,index)=>{const fn=call?.function;if(!fn||typeof fn.name!=='string'||!/^[A-Za-z0-9_]{1,80}$/.test(fn.name)||typeof fn.arguments!=='string'||fn.arguments.length>8000)fail('RESPONSE');return {id:typeof call.id==='string'&&call.id.length<=120?call.id:'browser-tool-'+index,type:'function',function:{name:fn.name,arguments:fn.arguments}};});
 if(!content.trim()&&!toolCalls.length)fail('RESPONSE');
 return Object.freeze({content,toolCalls:Object.freeze(toolCalls)});
}
export function createBrowserByokAdapter({baseUrl,model,apiKey='',providerLabel='browser_byok',fetchImpl=fetch,timeoutMs=30000}={}){
 const endpoint=endpointFor(baseUrl);
 if(typeof model!=='string'||!MODEL.test(model)||model==='mock-1'||typeof apiKey!=='string'||apiKey.length>4096||/[\r\n\u0000-\u001f\u007f]/.test(apiKey)||typeof fetchImpl!=='function'||!Number.isInteger(timeoutMs)||timeoutMs<1000||timeoutMs>60000)fail('CONFIG');
 if(typeof providerLabel!=='string'||!/^[A-Za-z][A-Za-z0-9_.-]{0,39}$/.test(providerLabel))fail('CONFIG');
 const secret=apiKey;
 return Object.freeze({mode:'provider',approvedModel:model,endpoint,providerLabel,async chat({messages,tools=[],signal}={}){
  if(signal?.aborted)fail('CANCELLED');const controller=new AbortController(),abort=()=>controller.abort();
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();const timer=setTimeout(abort,timeoutMs);
  const body={model,messages,stream:false,...(tools.length?{tools,tool_choice:'auto'}:{})};const headers={'Content-Type':'application/json','Accept':'application/json'};if(secret)headers.Authorization='Bearer '+secret;
  let completed=false;
  try{
   let response;try{response=await fetchImpl(endpoint,{method:'POST',mode:'cors',credentials:'omit',redirect:'error',cache:'no-store',referrer:'',referrerPolicy:'no-referrer',headers,body:JSON.stringify(body),signal:controller.signal});}catch{fail(controller.signal.aborted?'CANCELLED':'TRANSPORT');}
   if(controller.signal.aborted)fail('CANCELLED');if(response.redirected||response.url&&response.url!==endpoint)fail('TRANSPORT');if(response.status===429)fail('QUOTA');if(response.status===503)fail('UNAVAILABLE');if(!response.ok)fail('REQUEST_REJECTED');if(!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')??''))fail('RESPONSE');
   const result=admit(await readJson(response,controller.signal));completed=true;return result;
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);if(!completed)controller.abort();}
 }});
}
export function inspectBrowserModelConfig({baseUrl,model,providerLabel='browser_byok'}={}){
 const endpoint=endpointFor(baseUrl);if(typeof model!=='string'||!MODEL.test(model)||typeof providerLabel!=='string'||!/^[A-Za-z][A-Za-z0-9_.-]{0,39}$/.test(providerLabel))fail('CONFIG');
 return Object.freeze({endpoint,model,providerLabel,transport:'direct_browser_cors',credentialPersistence:'none'});
}
