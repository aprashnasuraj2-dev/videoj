// Model-independent portable publication starter. It creates public data
// only. It does not publish, execute, load modules, make contacts or read
// accounts, task history or credentials.
import {compileNetwork} from '../../../../packages/sutra-runtime/index.js';
const reject=()=>{throw Error('STUDIO_INPUT');};
const roles=Object.freeze({
 explanation:'Provide a clear explanation with a useful analogy and explicitly identify uncertain assumptions.',
 planning:'Propose a practical sequence of steps and compare alternatives, dependencies and constraints.',
 review:'Identify gaps, counterexamples and tradeoffs; distinguish supplied facts from assumptions.'
});
const parameters=()=>({type:'object',properties:{request:{type:'string',minLength:1,maxLength:2000}},required:['request'],additionalProperties:false});
const agent=(name,description,instructions,tools=[])=>({name,function:{description,parameters:parameters()},instructions,tools});
const text=v=>JSON.stringify(v,null,2)+'\n';
const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,'0')).join('');
export async function createPortableStarter({name,scope,focus='planning',includeCritic=true}={}){
 if(typeof name!=='string'||!/^[A-Za-z][A-Za-z0-9_]{0,59}$/.test(name)||['constructor','prototype','__proto__'].includes(name)||typeof scope!=='string'||!scope.trim()||scope.length>600||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(scope)||!Object.hasOwn(roles,focus)||typeof includeCritic!=='boolean')reject();
 const cleanScope=scope.trim(),delegates=includeCritic?['specialist','critic']:['specialist'];
 const boundary=' Public declarative agent only. No external tools, web retrieval or site actions are available. Do not claim external evidence, execute code, request credentials or reveal private reasoning. Caller controls inference.';
 const definition={metadata:{description:cleanScope},max_steps:4,tools:[
  agent('planner','Coordinate the public task and synthesize specialist review.','Public scope: '+cleanScope+'. Respond to the visitor within that scope. Delegate a concise task to the specialist when helpful.'+(includeCritic?' Ask critic to check important assumptions before synthesis.':'')+' Return a useful answer and explicit limitations.'+boundary,delegates),
  agent('specialist','Provide bounded task-specific specialist advice.','Public scope: '+cleanScope+'. '+roles[focus]+boundary),
  ...(includeCritic?[agent('critic','Review limitations and counterexamples.','Public scope: '+cleanScope+'. Identify assumptions, significant uncertainty and a relevant counterexample.'+boundary)]:[])
 ]};
 compileNetwork(definition,{name,frontMan:'planner',limits:{maxDepth:2,maxSteps:4,maxAgents:3,maxModelCalls:8}});
 const manifest={networks:[{name,front_man:'planner',hocon:'./'+name+'.network.json',description:cleanScope}],llm_router:{available:false,mock:false,reason:'Caller-owned inference only; no publisher default route is supplied.'},allowed_peers:[],peer_policy:{mode:'closed',deny_origins:[],note:'No external capabilities or automatic peer bindings in this starter.',verification:'unverified'}};
 const values=[['agent-manifest.json',manifest],[name+'.network.json',definition],['links.json',{version:1,networks:{}}]];
 const files=await Promise.all(values.map(async ([filename,value])=>{const content=text(value);return Object.freeze({filename,content,sha256:await digest(content)});}));
 return Object.freeze({name,front:'planner',agents:Object.freeze(['planner',...delegates]),files:Object.freeze(files),qualification:'locally-compiled-data-only-starter'});
}
export function mountStudio({onBusy=()=>false}={}){
 const $=id=>document.getElementById(id),form=$('studio-form'),status=$('studio-status'),preview=$('studio-preview'),buttons=[...form.querySelectorAll('[data-studio-file]')];
 let epoch=0,starter=null;
 const clear=()=>{epoch++;starter=null;preview.textContent='';for(const b of buttons)b.disabled=true;status.textContent='Validate your edited public starter before downloading.';};
 form.addEventListener('input',clear);form.addEventListener('change',clear);
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(onBusy())return;clear();const generation=epoch;
  try{
   const value=await createPortableStarter({name:$('studio-name').value.trim(),scope:$('studio-scope').value,focus:$('studio-focus').value,includeCritic:$('studio-critic').checked});
   if(generation!==epoch)return;starter=value;preview.textContent=value.agents[0]+' → '+value.agents.slice(1).join(', ')+'\n'+value.files.map(f=>f.filename+'\nSHA-256: '+f.sha256).join('\n');
   for(const b of buttons)b.disabled=false;status.textContent='Validated locally. No model calls or publication. Download the three files together into a new public folder after reviewing the instructions.';
  }catch{if(generation===epoch)status.textContent='Starter not valid. Use a simple network name and nonempty bounded public scope.';}
 });
 for(const b of buttons)b.addEventListener('click',()=>{
  if(onBusy()||!starter||b.disabled)return;
  const f=starter.files[Number(b.dataset.studioFile)];if(!f)return;
  const url=URL.createObjectURL(new Blob([f.content],{type:'application/json'})),a=document.createElement('a');
  a.href=url;a.download=f.filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
}
