// Public, dependency-free recipe codec. No execution or permission grant.
const hash=/^[a-f0-9]{64}$/;
const own=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===[...keys].sort().join(',');
export function parseWorkflow(text){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>8192)throw Error('WORKFLOW_SIZE');
 let v;try{v=JSON.parse(text);}catch{throw Error('WORKFLOW_JSON');}
 if(!own(v,['profile','peers'])||v.profile!=='sutra-team/v1'||!Array.isArray(v.peers)||v.peers.length<1||v.peers.length>3)throw Error('WORKFLOW_SCHEMA');
 const seen=new Set();
 const peers=v.peers.map(p=>{
  if(!own(p,['peerUrl','manifest','definition'])||typeof p.peerUrl!=='string'||p.peerUrl.length>2048||typeof p.manifest!=='string'||typeof p.definition!=='string'||!hash.test(p.manifest)||!hash.test(p.definition))throw Error('WORKFLOW_PIN');
  let u;try{u=new URL(p.peerUrl);}catch{throw Error('WORKFLOW_URL');}
  if(u.href!==p.peerUrl||u.protocol!=='https:'||u.username||u.password||u.search||u.hash||!/\/[A-Za-z][A-Za-z0-9_]{0,59}$/.test(u.pathname)||seen.has(u.href))throw Error('WORKFLOW_URL');
  seen.add(u.href);return Object.freeze({peerUrl:u.href,manifest:p.manifest,definition:p.definition});
 });
 return Object.freeze({profile:'sutra-team/v1',peers:Object.freeze(peers)});
}
export function serializeWorkflow(selections){
 if(!Array.isArray(selections))throw Error('WORKFLOW_SCHEMA');
 const raw={profile:'sutra-team/v1',peers:selections.map(s=>({peerUrl:s.peerUrl,manifest:s.digests?.manifest,definition:s.digests?.definition}))};
 return JSON.stringify(parseWorkflow(JSON.stringify(raw)),null,2)+'\n';
}
