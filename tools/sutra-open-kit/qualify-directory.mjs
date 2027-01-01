// Public artifacts, scripted adapter only. No paid or live model calls.
// Explicit operator approval restricted to selected published origins.
// Use the same runNetwork host-required peer path as the consumer.
import fs from 'node:fs/promises';
import {runNetwork} from '../../packages/sutra-runtime/index.js';
import {createConsentInspector} from '../../packages/sutra-consent/index.js';
import {linkPeer} from '../../apps/sutra-v2/src/consumer/peer.mjs';
const [input,output]=process.argv.slice(2);
if(!input||!output)throw Error('Usage: qualify-directory.mjs DIRECTORY.json OUTPUT.json');
const source=JSON.parse(await fs.readFile(input,'utf8'));
const graph=JSON.parse(await fs.readFile(new URL('../../apps/sutra-v2/public/agents/consumer.network.json',import.meta.url),'utf8'));
const candidates=source.entries.flatMap(e=>e.networks.filter(n=>n.status==='graph-checked').slice(0,1));
const checkedAt=new Date().toISOString();
async function run(team){
 const origins=new Set(team.map(n=>new URL(n.peerUrl).origin));
 const inspector=createConsentInspector({decide:async contact=>origins.has(contact.origin)&&['peer_manifest','peer_graph'].includes(contact.kind)?'allow':'deny'});
 const fetchImpl=async(url,opts)=>{
  const u=new URL(url);if(!origins.has(u.origin)||u.protocol!=='https:')throw Error('AUDIT_ORIGIN');
  const h=new Headers(opts.headers);h.set('Origin','https://sutra-agentic-web.pages.dev');
  const r=await fetch(u,{...opts,headers:h,credentials:'omit',redirect:'error',signal:AbortSignal.any([opts.signal??new AbortController().signal,AbortSignal.timeout(8000)])});
  if(!['*','https://sutra-agentic-web.pages.dev'].includes(r.headers.get('access-control-allow-origin'))){await r.body?.cancel();throw Error('AUDIT_CORS');}
  return r;
 };
 try{
  const result=await runNetwork({definition:linkPeer(graph,team),name:'consumer',frontMan:'planner',request:'Synthetic host integration check; no user information.',model:{mode:'scripted-test',async chat(){return {content:'Scripted integration check, not specialist research.',toolCalls:[],finishReason:'stop'};}},requiredPeerUrls:team.map(n=>n.peerUrl),peerRuntime:{inspector,fetchImpl,peerPins:team.map(n=>({peerUrl:n.peerUrl,...n.digests}))},limits:{maxAgents:8,maxModelCalls:8,maxToolCalls:6,maxTotalCalls:14,maxDepth:3,maxSteps:4,concurrency:1,timeoutMs:60000}});
  const receipts=result.completedPeerInvocations??[];
  if(receipts.length!==team.length||team.some(n=>!receipts.some(r=>r.peerUrl===n.peerUrl&&r.digests.manifest===n.digests.manifest&&r.digests.definition===n.digests.definition)))throw Error('MISSING_RECEIPT');
  return {team:team.map(n=>n.peerUrl),status:'scripted-completed',modelCalls:result.modelCalls,toolCalls:result.toolCalls,receipts:receipts.map(r=>({peerUrl:r.peerUrl,digests:r.digests}))};
 }catch(e){return {team:team.map(n=>n.peerUrl),status:'stopped',reason:e.code??e.message};}finally{inspector.clearSession();}
}
const results=[];let index=0;
await Promise.all(Array.from({length:5},async()=>{while(index<candidates.length){const n=candidates[index++],result=await run([n]);results.push(result);console.log(n.peerUrl,result.status,result.reason??'');}}));
const chosen=['https://deadline-desk-agent.pages.dev/deadline_desk','https://grantmesh-hub.pages.dev/grantmesh_hub','https://agenticsystemcore.com/desk/brief_desk'].map(url=>candidates.find(n=>n.peerUrl===url));
if(chosen.every(Boolean)){const r=await run(chosen);results.push(r);console.log('three-site opportunity team',r.status,r.reason??'');}
await fs.writeFile(output,JSON.stringify({profile:'sutra-directory-qualification/v1',checkedAt,qualification:'Live manifest/graph GETs and exact pins with SCRIPTED adapter, no provider inference, no external tool calls, no research claims.',results:results.sort((a,b)=>a.team.join().localeCompare(b.team.join()))},null,2)+'\n');
