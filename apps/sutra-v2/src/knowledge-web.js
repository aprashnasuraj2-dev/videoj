import {createConsentInspector} from '../../../packages/sutra-consent/index.js';
import {loadKnowledgeLink,loadPinnedKnowledgeResource} from '../../../packages/sutra-knowledge/knowledge-link.js';

const by=id=>document.getElementById(id);
const dialog=by('knowledge-consent');
let pendingDecision=null,current=null,busy=false;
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

function setBusy(value){busy=value;for(const id of ['knowledge-load-finance','knowledge-load-engineering','knowledge-load-external','knowledge-investigation-verify','knowledge-fork'])by(id).disabled=value||((id==='knowledge-investigation-verify'||id==='knowledge-fork')&&!current);}
function state(kind,message){by('knowledge-status').dataset.state=kind;by('knowledge-status').textContent=message;}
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
 current=loaded;const link=loaded.link,u=new URL(loaded.resource);
 by('knowledge-claim-label').textContent=link.claim.label;
 by('knowledge-claim-state').textContent=link.claim.status;by('knowledge-claim-state').dataset.state=link.claim.status;
 by('knowledge-origin').textContent=u.origin;by('knowledge-digest').textContent=loaded.resourceDigest;
 by('knowledge-evidence').replaceChildren(...link.dependsOn.map(card));
 const unresolved=link.unresolved.map(x=>{const li=document.createElement('li'),strong=document.createElement('strong'),span=document.createElement('span');strong.textContent=x.kind;span.textContent=x.label;li.append(strong,span);return li;});
 by('knowledge-unresolved').replaceChildren(...unresolved);
 by('knowledge-next').textContent=link.unresolved.length?'Challenge next: '+link.unresolved[0].label:'No unresolved obligation is declared by this descriptor.';
 by('knowledge-operations').textContent=link.operations.join(' · ');
 by('knowledge-proof').textContent='Descriptor '+link.id+' is data-only. Exact resource digest: '+loaded.resourceDigest+'.';
 by('knowledge-fork-result').textContent='No local fork prepared.';
 state('loaded','Portable knowledge link loaded. Claims remain conditional until their declared evidence and semantics are reviewed.');
 setBusy(false);
}
async function load(url,external){
 if(busy)return;setBusy(true);current=null;state('loading','Loading exact knowledge descriptor…');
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
async function verifyPinned(url,digest,button,label){
 if(!current||busy)return;setBusy(true);button.setAttribute('aria-busy','true');state('loading','Verifying exact linked '+label+' bytes…');
 try{
  const same=new URL(url).origin===location.origin;
  const result=await loadPinnedKnowledgeResource({url,expectedDigest:digest,inspector:same?localInspector:externalInspector});
  button.dataset.state='verified';button.textContent='Verified exact bytes';
  state('verified','Exact '+label+' bytes match the published SHA-256 pin. This verifies byte integrity only, not empirical truth or publisher identity.');
  return result;
 }catch(error){button.dataset.state='refused';state('refused','Linked '+label+' refused: '+(error?.code??error?.message??'pin/contact failure')+'.');return null;}
 finally{button.removeAttribute('aria-busy');setBusy(false);}
}
async function verifyDependency(index,button){const dep=current?.link.dependsOn[index];if(dep)await verifyPinned(dep.url,dep.digest,button,'evidence snapshot');}
by('knowledge-investigation-verify').onclick=async()=>{if(!current)return;await verifyPinned(current.link.investigation.url,current.link.investigation.digest,by('knowledge-investigation-verify'),'investigation');};
by('knowledge-fork').onclick=()=>{
 if(!current||busy)return;
 const fork={profile:'sutra-knowledge-fork-preview/v1',parentLinkId:current.link.id,parentResourceDigest:current.resourceDigest,claimId:current.link.claim.id,status:'local_preview',authority:'NONE'};
 by('knowledge-fork-result').textContent=JSON.stringify(fork,null,2);
 state('forked','Local fork preview prepared. The parent is unchanged; this preview has no publication or evidence authority.');
};
setBusy(false);
