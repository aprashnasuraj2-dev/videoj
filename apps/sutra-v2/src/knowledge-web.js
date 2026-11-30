import {createConsentInspector} from '../../../packages/sutra-consent/index.js';
import {loadKnowledgeLink,loadPinnedKnowledgeResource} from '../../../packages/sutra-knowledge/knowledge-link.js';
import {replayPortableKnowledge,challengePortableKnowledge,previewPortableRevision,forkPortableKnowledge,PORTABLE_INVESTIGATION_PROFILE} from '../../../packages/sutra-knowledge/portable-knowledge-operation.js';

const by=id=>document.getElementById(id);
const dialog=by('knowledge-consent');
let pendingDecision=null,current=null,busy=false,localFork=null;
const localInspector=createConsentInspector({decide:()=>({decision:'allow',scope:'once'})});
const externalInspector=createConsentInspector({decide:contact=>new Promise(resolve=>{
 if(pendingDecision)pendingDecision({decision:'deny',scope:'once'});
 pendingDecision=resolve;
 by('knowledge-consent-purpose').textContent=contact.purpose;
 by('knowledge-consent-url').textContent=contact.resource??contact.origin;
 by('knowledge-consent-fields').textContent='Public fields: '+contact.disclosure.join(', ')+'. No model key or private workspace field is included.';
 dialog.showModal();
})});
function finishDecision(decision){
 if(!pendingDecision)return;
 const resolve=pendingDecision;pendingDecision=null;
 if(dialog.open)dialog.close();resolve({decision,scope:'once'});
}
by('knowledge-consent-allow').onclick=()=>finishDecision('allow');
by('knowledge-consent-deny').onclick=()=>finishDecision('deny');
dialog.addEventListener('cancel',e=>{e.preventDefault();finishDecision('deny');});

