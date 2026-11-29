// Minimal nsdeploy-actions-v1 bridge compatible with the sponsor action transport.
// It intentionally serves bridge reads only; no SUTRA workspace write is exposed.
const protocol='nsdeploy-actions-v1',entries=new Map(),seen=new Set();
const plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const clone=v=>{const text=JSON.stringify(v);if(!text||text.length>65536)throw new Error('Action data exceeds 64 KB.');return JSON.parse(text);};
function validate(schema,value){
 if(schema?.type!=='object'||!plain(value))throw new Error('Invalid action arguments.');
 const props=schema.properties||{},required=schema.required||[];
 for(const key of required)if(!Object.hasOwn(value,key))throw new Error('Missing action argument.');
 for(const [key,v] of Object.entries(value)){
  const child=props[key];if(!child)throw new Error('Unexpected action argument.');
  if(child.type==='string'&&(typeof v!=='string'||v.length<(child.minLength??0)||v.length>(child.maxLength??65536)))throw new Error('Invalid action argument.');
 }
}
const actions={register(def){
 if(!def||!/^[-A-Za-z0-9_]{1,80}$/.test(def.name||'')||def.effect!=='read'||def.availability!=='bridge'||!Array.isArray(def.callerOrigins)||typeof def.execute!=='function')throw new Error('Invalid bridge action.');
 entries.set(def.name,{...def});
}};
const manifestResponse=await fetch('./agent-manifest.json',{credentials:'omit',cache:'no-store'});
if(!manifestResponse.ok)throw new Error('Bridge manifest unavailable.');
const manifest=await manifestResponse.json();
if(manifest.actions?.version!==1||manifest.actions.module!=='./bridge-actions.js')throw new Error('Bridge manifest refused.');
const module=await import('./bridge-actions.js');if(typeof module.registerActions!=='function')throw new Error('Bridge action module refused.');await module.registerActions(actions);
const peer=window.opener||(window.parent!==window?window.parent:null);
if(!peer){document.body.textContent='Open through an agent action.';}else{
 let connected=false;
 const ready=()=>{if(!connected)peer.postMessage({protocol,type:'ready'},'*');};
 const timer=setInterval(ready,250);ready();
 addEventListener('pagehide',()=>clearInterval(timer),{once:true});
 addEventListener('message',event=>{
  if(connected||event.source!==peer||event.origin==='null'||event.data?.protocol!==protocol||event.data?.type!=='connect'||event.ports.length!==1)return;
  connected=true;clearInterval(timer);const caller=event.origin;
  const allowed=[...entries.values()].filter(x=>x.callerOrigins.includes(caller)||x.callerOrigins.includes('*'));
  const port=event.ports[0];let busy=false;
  port.onmessage=async({data})=>{
   const id=data?.id;if(!Number.isSafeInteger(id))return;
   try{
    const request=clone(data);
    if(request.type==='catalog'){
     port.postMessage({id,ok:true,value:allowed.map(({name,description,inputSchema,effect,availability})=>clone({name,description,inputSchema,effect,availability}))});return;
    }
    if(request.type!=='execute'||busy)throw new Error('Invalid or concurrent action request.');
    const entry=allowed.find(x=>x.name===request.name);if(!entry)throw new Error('Action not exposed to this caller.');
    if(typeof request.requestId!=='string'||request.requestId.length>200||seen.has(request.requestId))throw new Error('Invalid or repeated request ID.');
    validate(entry.inputSchema,request.args);busy=true;
    try{seen.add(request.requestId);port.postMessage({id,ok:true,value:clone(await entry.execute(clone(request.args),{requestId:request.requestId,callerOrigin:caller}))});}
    finally{busy=false;}
   }catch(error){port.postMessage({id,ok:false,error:String(error?.message||error)});}
  };
  port.start();
 });
}
