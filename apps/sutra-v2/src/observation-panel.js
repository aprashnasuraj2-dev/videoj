import {createObservationHostClient} from './observation-host.js';
import {casePin} from '../../../packages/sutra-knowledge/pinned-investigation.js';
export function installObservationPanel({parent,readContext,isCurrent,stageReceipt}){
 const host=createObservationHostClient(),section=document.createElement('section');section.id='review-observation-host';
 const title=document.createElement('h4');title.textContent='Optional signed observation';section.append(title);
 const note=document.createElement('p');note.textContent='A trusted local host must enroll the signer and exact action route. Preview discloses only the displayed action, source and random challenge. A signature verifies signer and bytes; calibration, applicability, independence and truth remain unknown.';section.append(note);
 const status=document.createElement('p');status.id='review-observation-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.dataset.state=host?'idle':'unavailable';status.textContent=host?'No observation requested.':'No observation host enrolled. Manual receipt entry remains available.';section.append(status);
 const pre=document.createElement('pre');pre.id='review-observation-preview';section.append(pre);
 const approve=document.createElement('input');approve.id='review-observation-approve';approve.type='checkbox';approve.disabled=true;
 const label=document.createElement('label');label.append(approve,document.createTextNode(' I approve this exact one-use contact and disclosure.'));section.append(label);
 const buttons={};for(const [id,text] of [['prepare','Preview next signed observation'],['execute','Contact approved observation route'],['cancel','Cancel / revoke observation'],['export','Export signed receipt and admitted path'],['pin','Save signed receipt export digest']]){const b=document.createElement('button');b.type='button';b.id='review-observation-'+id;b.textContent=text;b.disabled=true;buttons[id]=b;section.append(b);}parent.append(section);
 let epoch=0,busy=false,prepared=null,receipt=null,exported=null,scope=null;
 const state=(name,message)=>{status.dataset.state=name;status.textContent=message;};
 function controls(){buttons.prepare.disabled=!host||busy;buttons.execute.disabled=busy||!prepared||!approve.checked;buttons.cancel.disabled=!host||!busy&&!prepared;buttons.export.disabled=buttons.pin.disabled=!exported;approve.disabled=busy||!prepared;}
 function invalidate(message='Observation preview withdrawn. Create a fresh preview before another contact.'){
  epoch++;prepared=null;receipt=null;exported=null;scope=null;approve.checked=false;pre.textContent='';
  if(host)void host.cancel().catch(()=>{});state(host?'idle':'unavailable',host?message:'No observation host enrolled. Manual receipt entry remains available.');controls();
 }
 approve.onchange=controls;
 buttons.prepare.onclick=async()=>{
  if(!host||busy)return;invalidate();busy=true;controls();const ticket=epoch;
  try{
   const context=await readContext();if(ticket!==epoch)return;scope=context;
   const p=await host.prepare(context);if(ticket!==epoch||!await isCurrent(context))return;
   prepared=p;pre.textContent=JSON.stringify(p.plan,null,2)+'\nPlan digest: '+p.planPin;
   state('previewed','Exact destination, action, source and challenge displayed. No observation contact made.');
  }catch{if(ticket===epoch)state('refused','Observation preview refused. No observation result admitted.');}
  finally{busy=false;controls();}
 };
 buttons.execute.onclick=async()=>{
  if(!host||busy||!prepared||!approve.checked)return;
  const ticket=epoch,p=prepared,c=scope;prepared=null;approve.checked=false;busy=true;controls();state('running','Approved observation attempt in progress. Cancel revokes publication; a contacted upstream may still have received the request.');
  try{
   if(!await isCurrent(c))throw Error('STALE');const result=await host.execute(p.planPin);
   if(ticket!==epoch||!await isCurrent(c))return;
   if(result.status!=='OBSERVED'){state(result.status==='OUTCOME_UNKNOWN'?'unknown':'stopped',result.status==='OUTCOME_UNKNOWN'?'Observation outcome unknown. No label admitted and no automatic retry.':'Stopped before observation contact. Create a fresh preview to try again.');return;}
   receipt=result.receipt;stageReceipt(receipt);
   state('verified','Signer, challenge and exact bytes independently verified in this browser. Label staged for explicit receipt admission; current evidence unchanged.');
  }catch{if(ticket===epoch)state('unknown','Observation was refused or its outcome is unknown. No label admitted. Verify retained state before a fresh attempt.');}
  finally{busy=false;controls();}
 };
 buttons.cancel.onclick=()=>{invalidate('Observation stopped or revoked. If contact started, its outcome is unknown. No late result is admitted and no automatic retry occurs.');state('cancelled','Observation stopped or revoked; any contacted upstream outcome remains unknown.');};
 const download=(text,name,type)=>{const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),0);};
 buttons.export.onclick=()=>{if(exported)download(exported.text,'sutra-authenticated-workspace-path.json','application/json');};buttons.pin.onclick=()=>{if(exported)download(exported.pin+'\n','sutra-authenticated-workspace-path.sha256','text/plain');};
 controls();
 return Object.freeze({invalidate,async admitted(manual){
  if(!receipt)return;const ticket=epoch,r=receipt,b=r.body,rows=JSON.parse(manual.input.receiptsText).receipts,last=rows.at(-1);
  if(!last||['actionId','sourceId','sourceText','sourcePin','outcome','start','end'].some(k=>last[k]!==b[k])){invalidate('Edited label admitted as caller-declared text; no signer provenance carried.');return;}
  const text=JSON.stringify({schema:'sutra-authenticated-workspace-path/v1',receipt:r,manualPathText:manual.text,manualPathPin:manual.pin,authority:'NONE'}),pin=await casePin(text);
  if(ticket!==epoch||receipt!==r)return;exported={text,pin};state('admitted','Signed label explicitly admitted to the declared path. Retain receipt export and digest separately. Measurement calibration, truth and external decision authority remain unknown.');controls();
 }});
}