const actionIds=['knowledge-investigation-verify','knowledge-replay','knowledge-challenge','knowledge-revision','knowledge-fork'];
function supports(id){
 if(!current)return false;
 const ops=new Set(current.link.operations);
 if(id==='knowledge-investigation-verify')return true;
 if(id==='knowledge-replay')return ops.has('replay');
 if(id==='knowledge-challenge')return ops.has('challenge');
 if(id==='knowledge-revision')return ops.has('propose_revision')&&!!current.link.revision;
 if(id==='knowledge-fork')return ops.has('fork');
 return true;
}
function setBusy(value){
 busy=value;
 by('knowledge-fork-export').disabled=value||!localFork;
 for(const id of ['knowledge-load-finance','knowledge-load-engineering','knowledge-load-external',...actionIds]){
  const el=by(id);if(el)el.disabled=value||(actionIds.includes(id)&&!supports(id));
 }
}
function state(kind,message){by('knowledge-status').dataset.state=kind;by('knowledge-web').dataset.state=kind;by('knowledge-status').textContent=message;}
function operation(value){by('knowledge-operation-result').textContent=typeof value==='string'?value:JSON.stringify(value,null,2);}
function card(dep,index){
 const article=document.createElement('article');article.className='knowledge-evidence-card';article.dataset.lineage=dep.lineage;
 const head=document.createElement('div'),title=document.createElement('strong'),badge=document.createElement('span');
 title.textContent=dep.meaning;badge.textContent=dep.lineage;head.append(title,badge);
 const scope=document.createElement('p');scope.textContent=dep.scope;
 const digest=document.createElement('code');digest.textContent=dep.digest;
 const button=document.createElement('button');button.type='button';button.className='secondary';button.textContent='Verify exact snapshot';button.dataset.index=String(index);
 button.addEventListener('click',()=>verifyDependency(index,button));
 article.append(head,scope,digest,button);return article;
}
function render(loaded){
 localFork=null;current=loaded;const link=loaded.link,u=new URL(loaded.resource);
 by('knowledge-investigation-verify').textContent='Verify investigation bytes';delete by('knowledge-investigation-verify').dataset.state;
 by('knowledge-claim-label').textContent=link.claim.label;
 by('knowledge-claim-state').textContent=link.claim.status;by('knowledge-claim-state').dataset.state=link.claim.status;
 by('knowledge-origin').textContent=u.origin;by('knowledge-digest').textContent=loaded.resourceDigest;
 by('knowledge-evidence').replaceChildren(...link.dependsOn.map(card));
 const unresolved=link.unresolved.map(x=>{const li=document.createElement('li'),strong=document.createElement('strong'),span=document.createElement('span');strong.textContent=x.kind;span.textContent=x.label;li.append(strong,span);return li;});
 by('knowledge-unresolved').replaceChildren(...unresolved);
 by('knowledge-next').textContent=link.unresolved.length?'Challenge next: '+link.unresolved[0].label:'No unresolved obligation is declared by this descriptor.';
 by('knowledge-operations').textContent=link.operations.join(' · ');
 by('knowledge-proof').textContent='Descriptor '+link.id+' is data-only. Exact resource digest: '+loaded.resourceDigest+'.'+(link.revision?' Pinned revision candidate: '+link.revision.label+'.':'');
 by('knowledge-fork-result').textContent='No local fork prepared.';
 operation('No operation executed.');
 state('loaded','Portable knowledge link loaded. Claims remain conditional until their declared evidence and semantics are reviewed.');
 setBusy(false);
}
async function load(url,external){
 if(busy)return;localFork=null;setBusy(true);current=null;operation('No operation executed.');state('loading','Loading exact knowledge descriptor…');
 try{
  const absolute=new URL(url,location.href).href;
  const loaded=await loadKnowledgeLink({url:absolute,inspector:external?externalInspector:localInspector});
  render(loaded);
 }catch(error){current=null;setBusy(false);state('refused','Knowledge link refused: '+(error?.code??error?.message??'invalid or denied resource')+'.');}
}
by('knowledge-load-finance').onclick=()=>load('./knowledge/cash-flow.knowledge.json',false);
by('knowledge-load-engineering').onclick=()=>load('./knowledge/route-resilience.knowledge.json',false);
by('knowledge-load-external').onclick=()=>{
 const value=by('knowledge-url').value.trim();if(!value){state('refused','Enter one exact HTTPS knowledge-link URL.');return;}load(value,true);
};
function inspectorFor(url){return new URL(url).origin===location.origin?localInspector:externalInspector;}
async function pinned(spec,label,{button=null}={}){
 if(!current||busy)return null;setBusy(true);if(button)button.setAttribute('aria-busy','true');state('loading','Loading exact pinned '+label+'…');
 try{return await loadPinnedKnowledgeResource({url:spec.url,expectedDigest:spec.digest,inspector:inspectorFor(spec.url)});}
 catch(error){if(button)button.dataset.state='refused';state('refused','Linked '+label+' refused: '+(error?.code??error?.message??'pin/contact failure')+'.');return null;}
 finally{if(button)button.removeAttribute('aria-busy');setBusy(false);}
}
async function verifyPinned(url,digest,button,label){
 const result=await pinned({url,digest},label,{button});if(!result)return null;
 button.dataset.state='verified';button.textContent='Verified exact bytes';
 state('verified','Exact '+label+' bytes match the published SHA-256 pin. This verifies byte integrity only, not empirical truth or publisher identity.');
 return result;
}
async function verifyDependency(index,button){const dep=current?.link.dependsOn[index];if(dep)await verifyPinned(dep.url,dep.digest,button,'evidence snapshot');}
by('knowledge-investigation-verify').onclick=async()=>{if(!current)return;await verifyPinned(current.link.investigation.url,current.link.investigation.digest,by('knowledge-investigation-verify'),'investigation');};
by('knowledge-replay').onclick=async()=>{
 if(!current||busy)return;
 const result=await pinned(current.link.investigation,'investigation');if(!result)return;
 setBusy(true);
 try{
  const replay=await replayPortableKnowledge(result.value);operation(replay);
  state('verified','Exact SUTRA investigation replay completed locally. Conditional computation replay is not empirical verification.');
 }catch(error){operation({status:'UNSUPPORTED_OR_REFUSED',code:error?.message??String(error)});state('refused','Replay unavailable for this published investigation profile.');}
 finally{setBusy(false);}
};
by('knowledge-challenge').onclick=async()=>{
 if(!current||busy)return;
 const result=await pinned(current.link.investigation,'investigation');if(!result)return;
 setBusy(true);state('loading','Searching the admitted interpretations for a bounded distinguishing scenario…');
 try{
  const challenge=await challengePortableKnowledge(result.value,{maxScenarios:8});operation(challenge);
  const found=challenge.status==='DISTINGUISHING_SCENARIO_FOUND';
  by('knowledge-next').textContent=found?'SUTRA found a finite synthetic scenario that makes previously agreeing admitted interpretations diverge. Inspect the exact replacements below.':'No distinguishing witness was found in the bounded searched scenarios; this is not proof of equivalence.';
  state(found?'challenged':'verified',found?'Distinguishing scenario found locally. Agreement did not establish equivalence.':'Bounded challenge completed without a witness in the searched scenarios.');
 }catch(error){operation({status:'UNSUPPORTED_OR_REFUSED',code:error?.message??String(error)});state('refused','Challenge unavailable for this published investigation profile.');}
 finally{setBusy(false);}
};
by('knowledge-revision').onclick=async()=>{
 if(!current||busy||!current.link.revision)return;
 const parent=await pinned(current.link.investigation,'parent investigation');if(!parent)return;
 const child=await pinned(current.link.revision,'candidate revision');if(!child)return;
 setBusy(true);state('loading','Computing dependency-aware revision impact…');
 try{
  const impact=await previewPortableRevision(parent.value,child.value);operation(impact);
  const changed=impact.candidates.filter(x=>x.before!==x.after).length,review=impact.nextReview.length;
  by('knowledge-next').textContent='Revision impact: '+changed+' candidate outcome(s) changed; '+review+' candidate(s) require review. The parent remains unchanged.';
  state('revised','Pinned candidate revision replayed locally against its exact parent. No revision was published or adopted automatically.');
 }catch(error){operation({status:'REFUSED',code:error?.message??String(error)});state('refused','Revision preview refused because the candidate did not satisfy the exact-parent/version contract.');}
 finally{setBusy(false);}
};
by('knowledge-fork').onclick=async()=>{
 if(!current||busy||!supports('knowledge-fork'))return;
 localFork=null;by('knowledge-fork-export').disabled=true;
 const loaded=current;
 const result=await pinned(loaded.link.investigation,'fork parent');
 if(!result||current!==loaded)return;
 setBusy(true);
 try{
  if(result.value.profile!==PORTABLE_INVESTIGATION_PROFILE){
   const preview={profile:'sutra-knowledge-fork-preview/v1',parentLinkId:loaded.link.id,parentResourceDigest:loaded.resourceDigest,claimId:loaded.link.claim.id,status:'local_preview',authority:'NONE'};
   by('knowledge-fork-result').textContent=JSON.stringify(preview,null,2);operation(preview);
   state('fork_preview','Only a preview is available: this parent has no supported replayable investigation version. No child was created.');
   return;
  }
  const fork=await forkPortableKnowledge(result.value);
  localFork=fork.artifact;
  const summary={profile:fork.profile,parentLinkId:loaded.link.id,parentResourceDigest:loaded.resourceDigest,parentDigest:fork.parentDigest,childDigest:fork.childDigest,decisionAuthority:'NONE'};
  by('knowledge-fork-result').textContent=JSON.stringify(summary,null,2);operation(summary);
  state('forked','Replayable local child sealed. Export the portable investigation to retain it. Evidence and semantics are unchanged; no publication or factual verification occurred.');
 }catch(error){operation({status:'REFUSED',code:error?.message??String(error)});state('refused','Fork refused: parent failed replay or child could not be sealed.');}
 finally{setBusy(false);}
};
by('knowledge-fork-export').onclick=()=>{
 if(!localFork||busy)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(localFork)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='sutra-local-fork.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
setBusy(false);
