import {parseWorkflow,serializeWorkflow} from '../../public/agents/workflow-kit.mjs';
import {rankDirectoryCapabilities} from './peer.mjs';
export function searchCatalog(entries,query,filter='all'){
 const eligible=entries.filter(x=>filter==='all'||x.status===filter);
 if(!query.trim())return eligible;
 const ranked=rankDirectoryCapabilities(query,eligible.map(x=>({name:x.title,description:[...x.tags,...x.networks.map(n=>n.description??n.name)].join(' '),entry:x})));
 return ranked.map(x=>x.network.entry);
}
export function mountOpenWeb({selector,onBusy,getQuestion}){
 const $=id=>document.getElementById(id);let entries=[],shown=12,loaded=false,busy=false;
 function render(){
  const results=searchCatalog(entries,$('agent-directory-search').value,$('agent-directory-filter').value);
  $('agent-directory-results').replaceChildren();
  for(const x of results.slice(0,shown)){
   const li=document.createElement('li'),title=document.createElement('strong'),meta=document.createElement('p');
   title.textContent=x.title;meta.className='muted';meta.textContent=x.status.replaceAll('-',' ')+' · '+x.site+' · '+x.tags.join(', ');li.append(title,meta);
   for(const n of x.networks.filter(n=>n.status==='graph-checked'||n.status==='manifest-checked').slice(0,3)){
    const b=document.createElement('button');b.type='button';b.className='chip';b.textContent='Inspect '+n.name+(n.scriptedCheck==='scripted-completed'?' · scripted check passed':'');b.addEventListener('click',()=>selector.choose(n.peerUrl));li.append(b);
   }
   $('agent-directory-results').append(li);
  }
  $('agent-directory-more').disabled=shown>=results.length;
  if(!results.length&&loaded){const li=document.createElement('li');li.textContent='No matching declarations. Try a shorter search.';$('agent-directory-results').append(li);}
 }
 async function load(){
  if(loaded||busy)return;busy=true;
  try{const response=await fetch('/agents/sutra-directory.json',{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)});if(!response.ok)throw Error();const raw=await response.text();if(raw.length>400000)throw Error();const catalog=JSON.parse(raw);if(catalog.profile!=='sutra-directory/v1'||!Array.isArray(catalog.entries)||catalog.entries.length>100)throw Error();entries=catalog.entries;loaded=true;const graphs=entries.filter(x=>x.status==='graph-checked').length;$('agent-directory-summary').textContent=entries.length+' listings · '+graphs+' sites with compatible graph(s), '+entries.filter(x=>x.networks.some(n=>n.scriptedCheck==='scripted-completed')).length+' scripted runtime checks passed at '+catalog.checkedAt.slice(0,10)+' · metadata audit only.';render();}
  catch{$('agent-directory-summary').textContent='Directory snapshot unavailable. You can still inspect an exact manifest or network URL.';}
  finally{busy=false;}
 }
 $('agent-explorer').addEventListener('toggle',()=>{if($('agent-explorer').open)void load();});
 for(const id of ['agent-directory-search','agent-directory-filter'])$(id).addEventListener('input',()=>{shown=12;render();});
 $('agent-directory-more').addEventListener('click',()=>{shown+=12;render();});
 $('agent-directory-match').addEventListener('click',()=>{$('agent-directory-search').value=getQuestion().slice(0,1000);shown=12;render();});
 async function prepare(nodes){
  if(onBusy()||busy||!nodes.length)return;
  busy=true;
  try{await selector.restoreTeam(nodes.map(n=>({peerUrl:n.peerUrl,...n.digests})));$('peer-panel').open=true;$('agent-directory-summary').textContent='Pinned '+nodes.length+' compatible specialist(s). Review the selected team and approve live contacts again at run time.';}
  catch(e){$('agent-directory-summary').textContent='Team preparation stopped: '+(/^[A-Z_]+$/.test(e.code??e.message)?e.code??e.message:'UNAVAILABLE')+'. Inspect changed publications individually before exporting a new recipe.';}
  finally{busy=false;}
 }
 $('agent-directory-prepare').addEventListener('click',()=>{
  const question=getQuestion().trim()||$('agent-directory-search').value.trim();if(!question){$('agent-directory-summary').textContent='Enter a question or capability search first.';return;}
  const seen=new Set(),nodes=[];
  for(const x of searchCatalog(entries,question,'graph-checked')){
   const n=rankDirectoryCapabilities(question,x.networks.filter(n=>n.status==='graph-checked'))[0]?.network??x.networks.find(n=>n.status==='graph-checked');
   if(!n)continue;const o=new URL(n.peerUrl).origin;if(seen.has(o))continue;seen.add(o);nodes.push(n);if(nodes.length===3)break;
  }
  if(nodes.length)void prepare(nodes);else $('agent-directory-summary').textContent='No compatible matching graphs were found in the audit.';
 });
 $('agent-directory-opportunities').addEventListener('click',()=>{
  const urls=['https://deadline-desk-agent.pages.dev/deadline_desk','https://grantmesh-hub.pages.dev/grantmesh_hub','https://agenticsystemcore.com/desk/brief_desk'];
  const nodes=urls.map(url=>entries.flatMap(x=>x.networks).find(n=>n.peerUrl===url&&n.status==='graph-checked'));
  if(nodes.every(Boolean))void prepare(nodes);else $('agent-directory-summary').textContent='Opportunity team is not available in this snapshot. Inspect exact URLs individually.';
 });
 const status=msg=>$('portable-status').textContent=msg;
 $('portable-export').addEventListener('click',()=>{try{if(onBusy())return;const selected=selector.forRun();if(!selected)throw Error('PEER_REQUIRED');$('portable-recipe').value=serializeWorkflow(selected.selection);status('Public team recipe prepared.');}catch(e){status('Export stopped: '+e.message);}});
 $('portable-import').addEventListener('click',async()=>{if(onBusy()||$('portable-import').disabled)return;try{const recipe=parseWorkflow($('portable-recipe').value);$('portable-import').disabled=true;status('Inspecting each exact publication. Approve each contact.');await selector.restoreTeam(recipe.peers);status('Restored '+recipe.peers.length+' pinned specialists. No inference run.');}catch(e){status('Restore stopped: '+(/^[A-Z_]+$/.test(e.code??e.message)?e.code??e.message:'UNAVAILABLE'));}finally{$('portable-import').disabled=false;}});
 $('portable-download').addEventListener('click',()=>{try{const recipe=parseWorkflow($('portable-recipe').value);const url=URL.createObjectURL(new Blob([JSON.stringify(recipe,null,2)+'\n'],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='sutra-team.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch{status('Export or paste a valid recipe first.');}});
}
