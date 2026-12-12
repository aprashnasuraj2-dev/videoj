// Browser UI adapter for the shared V3 workspace SDK.
import {createTaskBrief,formatTaskBrief,parseTaskBrief} from '../../../../packages/sutra-workspace/task-brief.mjs';
export {createTaskBrief,formatTaskBrief,parseTaskBrief};
const fields=Object.freeze({goal:300,facts:150,constraints:220,outcome:220});
const fail=()=>{throw Error('TASK_BRIEF_INPUT');};
export function mountTaskBrief({onBusy=()=>false,onUse,onRetain}={}){
 const $=id=>document.getElementById(id),form=$('task-brief-form'),preview=$('brief-preview'),status=$('brief-status'),file=$('brief-import'),download=$('brief-export'),use=$('brief-use'),retain=$('brief-retain');
 let current=null,epoch=0;
 const invalidate=message=>{epoch++;current=null;preview.textContent='';status.textContent=message;download.disabled=true;use.disabled=true;retain.disabled=true;};
 const publish=(brief,message)=>{const text=formatTaskBrief(brief);current=brief;preview.textContent=text;status.textContent=message;download.disabled=false;use.disabled=false;retain.disabled=false;};
 form.addEventListener('input',()=>invalidate('Edited. Prepare the brief again.'));
 file.addEventListener('change',()=>invalidate('Open the selected file to review it locally.'));
 form.addEventListener('submit',e=>{e.preventDefault();if(onBusy())return;invalidate('Preparing brief.');try{publish(createTaskBrief(Object.fromEntries(new FormData(form))),'Prepared locally. Nothing submitted.');}catch{status.textContent='Enter a valid goal and outcome within the field limits.';}});
 $('brief-clear').addEventListener('click',()=>{if(onBusy())return;form.reset();file.value='';invalidate('Brief cleared. Any text previously copied to the question is unchanged.');});
 $('brief-open').addEventListener('click',async()=>{if(onBusy())return;invalidate('Reading local file.');const generation=epoch;try{const f=file.files[0];if(file.files.length!==1||!f||f.size>16384)fail();const b=parseTaskBrief(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));if(generation!==epoch||onBusy())return;for(const k of Object.keys(fields))form.elements.namedItem(k).value=b[k];publish(b,'Loaded locally. Nothing submitted.');}catch{if(generation===epoch)status.textContent='File refused. Select a valid SUTRA task brief (at most 16 KiB).';}});
 use.addEventListener('click',()=>{if(!onBusy()&&current&&typeof onUse==='function')onUse(formatTaskBrief(current),current);});
 retain.addEventListener('click',()=>{if(!onBusy()&&current&&typeof onRetain==='function')onRetain(current);});
 download.addEventListener('click',()=>{if(onBusy()||!current)return;const url=URL.createObjectURL(new Blob([JSON.stringify(current,null,2)+'\n'],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='sutra-task-brief.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 return Object.freeze({editFromOutcome(brief){if(onBusy())return;const b=parseTaskBrief(JSON.stringify(brief));file.value='';invalidate('Editing a copy of retained brief. Historical outcome unchanged.');for(const k of Object.keys(fields))form.elements.namedItem(k).value=b[k];}});
}
