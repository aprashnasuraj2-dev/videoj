// A deliberately bounded public data handoff. No inference, credentials,
// remote code or arbitrary URL input. The visitor approves the exact four
// public resources at once; each actual contact still receives a one-use gate.
import {createConsentInspector} from '../../../../packages/sutra-consent/index.js';
import {readBoundedKnowledgeResponse,isFullJson} from '../../../../packages/sutra-runtime/bounded-response.js';
import {demoTransport} from './demo-publication.mjs';
import {loadLocalNetwork,runNetwork} from '../../../../packages/sutra-runtime/index.js';
import {inspectPeer,linkPeer,peerInvocation} from './peer.mjs';
import {bindWorkspaceTool,createWorkspaceTools} from './workspace-tools.mjs';
import {createActivity} from './activity.mjs';
import {inspectCoreProvider} from '../../../../packages/sutra-knowledge/core-provider.js';
import {createVerifier,replayReport} from '../../../../packages/sutra-knowledge/index.js';
import {SUPPORT_SCOPE,admitSupportObservation,supportGraph} from '../../../../packages/sutra-knowledge/examples/support-comparison.mjs';
const origin='https://sutra-guide-hul.pages.dev';
export const DISCOVERY_RESOURCES=Object.freeze(['/agents/agent-manifest.json','/sutra-core-contract.json','/knowledge/grouped-breakdown.capsule.json'].map(p=>origin+p));
const fail=()=>{throw Error('DISCOVERY_INCOMPLETE');};
const peerUrl=origin+'/agents/checklist',peerGraph=origin+'/agents/checklist.network.json';
const peerResources=[DISCOVERY_RESOURCES[0],peerGraph,DISCOVERY_RESOURCES[0],peerGraph];
// Download one run-scoped snapshot in parallel. Never cache across approvals,
// use a previous run on failure, or load code from the remote origin.
async function guideSnapshot(signal){
 const files=[...DISCOVERY_RESOURCES,peerGraph],pending=new Set(files);
 const inspector=createConsentInspector({decide:c=>c.origin===origin&&pending.delete(c.resource)?'allow':'deny'});
 const bytesByUrl=new Map();
 try{
  await Promise.all(files.map((url,i)=>inspector.perform({
   kind:i===3?'peer_graph':'knowledge_link',origin,resource:url,purpose:'Read one public demo file',
   disclosure:['resource'],preview:{resource:url}
  },async(_,approvedSignal)=>{
   const {bytes}=await readBoundedKnowledgeResponse({url,signal:approvedSignal,
    maxBytes:[16384,262144,262144,65536][i],init:{method:'GET',headers:{Accept:'application/json'}},
    inspect:r=>{if(!isFullJson(r))fail();}
   });
   bytesByUrl.set(url,bytes);
  },{signal})));
 }finally{inspector.clearSession();}
 return async (url,init)=>{
  init.signal?.throwIfAborted();
  if(init.method!=='GET'||!bytesByUrl.has(url))fail();
  return new Response(bytesByUrl.get(url),{headers:{'Content-Type':'application/json'}});
 };
}
// This fixed demo grants only the named public GETs, never a general peer
// permission, visitor data disclosure, arbitrary model routing or inference.
async function reviewEvidence({callerOrigin,signal,fetchImpl,onContact,values}){
 let reads=0;
 const decide=contact=>!signal?.aborted&&contact.origin===origin&&contact.network==='checklist'&&contact.resource===peerResources[reads]&&contact.kind===(reads%2===0?'peer_manifest':'peer_graph')?'allow':'deny';
 const exactFetch=async(url,init)=>{
  const target=String(url);
  if(signal?.aborted||target!==peerResources[reads]||init?.method!=='GET'||init?.credentials!=='omit')fail();
  onContact(4+reads,target);reads++;
  return fetchImpl(url,init);
 };
 const inspected=await inspectPeer({url:peerUrl,decide,signal,fetchImpl:exactFetch});
 if(inspected.front!=='checklist'||inspected.agents.length!==2||inspected.agents[0].name!=='checklist'||inspected.agents[0].delegates.join(',')!=='source_select'||inspected.agents[1].name!=='source_select'||inspected.agents[1].delegates.length||inspected.agents.some(a=>a.otherDeclarations))fail();
 const graph=await loadLocalNetwork({fetchImpl:demoTransport(callerOrigin),baseUrl:callerOrigin+'/agents/',networkName:'consumer',expectedOrigin:callerOrigin,signal});
 const workspace=createWorkspaceTools(graph,signal),activity=createActivity();
 const invocation=peerInvocation([inspected],decide);
 const definition=bindWorkspaceTool(linkPeer(graph.definition,[inspected],{name:graph.name}));
 const sourceWarning='Verified real-world source material is unavailable. This is a synthetic example, not evidence of actual service performance.';
 let step=0,sourceSeen=false,peerSeen=false;
 const tool=(name,args)=>({content:'',toolCalls:[{id:'discovery-'+step,type:'function',function:{name,arguments:JSON.stringify(args)}}]});
 const has=(messages,needle)=>messages.some(m=>m.role==='tool'&&String(m.content).includes(needle));
 try{
  const result=await runNetwork({definition,name:graph.name,frontMan:graph.frontMan,request:'Review the exact synthetic support comparison and its evidence limits. Read the public workspace and ask the Guide checklist whether actual corpus evidence exists.',model:{mode:'scripted-test',async chat({messages,tools}){
   const names=tools.map(t=>t.function.name);step++;
   if(step===1&&names.includes('website_read_workspace'))return tool('website_read_workspace',{});
   if(step===2&&workspace.getResult()&&has(messages,'sutra-public-workspace/v1')){
    const peers=names.filter(n=>!['analyst','critic','website_read_workspace'].includes(n));if(peers.length!==1)fail();
    return tool(peers[0],{request:'Can these synthetic support data establish real-world performance? Check whether actual verified source material is available.'});
   }
   if(step===3&&names.length===1&&names[0]==='source_select')return tool('source_select',{request:'Check the published source availability.'});
   if(step===4&&names.length===0){sourceSeen=true;return {content:sourceWarning,toolCalls:[]};}
   if(step===5&&sourceSeen&&names.length===1&&names[0]==='source_select'&&has(messages,sourceWarning)){peerSeen=true;return {content:sourceWarning,toolCalls:[]};}
   if(step===6&&peerSeen&&names.includes('website_read_workspace')&&has(messages,sourceWarning))return {content:'The exact comparison changes from '+values.aggregate_change+' to '+values.adjusted_change+' under a common group mix. '+sourceWarning,toolCalls:[]};
   fail();
  }},siteTools:workspace.siteTools,peerRuntime:{...invocation,fetchImpl:exactFetch},includePeerContributions:true,signal,onEvent:e=>activity.accept(e),limits:{maxDepth:3,maxAgents:4,maxSteps:4,maxModelCalls:6,maxToolCalls:4,concurrency:1,timeoutMs:20000}});
  if(reads!==4||!workspace.getResult()||step!==6||result.agentCalls!==3||result.completedPeerInvocations?.length!==1||result.peerContributions?.length!==1||result.completedPeerInvocations[0].digests.definition!==inspected.digests.definition||!result.peerContributions[0].text.includes(sourceWarning))fail();
  return {contacts:reads,agentCalls:result.agentCalls,scriptedCalls:result.modelCalls,providerCalls:0,workspaceRead:true,peer:result.completedPeerInvocations[0],contribution:result.peerContributions[0].text,handoffs:activity.snapshot().edges};
 }finally{invocation.inspector.clearSession();}
}
const fraction=(report,id)=>{const v=report.receipts.find(r=>r.id===id)?.outcome;if(v?.status!=='computed'||typeof v.value!=='string'||!/^(-?\d+)\/[1-9]\d*$/.test(v.value))fail();return v.value;};
// Format exact rational rates using integer rounding, not floating-point arithmetic.
function percentage(value,{signed=false}={}){
 const [n,d]=value.split('/').map(BigInt),a=n<0n?-n:n,cents=(a*10000n+d/2n)/d;
 return (n<0n?'-':signed&&n>0n?'+':'')+cents/100n+'.'+String(cents%100n).padStart(2,'0');
}
export async function executeDiscoveryDemo({approved=false,callerOrigin=location.origin,signal,fetchImpl=fetch,onContact=()=>{}}={}){
 if(approved!==true)throw Error('DISCOVERY_APPROVAL_REQUIRED');
 let next=0,provider;
 const decide=contact=>{
  if(signal?.aborted||contact.kind!=='knowledge_link'||contact.origin!==origin||contact.resource!==DISCOVERY_RESOURCES[next])return 'deny';
  onContact(++next,contact.resource);return 'allow';
 };
 try{
  provider=await inspectCoreProvider({manifestUrl:DISCOVERY_RESOURCES[0],decide,fetchImpl,signal});
  const descriptor=provider.description.observations.find(o=>o.id==='grouped_breakdown');
  if(!descriptor||descriptor.url!==DISCOVERY_RESOURCES[2]||descriptor.scope!==SUPPORT_SCOPE)fail();
  const receipt=await provider.readObservation('grouped_breakdown',SUPPORT_SCOPE,{signal});
  if(next!==3||signal?.aborted)fail();
  const admitted=admitSupportObservation(receipt),graphText=supportGraph(true,false,50,admitted);
  const {report,reportText}=await createVerifier().evaluate(graphText);
  if(!await replayReport(graphText,reportText)||signal?.aborted)fail();
  const values=Object.fromEntries(['before_rate','after_rate','aggregate_change','before_adjusted','after_adjusted','adjusted_change','bu_rate','au_rate','br_rate','ar_rate'].map(id=>[id,fraction(report,id)]));
  const review=await reviewEvidence({callerOrigin,signal,fetchImpl,onContact,values});
  const record=Object.freeze({profile:'sutra-discovery-demo/v2',qualification:'Synthetic same-owner public input, exact local computation and replay, and actual peer graph execution with a scripted policy. No live AI, causal or empirical claim.',source:receipt,graphText,reportText,graphDigest:report.graphDigest,commonUrbanPercent:50,providerCalls:0,authority:'NONE',review});
  return {values,record,contacts:next+review.contacts,review};
 }finally{provider?.revoke();}
}
export function mountDiscoveryDemo(){
 const $=id=>document.getElementById(id),run=$('discovery-run'),download=$('discovery-export');let record=null,active=false;
 const rates=(a,b)=>percentage(a)+'% → '+percentage(b)+'%';
 run.addEventListener('click',async()=>{
  if(active)return;active=true;record=null;run.disabled=true;download.disabled=true;$('discovery-results').hidden=true;
  const snapshot=!$('discovery-refresh').checked;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),snapshot?25000:40000);
  $('discovery-refresh').disabled=true;
  $('discovery-status').textContent=snapshot?'Downloading four approved public files from SUTRA Guide…':'Checking the public data…';
  try{
   const fetchImpl=snapshot?await guideSnapshot(controller.signal):fetch;
   const result=await executeDiscoveryDemo({approved:true,signal:controller.signal,fetchImpl,onContact:(n)=>{
    $('discovery-status').textContent=snapshot?'Checking the downloaded data and running the specialist…':'Approved public read '+n+' of 7…';
   }});
   const v=result.values,improved=BigInt(v.aggregate_change.split('/')[0])>0n,worse=BigInt(v.adjusted_change.split('/')[0])<0n;
   $('discovery-aggregate').textContent=percentage(v.aggregate_change,{signed:true})+' pp';
   $('discovery-adjusted').textContent=percentage(v.adjusted_change,{signed:true})+' pp';
   $('discovery-aggregate-rates').textContent=rates(v.before_rate,v.after_rate);
   $('discovery-adjusted-rates').textContent=rates(v.before_adjusted,v.after_adjusted);
   $('discovery-urban').textContent=rates(v.bu_rate,v.au_rate);
   $('discovery-rural').textContent=rates(v.br_rate,v.ar_rate);
   $('discovery-verdict').textContent=improved&&worse?'The conclusion reverses when the mix is held constant.':'The published breakdown does not produce a reversal at this common mix.';
   $('discovery-evidence').textContent=(snapshot?'4 public downloads · local snapshot replay':result.contacts+' approved public reads')+' · '+result.review.agentCalls+' agent invocations · '+result.review.scriptedCalls+' scripted adapter calls · 0 inference requests · exact receipt replay passed · source '+result.record.source.resourceDigest+' · calculation '+result.record.graphDigest;
   $('discovery-review').textContent=result.review.contribution;
   const handoffs=$('discovery-handoffs');handoffs.replaceChildren();for(const edge of result.review.handoffs){const li=document.createElement('li');li.textContent=edge.from+' → '+edge.to;li.dataset.state='ok';handoffs.append(li);}
   $('discovery-peer-pin').textContent='Published external graph SHA-256: '+result.review.peer.digests.definition;
   record={...result.record,acquisition:snapshot?'single-run-public-snapshot':'revalidated-public-reads',publicRequests:snapshot?4:7};
   $('discovery-results').hidden=false;download.disabled=false;$('discovery-status').textContent='Completed · public data recomputed locally. Scripted agents ran on '+(snapshot?'one downloaded snapshot.':'rechecked public files.');
  }catch{$('discovery-status').textContent='Could not load or verify SUTRA Guide. Retry the demo or choose Compare 24 months below.';}
  finally{clearTimeout(timer);controller.abort();active=false;run.disabled=false;$('discovery-refresh').disabled=false;}
 });
 download.addEventListener('click',()=>{if(active||!record)return;const url=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)+'\n'],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='sutra-public-discovery.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);});
}
