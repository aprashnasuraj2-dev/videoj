// Minimal nsdeploy-actions-v1 read-only bridge. No workspace action or write.
import {readPublicJson} from '../knowledge-actions.js';
const protocol='nsdeploy-actions-v1',entries=new Map(),seen=new Set();
const MAX_DATA_BYTES=65536,MAX_REQUESTS=128,ACTION_TIMEOUT_MS=10000;
const encoder=new TextEncoder();
const plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const clone=v=>{const text=JSON.stringify(v);if(!text||text.length>MAX_DATA_BYTES||encoder.encode(text).byteLength>MAX_DATA_BYTES)throw new Error('Action data exceeds 64 KB.');return JSON.parse(text);};
function validate(schema,value){
 if(schema?.type!=='object'||!plain(value))throw new Error('Invalid action arguments.');
 const props=schema.properties||{},required=schema.required||[];
 for(const key of required)if(!Object.hasOwn(value,key))throw new Error('Missing action argument.');
 for(const [key,v] of Object.entries(value)){
  if(!Object.hasOwn(props,key))throw new Error('Unexpected action argument.');
  const child=props[key];
  if(child.type!=='string'||typeof v!=='string'||v.length<(child.minLength??0)||v.length>(child.maxLength??65536)||child.pattern&&!new RegExp(child.pattern).test(v))throw new Error('Invalid action argument.');
 }
}
const actions={register(def){
 if(!def||!/^[-A-Za-z0-9_]{1,80}$/.test(def.name||'')||entries.has(def.name)||def.effect!=='read'||def.availability!=='bridge'||!Array.isArray(def.callerOrigins)||typeof def.execute!=='function')throw new Error('Invalid bridge action.');
 entries.set(def.name,{...def});
}};
const manifest=await readPublicJson(new URL('./agent-manifest.json',import.meta.url));
if(manifest.actions?.version!==1||manifest.actions.module!=='./bridge-actions.js')throw new Error('Bridge manifest refused.');
const module=await import('./bridge-actions.js');if(typeof module.registerActions!=='function')throw new Error('Bridge action module refused.');await module.registerActions(actions);
const peer=window.opener||(window.parent!==window?window.parent:null);
function permittedOrigin(origin){try{const u=new URL(origin);return u.origin===origin&&(u.protocol==='https:'||u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname));}catch{return false;}}
if(!peer){document.body.textContent='Open through an agent action.';}else{
 let connected=false;
 const ready=()=>{if(!connected)peer.postMessage({protocol,type:'ready'},'*');};
 const timer=setInterval(ready,250);ready();
 addEventListener('pagehide',()=>clearInterval(timer),{once:true});
 addEventListener('message',event=>{
  if(connected||event.source!==peer||!permittedOrigin(event.origin)||event.data?.protocol!==protocol||event.data?.type!=='connect'||event.ports.length!==1)return;
  connected=true;clearInterval(timer);const caller=event.origin;
  const allowed=[...entries.values()].filter(x=>x.callerOrigins.includes(caller)||x.callerOrigins.includes('*'));
  const port=event.ports[0];let active=null;
  addEventListener('pagehide',()=>{active?.controller.abort(new Error('Action cancelled.'));port.close();},{once:true});
  port.onmessage=async({data})=>{
   const id=data?.id;if(!Number.isSafeInteger(id))return;
   try{
    const request=clone(data);
    if(!plain(request))throw new Error('Invalid action request.');
    if(request.type==='catalog'){
     port.postMessage({id,ok:true,value:allowed.map(({name,description,inputSchema,effect,availability})=>clone({name,description,inputSchema,effect,availability}))});return;
    }
    // Optional cancellation extension: only the exact active request on this
    // port. The caller cannot cancel a different frame or a prior operation.
    if(request.type==='cancel'){
     if(!active||request.requestId!==active.requestId||active.controller.signal.aborted)throw new Error('No matching active action.');
     active.controller.abort(new Error('Action cancelled.'));
     port.postMessage({id,ok:true,value:{cancelled:true,authority:'NONE'}});return;
    }
    if(request.type!=='execute'||active)throw new Error('Invalid or concurrent action request.');
    const entry=allowed.find(x=>x.name===request.name);if(!entry)throw new Error('Action not exposed to this caller.');
    if(typeof request.requestId!=='string'||!request.requestId.trim()||request.requestId.length>200||seen.has(request.requestId))throw new Error('Invalid or repeated request ID.');
    if(seen.size>=MAX_REQUESTS)throw new Error('Bridge request budget exhausted; reconnect explicitly.');
    validate(entry.inputSchema,request.args);
    const controller=new AbortController(),current={requestId:request.requestId,controller};
    seen.add(request.requestId);active=current;
    const timeout=setTimeout(()=>controller.abort(new Error('Action timed out.')),ACTION_TIMEOUT_MS);
    let interrupt;
    const stopped=new Promise((_,reject)=>{interrupt=()=>reject(controller.signal.reason??new Error('Action cancelled.'));controller.signal.addEventListener('abort',interrupt,{once:true});});
    const work=Promise.resolve().then(()=>entry.execute(clone(request.args),{requestId:request.requestId,callerOrigin:caller,signal:controller.signal}));
    // Keep the frame single-flight even if a deterministic operation cannot
    // be interrupted internally. A late result is never returned as success.
    const release=()=>{if(active===current)active=null;};work.then(release,release);
    try{
     const value=await Promise.race([work,stopped]);
     if(controller.signal.aborted)throw controller.signal.reason;
     port.postMessage({id,ok:true,value:clone(value)});
    }finally{clearTimeout(timeout);controller.signal.removeEventListener('abort',interrupt);}
   }catch(error){port.postMessage({id,ok:false,error:String(error?.message||error)});}
  };
  port.start();
 });
}
