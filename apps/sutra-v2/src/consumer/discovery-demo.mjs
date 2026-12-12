// A deliberately bounded public data handoff. No inference, credentials,
// remote code or arbitrary URL input. The visitor approves the exact three
// public resources at once; each actual contact still receives a one-use gate.
import {inspectCoreProvider} from '../../../../packages/sutra-knowledge/core-provider.js';
import {createVerifier,replayReport} from '../../../../packages/sutra-knowledge/index.js';
import {SUPPORT_SCOPE,admitSupportObservation,supportGraph} from '../../../../packages/sutra-knowledge/examples/support-comparison.mjs';
const origin='https://sutra-guide-hul.pages.dev';
export const DISCOVERY_RESOURCES=Object.freeze(['/agents/agent-manifest.json','/sutra-core-contract.json','/knowledge/grouped-breakdown.capsule.json'].map(p=>origin+p));
const fail=()=>{throw Error('DISCOVERY_INCOMPLETE');};
const fraction=(report,id)=>{const v=report.receipts.find(r=>r.id===id)?.outcome;if(v?.status!=='computed'||typeof v.value!=='string'||!/^(-?\d+)\/[1-9]\d*$/.test(v.value))fail();return v.value;};
// Format exact rational rates using integer rounding, not floating-point arithmetic.
function percentage(value,{signed=false}={}){
 const [n,d]=value.split('/').map(BigInt),a=n<0n?-n:n,cents=(a*10000n+d/2n)/d;
 return (n<0n?'-':signed&&n>0n?'+':'')+cents/100n+'.'+String(cents%100n).padStart(2,'0');
}
export async function executeDiscoveryDemo({approved=false,signal,fetchImpl=fetch,onContact=()=>{}}={}){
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
  const record=Object.freeze({profile:'sutra-discovery-demo/v1',qualification:'Synthetic same-owner public input, exact local computation and replay. No causal or empirical claim.',source:receipt,graphText,reportText,graphDigest:report.graphDigest,commonUrbanPercent:50,providerCalls:0,authority:'NONE'});
  return {values,record,contacts:next};
 }finally{provider?.revoke();}
}
export function mountDiscoveryDemo(){
 const $=id=>document.getElementById(id),run=$('discovery-run'),download=$('discovery-export');let record=null,active=false;
 const rates=(a,b)=>percentage(a)+'% → '+percentage(b)+'%';
 run.addEventListener('click',async()=>{
  if(active)return;active=true;record=null;run.disabled=true;download.disabled=true;$('discovery-results').hidden=true;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
  try{
   const result=await executeDiscoveryDemo({approved:true,signal:controller.signal,onContact:(n)=>{$('discovery-status').textContent='Approved public read '+n+' of 3…';}});
   const v=result.values,improved=BigInt(v.aggregate_change.split('/')[0])>0n,worse=BigInt(v.adjusted_change.split('/')[0])<0n;
   $('discovery-aggregate').textContent=percentage(v.aggregate_change,{signed:true})+' pp';
   $('discovery-adjusted').textContent=percentage(v.adjusted_change,{signed:true})+' pp';
   $('discovery-aggregate-rates').textContent=rates(v.before_rate,v.after_rate);
   $('discovery-adjusted-rates').textContent=rates(v.before_adjusted,v.after_adjusted);
   $('discovery-urban').textContent=rates(v.bu_rate,v.au_rate);
   $('discovery-rural').textContent=rates(v.br_rate,v.ar_rate);
   $('discovery-verdict').textContent=improved&&worse?'The conclusion reverses when the mix is held constant.':'The published breakdown does not produce a reversal at this common mix.';
   $('discovery-evidence').textContent=result.contacts+' approved public reads · 0 inference requests · exact receipt replay passed · source '+result.record.source.resourceDigest+' · calculation '+result.record.graphDigest;
   record=result.record;$('discovery-results').hidden=false;download.disabled=false;$('discovery-status').textContent='Completed · public data received and recomputed locally.';
  }catch{$('discovery-status').textContent='Public data could not be admitted or replayed. No result was substituted. The local guided demo is still available.';}
  finally{clearTimeout(timer);active=false;run.disabled=false;}
 });
 download.addEventListener('click',()=>{if(active||!record)return;const url=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)+'\n'],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='sutra-public-discovery.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);});
}
