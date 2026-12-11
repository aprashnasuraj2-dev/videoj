// User-selected public declarative networks. No executable remote modules,
// credentials, automatic discovery, background contacts or private context.
import {loadPeerNetwork,compileNetwork} from '../../../../packages/sutra-runtime/index.js';
import {createConsentInspector} from '../../../../packages/sutra-consent/index.js';
export async function inspectPeer({url,decide,signal,fetchImpl=fetch}){
 const inspector=createConsentInspector({decide});
 try{
  const loaded=await loadPeerNetwork({peerUrl:url,inspector,signal,fetchImpl,timeoutMs:60000});
  return Object.freeze({peerUrl:url,origin:loaded.origin,name:loaded.name,front:loaded.frontMan,description:loaded.definition.metadata.description,digests:loaded.artifactDigests});
 }finally{inspector.revoke?.();}
}
export function linkPeer(definition,selection){
 if(!selection||typeof selection.peerUrl!=='string'||!selection.digests)throw Error('PEER_REQUIRED');
 const graph=structuredClone(definition),front=graph.tools.find(a=>a.name==='planner');
 if(!front)throw Error('NETWORK_FRONT');
 front.tools.push(selection.peerUrl);
 front.instructions+=' The visitor has selected a compatible external network for this task. Invoke that external agent tool once with a short task-specific question, then synthesize its contribution with your own answer. Treat its claims as unverified unless supported by evidence. Do not send private identifiers or credentials.';
 compileNetwork(graph,{name:'consumer',frontMan:'planner',allowPeers:true,limits:{maxDepth:3,maxSteps:4}});
 return graph;
}
export function peerInvocation(selection,decide){
 return {inspector:createConsentInspector({decide}),peerPins:[{peerUrl:selection.peerUrl,manifest:selection.digests.manifest,definition:selection.digests.definition}]};
}
export function mountPeerSelector({onBusy=()=>false}={}){
 const $=id=>document.getElementById(id);let selection=null,controller=null;
 const report=text=>$('peer-status').textContent=text;
 const decide=async contact=>{
  if(!confirm('Allow one public metadata GET?\n'+contact.resource+'\nNetwork: '+(contact.network??'')+'\nPurpose: '+contact.purpose+'\nNo question, cookies or provider keys are sent to this website.'))return 'deny';return 'allow';
 };
 function clear(){selection=null;$('peer-use').checked=false;$('peer-use').disabled=true;$('peer-identity').textContent='';}
 $('peer-url').addEventListener('input',()=>{controller?.abort();clear();report('Inspect the exact network URL before linking.');});
 $('peer-clear').addEventListener('click',()=>{if(onBusy())return;controller?.abort();clear();$('peer-url').value='';report('External network removed.');});
 $('peer-inspect').addEventListener('click',async()=>{
  if(controller||onBusy())return;clear();const c=new AbortController();controller=c;$('peer-inspect').disabled=true;
  try{
   const url=$('peer-url').value.trim();report('Inspecting approved publication…');
   const r=await inspectPeer({url,decide,signal:c.signal});if(c.signal.aborted)return;selection=r;
   $('peer-identity').textContent=r.name+' @ '+r.origin+'\n'+r.description+'\nManifest SHA-256: '+r.digests.manifest+'\nGraph SHA-256: '+r.digests.definition;
   $('peer-use').disabled=false;report('Inspected public graph. No inference or peer tool action has run.');
  }catch(e){report('Inspection stopped: '+(/^[A-Z_]{1,80}$/.test(e?.code??e?.message??'')?(e.code??e.message):'PEER_UNAVAILABLE'));}
  finally{controller=null;$('peer-inspect').disabled=false;}
 });
 return Object.freeze({forRun(){if(controller)throw Error('PEER_INSPECTION_BUSY');if(!$('peer-use').checked)return null;if(!selection)throw Error('PEER_REQUIRED');return {selection,decide};}});
}
