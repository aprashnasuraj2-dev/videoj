// User-selected public declarative networks. No executable remote modules,
// credentials, automatic discovery, background contacts or private context.
import {loadPeerNetwork,compileNetwork} from '../../../../packages/sutra-runtime/index.js';
import {createConsentInspector,fetchJsonWithConsent} from '../../../../packages/sutra-consent/index.js';
// A public directory is metadata, not permission to execute a listed network.
export async function discoverPeerDirectory({url,decide,signal,fetchImpl=fetch}){
 if(typeof url!=='string'||url.length>2048||/[\x00-\x20\x7f]/.test(url))throw Error('PEER_DIRECTORY_URL');
 let target;try{target=new URL(url);}catch{throw Error('PEER_DIRECTORY_URL');}
 if(target.href!==url||!target.pathname.endsWith('/agent-manifest.json')||target.username||target.password||target.search||target.hash||target.protocol!=='https:'&&!(target.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(target.hostname)))throw Error('PEER_DIRECTORY_URL');
 const inspector=createConsentInspector({decide});
 try{
  const receipt=await fetchJsonWithConsent({inspector,contact:{origin:target.origin,kind:'peer_manifest',purpose:'List public network names from this selected manifest; no execution',disclosure:['public manifest URL'],resource:target.href},url:target.href,fetchImpl,signal,maxBytes:16384,timeoutMs:5000,withDigest:true});
  const manifest=receipt.value;if(!manifest||typeof manifest!=='object'||Array.isArray(manifest)||!Array.isArray(manifest.networks)||manifest.networks.length<1||manifest.networks.length>32)throw Error('PEER_DIRECTORY_SCHEMA');
  const seen=new Set(),base=new URL(target.href);base.pathname=base.pathname.slice(0,-'agent-manifest.json'.length);
  const networks=manifest.networks.map(n=>{
   if(!n||typeof n!=='object'||Array.isArray(n)||typeof n.name!=='string'||!/^[A-Za-z][A-Za-z0-9_]{0,59}$/.test(n.name)||['constructor','prototype','__proto__'].includes(n.name)||seen.has(n.name)||typeof n.front_man!=='string'||!/^[A-Za-z][A-Za-z0-9_]{0,59}$/.test(n.front_man)||typeof n.hocon!=='string'||!n.hocon||n.hocon.length>2048)throw Error('PEER_DIRECTORY_SCHEMA');
   seen.add(n.name);const ref=new URL(base.href);ref.pathname+=n.name;
   return Object.freeze({name:n.name,front:n.front_man,peerUrl:ref.href});
  });
  return Object.freeze({manifest:target.href,sha256:receipt.sha256,networks:Object.freeze(networks),qualification:'metadata-only'});
 }finally{inspector.clearSession();}
}
export async function inspectPeer({url,decide,signal,fetchImpl=fetch}){
 const inspector=createConsentInspector({decide});
 try{
  const loaded=await loadPeerNetwork({peerUrl:url,inspector,signal,fetchImpl,timeoutMs:60000});
  return Object.freeze({peerUrl:url,origin:loaded.origin,name:loaded.name,front:loaded.frontMan,description:loaded.definition.metadata.description,agents:Object.freeze(loaded.definition.tools.map(a=>Object.freeze({name:a.name,delegates:Object.freeze(a.tools.filter(t=>typeof t==='string'))}))),digests:loaded.artifactDigests});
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
 const $=id=>document.getElementById(id);let selection=null,controller=null,directory=null,directoryController=null;
 const report=text=>$('peer-status').textContent=text;
 const decide=async contact=>{
  if(!confirm('Allow one public metadata GET?\n'+contact.resource+'\nNetwork: '+(contact.network??'')+'\nPurpose: '+contact.purpose+'\nNo question, cookies or provider keys are sent to this website.'))return 'deny';return 'allow';
 };
 function clearDirectory(){directory=null;$('peer-directory-select').replaceChildren(new Option('List networks first',''));$('peer-directory-pick').disabled=true;$('peer-directory-result').textContent='';}
 $('peer-directory-url').addEventListener('input',()=>{directoryController?.abort();clearDirectory();});
 $('peer-directory-list').addEventListener('click',async()=>{
  if(directoryController||controller||onBusy())return;clearDirectory();const c=new AbortController();directoryController=c;$('peer-directory-list').disabled=true;
  try{const r=await discoverPeerDirectory({url:$('peer-directory-url').value.trim(),decide,signal:c.signal});if(c.signal.aborted)return;directory=r;$('peer-directory-select').replaceChildren(new Option('Select a published network',''),...r.networks.map(n=>new Option(n.name+' · front '+n.front,n.name)));$('peer-directory-pick').disabled=false;$('peer-directory-result').textContent=r.networks.length+' listed networks (metadata only; not execution-qualified). Manifest SHA-256: '+r.sha256;}
  catch(e){$('peer-directory-result').textContent='Directory stopped: '+(/^[A-Z_]{1,80}$/.test(e?.code??e?.message??'')?(e.code??e.message):'PEER_DIRECTORY_UNAVAILABLE');}
  finally{directoryController=null;$('peer-directory-list').disabled=false;}
 });
 $('peer-directory-pick').addEventListener('click',()=>{if(onBusy()||!directory)return;const n=directory.networks.find(n=>n.name===$('peer-directory-select').value);if(!n)return;controller?.abort();clear();$('peer-url').value=n.peerUrl;report('Directory selection only. Inspect the exact network before linking.');});
 function clear(){selection=null;$('peer-use').checked=false;$('peer-use').disabled=true;$('peer-identity').textContent='';}
 $('peer-url').addEventListener('input',()=>{controller?.abort();clear();report('Inspect the exact network URL before linking.');});
 $('peer-clear').addEventListener('click',()=>{if(onBusy())return;controller?.abort();clear();$('peer-url').value='';report('External network removed.');});
 $('peer-inspect').addEventListener('click',async()=>{
  if(controller||directoryController||onBusy())return;clear();const c=new AbortController();controller=c;$('peer-inspect').disabled=true;
  try{
   const url=$('peer-url').value.trim();report('Inspecting approved publication…');
   const r=await inspectPeer({url,decide,signal:c.signal});if(c.signal.aborted)return;selection=r;
   $('peer-identity').textContent=r.name+' @ '+r.origin+'\n'+r.description+'\nManifest SHA-256: '+r.digests.manifest+'\nGraph SHA-256: '+r.digests.definition+'\nDeclared agent topology (not executed):\n'+r.agents.map(a=>a.name+(a.delegates.length?' → '+a.delegates.join(', '):' · leaf')).join('\n');
   $('peer-use').disabled=false;report('Inspected public graph. No inference or peer tool action has run.');
  }catch(e){report('Inspection stopped: '+(/^[A-Z_]{1,80}$/.test(e?.code??e?.message??'')?(e.code??e.message):'PEER_UNAVAILABLE'));}
  finally{controller=null;$('peer-inspect').disabled=false;}
 });
 return Object.freeze({forRun(){if(controller||directoryController)throw Error('PEER_INSPECTION_BUSY');if(!$('peer-use').checked)return null;if(!selection)throw Error('PEER_REQUIRED');return {selection,decide};}});
}
