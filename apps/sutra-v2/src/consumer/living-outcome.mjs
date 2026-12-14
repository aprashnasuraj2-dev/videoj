// Browser UI adapter for the shared V3 workspace SDK.
import {createLivingOutcome,parseLivingOutcome,reviseLivingOutcome,compareOutcomeRevisions,compareOutcomeDependencies,planOutcomeRefresh} from '../../../../packages/sutra-workspace/living-outcome.mjs';
export {createLivingOutcome,parseLivingOutcome,reviseLivingOutcome,compareOutcomeRevisions,createOutcomeDependencies,compareOutcomeDependencies,planOutcomeRefresh} from '../../../../packages/sutra-workspace/living-outcome.mjs';
const fail=()=>{throw Error('LIVING_OUTCOME_INVALID');};
import {formatTaskBrief} from './task-brief.mjs';
export function mountLivingOutcome({onBusy=()=>false,getCompleted,onUse,onEditBrief}={}){
 const $=id=>document.getElementById(id),status=$('outcome-status'),preview=$('outcome-preview'),notes=$('outcome-notes'),download=$('outcome-download'),revise=$('outcome-revise'),use=$('outcome-use'),file=$('outcome-file');let current=null,imported=false,epoch=0,comparisonEpoch=0;
 const parentFile=$('outcome-parent-file'),compare=$('outcome-compare'),comparison=$('outcome-comparison'),editBrief=$('outcome-edit-brief'),refreshCheck=$('outcome-refresh-check'),refreshResult=$('outcome-refresh-result');
 const resetComparison=()=>{comparisonEpoch++;comparison.textContent='';refreshResult.textContent='';compare.disabled=!current||parentFile.files.length!==1;refreshCheck.disabled=!current;};
 parentFile.addEventListener('change',resetComparison);
 const clear=()=>{epoch++;current=null;imported=false;notes.value='';preview.textContent='';download.disabled=true;revise.disabled=true;use.disabled=true;editBrief.disabled=true;parentFile.value='';resetComparison();};
 const publish=(value,message)=>{epoch++;current=value;notes.value=value.notes;
  preview.textContent='Revision '+value.revision+' · '+(imported?'unverified imported history':'local record')+'\n'+((value.dependencies?.length??0)+' recorded external refresh dependenc'+((value.dependencies?.length??0)===1?'y':'ies')+' (digests only; no tool arguments)\n')+(value.execution?'Historical execution metadata (unsigned): '+value.execution.counts.logicalModelCalls+' logical model calls · '+value.execution.completedSpecialists.length+' completed external specialists'+(value.execution.boundRootGraphDigest?'\nBound root graph JSON SHA-256: '+value.execution.boundRootGraphDigest:''):'No model execution')+'\n'+(value.brief?'Human-authored brief:\n'+formatTaskBrief(value.brief)+'\n':'')+(value.question?'Submitted question:\n'+value.question+'\n':'')+(value.modelAnswer?'Unverified model-generated answer:\n'+value.modelAnswer+'\n':'')+(value.notes?'Human notes:\n'+value.notes+'\n':'')+(value.parentDigest?'Parent content digest: '+value.parentDigest+' (lineage claim; parent not automatically verified)':'')+(value.execution?'\n\nFull retained execution metadata:\n'+JSON.stringify(value.execution,null,2):'');
  status.textContent=message;download.disabled=false;revise.disabled=true;use.disabled=!(value.question||value.brief);editBrief.disabled=!value.brief;resetComparison();
 };
 function prepareLocal(brief,{allowCurrentRun=false}={}){if(onBusy()&&!allowCurrentRun)return;clear();try{publish(createLivingOutcome({brief}),'Local outcome prepared. No model execution.');}catch{status.textContent='Outcome could not be prepared.';}}
 $('outcome-capture').addEventListener('click',()=>{if(onBusy())return;const task=getCompleted?.();if(!task)return;clear();try{const keep=$('outcome-keep-question').checked;publish(createLivingOutcome({brief:keep?task.brief:null,question:keep?task.question:null,modelAnswer:$('outcome-keep-answer').checked?task.answer:null,execution:task.record,dependencies:task.dependencies??[]}),'Prepared from completed task. Review before downloading.');}catch{status.textContent='Outcome could not be prepared within the supported limits.';}});
 notes.addEventListener('input',()=>{epoch++;download.disabled=true;revise.disabled=!current||notes.value===current.notes;if(current&&notes.value===current.notes)download.disabled=false;status.textContent='Notes edited. Commit a revision before downloading.';});
 revise.addEventListener('click',async()=>{if(onBusy()||!current||revise.disabled)return;const generation=++epoch;revise.disabled=true;try{const v=await reviseLivingOutcome(current,notes.value);if(generation!==epoch)return;publish(v,'Revision '+v.revision+' prepared locally. No inference.');}catch{if(generation===epoch){status.textContent='Revision refused.';revise.disabled=false;}}});
 $('outcome-clear').addEventListener('click',()=>{if(onBusy())return;clear();file.value='';$('outcome-keep-question').checked=false;$('outcome-keep-answer').checked=false;status.textContent='Local outcome discarded.';});
 file.addEventListener('change',()=>{clear();status.textContent='Inspect selected file locally.';});
 $('outcome-open').addEventListener('click',async()=>{if(onBusy())return;clear();const generation=epoch;try{const f=file.files[0];if(file.files.length!==1||!f||f.size>262144)fail();const v=parseLivingOutcome(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));if(generation!==epoch||onBusy())return;imported=true;publish(v,'Imported locally. Historical claims are unverified.');}catch{if(generation===epoch)status.textContent='File refused. Select a supported outcome JSON file.';}});
 use.addEventListener('click',()=>{if(!onBusy()&&current&&!use.disabled)onUse?.(current.question??formatTaskBrief(current.brief),current.brief);});
 editBrief.addEventListener('click',()=>{if(!onBusy()&&current?.brief&&!editBrief.disabled)onEditBrief?.(current.brief);});
 compare.addEventListener('click',async()=>{
  if(onBusy()||!current||compare.disabled)return;const generation=++comparisonEpoch,child=current;comparison.textContent='Checking retained revision…';compare.disabled=true;
  try{
   const f=parentFile.files[0];if(parentFile.files.length!==1||!f||f.size>262144)fail();
   const p=parseLivingOutcome(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));
   const c=await compareOutcomeRevisions(p,child);if(generation!==comparisonEpoch)return;
   comparison.textContent=(c.validNotesRevision?'Matching adjacent notes revision.':'Not a matching adjacent notes revision.')+' Parent revision '+c.parentRevision+' → retained revision '+c.childRevision+'. Parent content digest '+(c.parentMatches?'matches':'does not match')+'. Changed fields: '+(c.changedFields.join(', ')||'none')+'. This compares committed content only; it does not authenticate the author or verify model output.';
  }catch{if(generation===comparisonEpoch)comparison.textContent='Parent file refused.';}
  finally{if(generation===comparisonEpoch)compare.disabled=!current||parentFile.files.length!==1;}
 });
 refreshCheck.addEventListener('click',()=>{
  if(onBusy()||!current)return;const task=getCompleted?.();if(!task){refreshResult.textContent='Run the retained task again with the intended source, then compare its observed source digests here.';return;}
  try{const c=compareOutcomeDependencies(current.dependencies??[],task.dependencies??[]),plan=planOutcomeRefresh(current.dependencies??[],task.dependencies??[]);refreshResult.textContent=c.needsReview?('Source change detected: '+c.changed.length+' changed, '+c.missing.length+' missing, '+c.added.length+' added. No claim-level dependency binding is retained here, so the retained answer requires review. It is not automatically recalculated or overwritten.'):('No dependency digest changed in the latest completed task. This does not prove the source content is true.');if(c.needsReview&&!plan.fullAnswerReview)throw Error('LIVING_OUTCOME_REFRESH_SCOPE');}catch{refreshResult.textContent='Latest task dependencies could not be compared safely.';}
 });
 download.addEventListener('click',()=>{if(onBusy()||!current||download.disabled)return;const url=URL.createObjectURL(new Blob([JSON.stringify(current,null,2)+'\n'],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='sutra-living-outcome.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 return Object.freeze({prepareLocal});
}
