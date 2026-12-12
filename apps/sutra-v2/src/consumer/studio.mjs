// Browser UI adapter for the shared V3 workspace SDK.
import {createPortableStarter,inspectPortableStarter,loadComposedStarter} from '../../../../packages/sutra-workspace/studio.mjs';
export {createPortableStarter,inspectPortableStarter,loadComposedStarter};
const describeRoles=roles=>roles.map(a=>a.name+' · '+a.description+'\nDelegates: '+(a.delegates.join(', ')||'none')+'\nPublic instructions: '+a.instructions).join('\n\n');
const reject=()=>{throw Error('STUDIO_INPUT');};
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
