// Model-independent portable publication starter. It creates public data
// only. It does not publish, execute, load modules, make contacts or read
// accounts, task history or credentials.
import {compileNetwork} from '../../../../packages/sutra-runtime/index.js';
import {parseUniqueJson} from '../../../../packages/sutra-runtime/strict-json.js';
const reject=()=>{throw Error('STUDIO_INPUT');};
const roles=Object.freeze({
 explanation:'Provide a clear explanation with a useful analogy and explicitly identify uncertain assumptions.',
 planning:'Propose a practical sequence of steps and compare alternatives, dependencies and constraints.',
 review:'Identify gaps, counterexamples and tradeoffs; distinguish supplied facts from assumptions.'
});
const parameters=()=>({type:'object',properties:{request:{type:'string',minLength:1,maxLength:2000}},required:['request'],additionalProperties:false});
const agent=(name,description,instructions,tools=[])=>({name,function:{description,parameters:parameters()},instructions,tools});
const text=v=>JSON.stringify(v,null,2)+'\n';
const summarizeRoles=graph=>Object.freeze(graph.tools.map(a=>Object.freeze({name:a.name,description:a.function.description,instructions:a.instructions,delegates:Object.freeze([...a.tools])})));
const describeRoles=roles=>roles.map(a=>a.name+' · '+a.description+'\nDelegates: '+(a.delegates.join(', ')||'none')+'\nPublic instructions: '+a.instructions).join('\n\n');
const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,'0')).join('');
export async function createPortableStarter({name,scope,focus='planning',includeCritic=true,specialistBrief='',criticBrief=''}={}){
 if(typeof name!=='string'||!/^[A-Za-z][A-Za-z0-9_]{0,59}$/.test(name)||['constructor','prototype','__proto__'].includes(name)||typeof scope!=='string'||!scope.trim()||scope.length>600||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(scope)||!Object.hasOwn(roles,focus)||typeof includeCritic!=='boolean')reject();
 const validBrief=v=>typeof v==='string'&&v.length<=800&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v);
 if(!validBrief(specialistBrief)||!validBrief(criticBrief)||!includeCritic&&criticBrief.trim())reject();
 const cleanScope=scope.trim(),delegates=includeCritic?['specialist','critic']:['specialist'];
 const boundary=' Public declarative agent only. No external tools, web retrieval or site actions are available. Do not claim external evidence, execute code, request credentials or reveal private reasoning. Caller controls inference.';
 const definition={metadata:{description:cleanScope},max_steps:4,tools:[
  agent('planner','Coordinate the public task and synthesize specialist review.','Public scope: '+cleanScope+'. Respond to the visitor within that scope. Delegate a concise task to the specialist when helpful.'+(includeCritic?' Ask critic to check important assumptions before synthesis.':'')+' Return a useful answer and explicit limitations.'+boundary,delegates),
  agent('specialist','Provide bounded task-specific specialist advice.','Public scope: '+cleanScope+'. '+roles[focus]+(specialistBrief.trim()?' Additional public brief: '+specialistBrief.trim()+'.':'')+boundary),
  ...(includeCritic?[agent('critic','Review limitations and counterexamples.','Public scope: '+cleanScope+'. Identify assumptions, significant uncertainty and a relevant counterexample.'+(criticBrief.trim()?' Additional public brief: '+criticBrief.trim()+'.':'')+boundary)]:[])
 ]};
 compileNetwork(definition,{name,frontMan:'planner',limits:{maxDepth:2,maxSteps:4,maxAgents:3,maxModelCalls:8}});
 const manifest={networks:[{name,front_man:'planner',hocon:'./'+name+'.network.json',description:cleanScope}],llm_router:{available:false,mock:false,reason:'Caller-owned inference only; no publisher default route is supplied.'},allowed_peers:[],peer_policy:{mode:'closed',deny_origins:[],note:'No external capabilities or automatic peer bindings in this starter.',verification:'unverified'}};
 const values=[['agent-manifest.json',manifest],[name+'.network.json',definition],['links.json',{version:1,networks:{}}]];
 const files=await Promise.all(values.map(async ([filename,value])=>{const content=text(value);return Object.freeze({filename,content,sha256:await digest(content)});}));
 return Object.freeze({name,front:'planner',agents:Object.freeze(['planner',...delegates]),roles:summarizeRoles(definition),files:Object.freeze(files),qualification:'locally-compiled-data-only-starter'});
}
// Inspect the exact closed portable-starter profile from local bytes.
// This is not a general publisher validator, inference, or a file upload.
export async function inspectPortableStarter(files){
 if(!Array.isArray(files)||files.length!==3||new Set(files.map(f=>f?.filename)).size!==3)reject();
 const map=new Map();
 for(const f of files){
  if(typeof f?.filename!=='string'||! /^(?:agent-manifest\.json|links\.json|[A-Za-z][A-Za-z0-9_]{0,59}\.network\.json)$/.test(f.filename)||typeof f.content!=='string'||new TextEncoder().encode(f.content).length>65536)reject();
  map.set(f.filename,f.content);
 }
 const parse=name=>{if(!map.has(name))reject();return parseUniqueJson(map.get(name),{maxChars:65536,maxDepth:24});};
 const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
 const m=parse('agent-manifest.json'),links=parse('links.json');
 if(!exact(m,['networks','llm_router','allowed_peers','peer_policy'])||!Array.isArray(m.networks)||m.networks.length!==1||!exact(m.llm_router,['available','mock','reason'])||m.llm_router.available!==false||m.llm_router.mock!==false||!Array.isArray(m.allowed_peers)||m.allowed_peers.length||!exact(m.peer_policy,['mode','deny_origins','note','verification'])||m.peer_policy.mode!=='closed'||!Array.isArray(m.peer_policy.deny_origins)||m.peer_policy.deny_origins.length||m.peer_policy.verification!=='unverified'||!exact(links,['version','networks'])||links.version!==1||!exact(links.networks,[]))reject();
 const n=m.networks[0];
 if(!exact(n,['name','front_man','hocon','description'])||typeof n.name!=='string'||!/^[A-Za-z][A-Za-z0-9_]{0,59}$/.test(n.name)||['constructor','prototype','__proto__'].includes(n.name)||n.front_man!=='planner'||n.hocon!=='./'+n.name+'.network.json'||typeof n.description!=='string'||!n.description.trim()||n.description.length>600)reject();
 const graph=parse(n.name+'.network.json');
 if(!exact(graph,['metadata','max_steps','tools'])||!exact(graph.metadata,['description'])||graph.metadata.description!==n.description||!Array.isArray(graph.tools)||graph.tools.length<2||graph.tools.length>3||graph.max_steps!==4)reject();
 const expected=graph.tools.length===3?['planner','specialist','critic']:['planner','specialist'];
 for(const [i,a] of graph.tools.entries()){
  if(!exact(a,['name','function','instructions','tools'])||a.name!==expected[i]||!Array.isArray(a.tools)||JSON.stringify(a.tools)!==JSON.stringify(i===0?expected.slice(1):[])||typeof a.instructions!=='string'||!a.instructions.trim()||a.instructions.length>4000||!exact(a.function,['description','parameters'])||typeof a.function.description!=='string'||!a.function.description.trim()||a.function.description.length>600)reject();
  const p=a.function.parameters;
  if(!exact(p,['type','properties','required','additionalProperties'])||p.type!=='object'||p.additionalProperties!==false||!Array.isArray(p.required)||p.required.length!==1||p.required[0]!=='request'||!exact(p.properties,['request'])||!exact(p.properties.request,['type','minLength','maxLength'])||p.properties.request.type!=='string'||p.properties.request.minLength!==1||p.properties.request.maxLength!==2000)reject();
 }
 compileNetwork(graph,{name:n.name,frontMan:n.front_man,limits:{maxDepth:2,maxSteps:4,maxAgents:3,maxModelCalls:8}});
 return Object.freeze({name:n.name,front:n.front_man,agents:Object.freeze(expected),description:n.description,roles:summarizeRoles(graph),files:Object.freeze(await Promise.all(files.map(async f=>Object.freeze({filename:f.filename,sha256:await digest(f.content)})))),qualification:'local-closed-starter-inspection-only'});
}
// Re-admit reviewed bytes at the execution boundary. No network load.
export async function loadComposedStarter(selection){
 if(!selection||!['generated','imported'].includes(selection.source)||!Array.isArray(selection.files))reject();
 const files=selection.files.map(f=>({filename:f.filename,content:f.content}));
 const inspected=await inspectPortableStarter(files);
 const pins=Object.fromEntries(inspected.files.map(f=>[f.filename,f.sha256]));
 if(!selection.digests||selection.digests.manifest!==pins['agent-manifest.json']||selection.digests.definition!==pins[inspected.name+'.network.json']||selection.digests.links!==pins['links.json'])throw Error('STUDIO_SELECTION_STALE');
 const definition=parseUniqueJson(files.find(f=>f.filename===inspected.name+'.network.json').content,{maxChars:65536,maxDepth:24});
 return {name:inspected.name,frontMan:inspected.front,definition,identity:Object.freeze({name:inspected.name,front:inspected.front,source:selection.source,digests:Object.freeze({manifest:selection.digests.manifest,definition:selection.digests.definition,links:selection.digests.links}),roles:inspected.agents})};
}
// Render the validated closed graph only. Text nodes are never interpreted as markup.
function renderTopology(target,roles){
 target.replaceChildren();
 if(!roles.length)return;
 const root=roles[0],make=(role,isFront)=>{
  const node=document.createElement('article');node.className='studio-role';node.dataset.role=role.name;
  const title=document.createElement('h4');title.textContent=(isFront?'✳ ':'◇ ')+role.name;
  const description=document.createElement('p');description.textContent=role.description;
  const instruction=document.createElement('details'),summary=document.createElement('summary'),body=document.createElement('p');
  summary.textContent='Public instructions';body.textContent=role.instructions;instruction.append(summary,body);
  node.append(title,description,instruction);return node;
 };
 target.append(make(root,true));
 const children=document.createElement('div');children.className='studio-branches';
 for(const name of root.delegates){const role=roles.find(r=>r.name===name);if(role){const branch=document.createElement('div'),edge=document.createElement('p');edge.className='studio-edge';edge.textContent='↓ delegates to '+name;branch.append(edge,make(role,false));children.append(branch);}}
 target.append(children);
}
export function mountStudio({onBusy=()=>false}={}){

 const $=id=>document.getElementById(id),form=$('studio-form'),status=$('studio-status'),preview=$('studio-preview'),buttons=[...form.querySelectorAll('[data-studio-file]')];
 let epoch=0,starter=null,inspectionEpoch=0,imported=null,selection=null,stale=false;
 const topology=$('studio-topology'),importTopology=$('studio-import-topology'),criticBrief=$('studio-critic-brief');
 const syncCritic=()=>{criticBrief.disabled=!$('studio-critic').checked;};$('studio-critic').addEventListener('change',syncCritic);syncCritic();
 const input=$('studio-import-files'),inspectStatus=$('studio-import-status'),inspectPreview=$('studio-import-preview');
 const selectGenerated=$('studio-use-generated'),selectImported=$('studio-use-imported'),defaultGraph=$('studio-use-default'),runStatus=$('studio-run-status');
 function updateSelection(){
  runStatus.textContent=stale?'Selected local network changed. Revalidate and select it again, or explicitly restore the published default.':selection?'Selected '+selection.source+' local network: '+selection.name+' · '+selection.roles.join(' → ')+' · Graph SHA-256: '+selection.digests.definition+' · BYOK only; default model for all roles; optional one separately inspected external leaf; no site or MCP tools.':'Default published consumer network selected.';
  defaultGraph.disabled=!selection&&!stale;
 }
 function invalidate(source){if(selection?.source===source){selection=null;stale=true;updateSelection();}}
 function choose(value,source){
  if(onBusy()||!value)return;
  const files=Object.freeze(value.files.map(f=>Object.freeze({filename:f.filename,content:f.content})));
  const pins=Object.fromEntries(value.files.map(f=>[f.filename,f.sha256]));
  selection=Object.freeze({name:value.name,source,roles:value.agents,files,digests:Object.freeze({manifest:pins['agent-manifest.json'],definition:pins[value.name+'.network.json'],links:pins['links.json']})});
  stale=false;updateSelection();
 }
 selectGenerated.addEventListener('click',()=>choose(starter,'generated'));
 selectImported.addEventListener('click',()=>choose(imported,'imported'));
 defaultGraph.addEventListener('click',()=>{if(onBusy())return;selection=null;stale=false;updateSelection();});
 updateSelection();
 input.addEventListener('change',()=>{inspectionEpoch++;imported=null;selectImported.disabled=true;invalidate('imported');inspectStatus.textContent='Inspect the selected files locally.';inspectPreview.textContent='';importTopology.replaceChildren();});
 $('studio-import-inspect').addEventListener('click',async()=>{
  if(onBusy())return;const selected=[...input.files],generation=++inspectionEpoch;imported=null;selectImported.disabled=true;invalidate('imported');inspectPreview.textContent='';importTopology.replaceChildren();
  try{
   if(selected.length!==3||selected.some(f=>f.size>65536))reject();
   const bytes=await Promise.all(selected.map(async f=>({filename:f.name,content:new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await f.arrayBuffer())})));const value=await inspectPortableStarter(bytes);
   if(generation!==inspectionEpoch)return;imported=Object.freeze({...value,files:Object.freeze(value.files.map(f=>Object.freeze({...f,content:bytes.find(b=>b.filename===f.filename).content})))});selectImported.disabled=false;renderTopology(importTopology,value.roles);inspectPreview.textContent=value.name+' · '+value.agents[0]+' → '+value.agents.slice(1).join(', ')+'\nPublic scope: '+value.description+'\n\n'+describeRoles(value.roles)+'\n\n'+value.files.map(f=>f.filename+'\nSHA-256: '+f.sha256).join('\n');inspectStatus.textContent='Compatible closed starter inspected locally. No network contact, inference or publication.';
  }catch{if(generation===inspectionEpoch)inspectStatus.textContent='Files refused. Select one compatible closed starter manifest, graph and empty links file (each at most 64 KiB).';}
 });
 const clear=()=>{epoch++;starter=null;selectGenerated.disabled=true;invalidate('generated');preview.textContent='';topology.replaceChildren();for(const b of buttons)b.disabled=true;status.textContent='Validate your edited public starter before downloading.';};
 form.addEventListener('input',clear);form.addEventListener('change',clear);
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(onBusy())return;clear();const generation=epoch;
  try{
   const value=await createPortableStarter({name:$('studio-name').value.trim(),scope:$('studio-scope').value,focus:$('studio-focus').value,includeCritic:$('studio-critic').checked,specialistBrief:$('studio-specialist-brief').value,criticBrief:criticBrief.disabled?'':criticBrief.value});
   if(generation!==epoch)return;starter=value;renderTopology(topology,value.roles);preview.textContent=value.agents[0]+' → '+value.agents.slice(1).join(', ')+'\n\n'+describeRoles(value.roles)+'\n\n'+value.files.map(f=>f.filename+'\nSHA-256: '+f.sha256).join('\n');
   for(const b of buttons)b.disabled=false;selectGenerated.disabled=false;status.textContent='Validated locally. No model calls or publication. Download the three files together into a new public folder after reviewing the instructions.';
  }catch{if(generation===epoch)status.textContent='Starter not valid. Use a simple network name and nonempty bounded public scope.';}
 });
 for(const b of buttons)b.addEventListener('click',()=>{
  if(onBusy()||!starter||b.disabled)return;
  const f=starter.files[Number(b.dataset.studioFile)];if(!f)return;
  const url=URL.createObjectURL(new Blob([f.content],{type:'application/json'})),a=document.createElement('a');
  a.href=url;a.download=f.filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
 return Object.freeze({forRun(){if(stale)throw Error('STUDIO_SELECTION_STALE');return selection;}});
}
