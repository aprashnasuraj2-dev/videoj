// Explicitly deterministic demonstration: actual published graph, runtime,
// site action and exact Core receipts. Never sends data to an inference provider.
import {demoTransport} from './demo-publication.mjs';
import {loadLocalNetwork,runNetwork} from '../../../../packages/sutra-runtime/index.js';
import {createDecisionSiteTools} from './decision-tools.mjs';
import {replayDecision} from './decision.mjs';
import {createActivity} from './activity.mjs';
const inputs=months=>Object.freeze({months:String(months),a:'1000',setup:'2000',b:'800',intro:'12',renewal:'1200'});
export async function executeGuidedDemo({origin,months,onEvent,signal}={}){
 if(![24,36].includes(months))throw Error('DEMO_INPUT');
 const graph=await loadLocalNetwork({fetchImpl:demoTransport(origin),baseUrl:origin+'/agents/',networkName:'consumer_decision',expectedOrigin:origin,allowSiteTools:true,signal});
 if(graph.frontMan!=='planner')throw Error('DEMO_GRAPH');
 const decision=createDecisionSiteTools({approvedInputs:inputs(months),signal});
 let step=0,analystText='';
 const tool=(name,args)=>({content:'',toolCalls:[{id:'demo-'+(++step),type:'function',function:{name,arguments:JSON.stringify(args)}}]});
 const result=await runNetwork({definition:graph.definition,name:graph.name,frontMan:graph.frontMan,request:'Compare the two hypothetical plans over '+months+' months using the approved browser tool, then delegate a review.',model:{mode:'scripted-test',async chat({tools}){
  const names=tools.map(t=>t.function.name);
  if(names.includes('website_read_workspace')){
   if(step===0)return tool('website_read_workspace',{});
   const exact=decision.getResult();if(!exact)throw Error('DEMO_SITE_RESULT');
   if(step===1)return tool('analyst',{request:'Review the observed exact totals: A '+exact.planA+'; B '+exact.planB+'.'});
   if(step===2&&analystText)return {content:'Plan '+exact.winner+' saves '+exact.savings+'. '+analystText,toolCalls:[]};
   throw Error('DEMO_SEQUENCE');
  }
  if(step!==2||names.length)throw Error('DEMO_ROLE');
  const exact=decision.getResult();if(!exact)throw Error('DEMO_SITE_RESULT');
  analystText=months===24?'The introductory discount still outweighs Plan A’s setup fee.':'The renewal rate has overtaken the introductory saving. A longer commitment changes the winner.';
  return {content:analystText+' Assumes no additional fees.',toolCalls:[]};
 }},siteTools:decision.siteTools,signal,onEvent,limits:{maxDepth:2,maxAgents:3,maxModelCalls:4,maxSteps:4,concurrency:1,timeoutMs:15000,maxToolCalls:4}});
 const observed=decision.getResult(),record=decision.getRecord();
 if(!observed||!record||result.agentCalls!==2||result.modelCalls!==4||!analystText||!await replayDecision(record))throw Error('DEMO_INCOMPLETE');
 return {observed,record,analystText,events:result.events,agentCalls:result.agentCalls,scriptedCalls:result.modelCalls,providerCalls:0,publication:graph.artifactDigests};
}
export function mountGuidedDemo(){
 const $=id=>document.getElementById(id),run=$('demo-run'),revise=$('demo-revise'),exportButton=$('demo-export');let active=false,last=null,initial=null;
 async function start(months){
  if(active)return;active=true;run.disabled=true;revise.disabled=true;exportButton.disabled=true;$('demo-results').hidden=true;$('demo-status').textContent='Running the bundled network in this browser…';
  const activity=createActivity(),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
  try{
   const result=await executeGuidedDemo({origin:location.origin,months,signal:controller.signal,onEvent:e=>activity.accept(e)});
   const v=result.observed,s=activity.snapshot();last=result;if(months===24)initial=result;
   $('demo-a').textContent=v.planA;$('demo-b').textContent=v.planB;$('demo-verdict').textContent=months+' months · Plan '+v.winner+' saves '+v.savings;
   $('demo-change').textContent=months===36&&initial?'Changed only the duration: '+initial.observed.inputs.months+' → '+months+' months. Plan '+initial.observed.winner+' → Plan '+v.winner+'. The first receipt remains unchanged.':'Try changing only the commitment length. No rates or fees will change.';
   const list=$('demo-handoffs');list.replaceChildren();
   for(const edge of s.edges){const li=document.createElement('li');li.textContent=edge.from+' → '+edge.to+' · '+edge.invocations+' invocation';li.dataset.state='ok';list.append(li);}
   $('demo-contribution').textContent='Scripted analyst: '+result.analystText;
   $('demo-proof').textContent='Exact Core receipt replay passed · '+result.agentCalls+' agent invocations · '+result.scriptedCalls+' scripted adapter calls · 0 provider calls · publication SHA-256: '+result.publication.definition+' · calculation digest: '+v.graphDigest;
   $('demo-results').hidden=false;
   if(document.activeElement===run||document.activeElement===revise||document.activeElement===$('demo-title'))$('demo-verdict').scrollIntoView({block:'nearest'});$('demo-status').textContent='Completed · real runtime and verified local arithmetic, deterministic policy (not live AI).';exportButton.disabled=false;
  }catch{$('demo-status').textContent='The local demo stopped. Retry 24 months or edit plan prices to use the calculator.';last=null;}
  finally{clearTimeout(timer);active=false;run.disabled=false;revise.disabled=!initial;}
 }
 run.addEventListener('click',()=>{initial=null;void start(24);});revise.addEventListener('click',()=>void start(36));
 exportButton.addEventListener('click',()=>{if(active||!last)return;const url=URL.createObjectURL(new Blob([JSON.stringify(last.record,null,2)+'\n'],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='sutra-guided-decision.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);});
}
