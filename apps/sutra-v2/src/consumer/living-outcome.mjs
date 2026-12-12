// Explicit local retention. Imported execution records are claims, not verified
// provenance. No inference, storage, network, credentials or automatic replay.
import {parseUniqueJson} from '../../../../packages/sutra-runtime/strict-json.js';
import {parseTaskBrief,formatTaskBrief} from './task-brief.mjs';
import {createExecutionRecord} from './execution-record.mjs';
const profile='sutra-living-outcome/v1',fail=()=>{throw Error('LIVING_OUTCOME_INVALID');};
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const text=(v,max)=>{if(typeof v!=='string'||v.length>max)fail();return v;};
const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))),b=>b.toString(16).padStart(2,'0')).join('');
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
function validateExecution(e){
 if(e===null)return null;
 if(!e||!e.counts||!Array.isArray(e.completedSpecialists)||!(e.publication||e.localComposition))fail();
 const m=e.publicMcpRead;
 const normalized=createExecutionRecord({mode:e.mode,graph:e.publication?{name:e.publication.network,front:e.publication.front,digests:e.publication.digests}:null,activity:{tools:e.counts.observedToolInvocations},result:{localComposition:e.localComposition?{...e.localComposition,name:e.localComposition.network}:null,boundRootGraphDigest:e.boundRootGraphDigest,agentCalls:e.counts.agentInvocations,modelCalls:e.counts.logicalModelCalls,completedPeerInvocations:e.completedSpecialists.map(p=>({name:p.network,front:p.front,origin:p.origin,digests:p.digests})),workspaceMetadata:e.publicWorkspaceRead,groundedDecision:e.exactLocalDecisionRead,mcpRead:m?{...m,reads:m.completedReads}:null}});
 if(JSON.stringify(canonical(e))!==JSON.stringify(canonical(normalized)))fail();
 return normalized;
}
function validate(v){
 if(!exact(v,['profile','revision','parentDigest','brief','question','modelAnswer','execution','notes'])||v.profile!==profile||!Number.isSafeInteger(v.revision)||v.revision<1||v.revision>1000||!(v.revision===1?v.parentDigest===null:typeof v.parentDigest==='string'&&/^[a-f0-9]{64}$/.test(v.parentDigest)))fail();
 const brief=v.brief===null?null:parseTaskBrief(JSON.stringify(v.brief)),question=v.question===null?null:text(v.question,1000),modelAnswer=v.modelAnswer===null?null:text(v.modelAnswer,16000),execution=validateExecution(v.execution),notes=text(v.notes,2000);
 if(brief&&question!==null&&formatTaskBrief(brief)!==question||!execution&&modelAnswer!==null||!execution&&!brief)fail();
 return {profile,revision:v.revision,parentDigest:v.parentDigest,brief,question,modelAnswer,execution,notes};
}
export function createLivingOutcome({brief=null,question=null,modelAnswer=null,execution=null}={}){
 return validate({profile,revision:1,parentDigest:null,brief,question,modelAnswer,execution,notes:''});
}
export function parseLivingOutcome(raw){
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>262144)fail();
 return validate(parseUniqueJson(raw,{maxChars:262144,maxDepth:24}));
}
export async function reviseLivingOutcome(previous,notes){
 const v=validate(previous);return validate({...v,revision:v.revision+1,parentDigest:await digest(v),notes});
}
// Compare normalized content, not arbitrary file formatting. This verifies
// adjacency and unchanged historical fields, not signatures or factual truth.
export async function compareOutcomeRevisions(parent,child){
 const a=validate(parent),b=validate(child);
 const parentDigest=await digest(a);
 const adjacent=b.revision===a.revision+1;
 const parentMatches=b.parentDigest===parentDigest;
 const changedFields=['brief','question','modelAnswer','execution','notes'].filter(k=>JSON.stringify(canonical(a[k]))!==JSON.stringify(canonical(b[k])));
 return Object.freeze({parentRevision:a.revision,childRevision:b.revision,parentDigest,adjacent,parentMatches,notesOnly:changedFields.every(k=>k==='notes'),changedFields:Object.freeze(changedFields),validNotesRevision:adjacent&&parentMatches&&changedFields.every(k=>k==='notes')});
}
export function mountLivingOutcome({onBusy=()=>false,getCompleted,onUse,onEditBrief}={}){
 const $=id=>document.getElementById(id),status=$('outcome-status'),preview=$('outcome-preview'),notes=$('outcome-notes'),download=$('outcome-download'),revise=$('outcome-revise'),use=$('outcome-use'),file=$('outcome-file');let current=null,imported=false,epoch=0,comparisonEpoch=0;
 const parentFile=$('outcome-parent-file'),compare=$('outcome-compare'),comparison=$('outcome-comparison'),editBrief=$('outcome-edit-brief');
 const resetComparison=()=>{comparisonEpoch++;comparison.textContent='';compare.disabled=!current||parentFile.files.length!==1;};
 parentFile.addEventListener('change',resetComparison);
 const clear=()=>{epoch++;current=null;imported=false;notes.value='';preview.textContent='';download.disabled=true;revise.disabled=true;use.disabled=true;editBrief.disabled=true;parentFile.value='';resetComparison();};
 const publish=(value,message)=>{epoch++;current=value;notes.value=value.notes;
  preview.textContent='Revision '+value.revision+' · '+(imported?'unverified imported history':'local record')+'\n'+(value.execution?'Historical execution metadata (unsigned): '+value.execution.counts.logicalModelCalls+' logical model calls · '+value.execution.completedSpecialists.length+' completed external specialists'+(value.execution.boundRootGraphDigest?'\nBound root graph JSON SHA-256: '+value.execution.boundRootGraphDigest:''):'No model execution')+'\n'+(value.brief?'Human-authored brief:\n'+formatTaskBrief(value.brief)+'\n':'')+(value.question?'Submitted question:\n'+value.question+'\n':'')+(value.modelAnswer?'Unverified model-generated answer:\n'+value.modelAnswer+'\n':'')+(value.notes?'Human notes:\n'+value.notes+'\n':'')+(value.parentDigest?'Parent content digest: '+value.parentDigest+' (lineage claim; parent not automatically verified)':'')+(value.execution?'\n\nFull retained execution metadata:\n'+JSON.stringify(value.execution,null,2):'');
  status.textContent=message;download.disabled=false;revise.disabled=true;use.disabled=!(value.question||value.brief);editBrief.disabled=!value.brief;resetComparison();
 };
 function prepareLocal(brief,{allowCurrentRun=false}={}){if(onBusy()&&!allowCurrentRun)return;clear();try{publish(createLivingOutcome({brief}),'Local outcome prepared. No model execution.');}catch{status.textContent='Outcome could not be prepared.';}}
 $('outcome-capture').addEventListener('click',()=>{if(onBusy())return;const task=getCompleted?.();if(!task)return;clear();try{const keep=$('outcome-keep-question').checked;publish(createLivingOutcome({brief:keep?task.brief:null,question:keep?task.question:null,modelAnswer:$('outcome-keep-answer').checked?task.answer:null,execution:task.record}),'Prepared from completed task. Review before downloading.');}catch{status.textContent='Outcome could not be prepared within the supported limits.';}});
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
 download.addEventListener('click',()=>{if(onBusy()||!current||download.disabled)return;const url=URL.createObjectURL(new Blob([JSON.stringify(current,null,2)+'\n'],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='sutra-living-outcome.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 return Object.freeze({prepareLocal});
}
