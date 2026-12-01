import {createBrowserRunReceipt} from './browser-run-receipt.js';
import runtimeIdentity from '../../../packages/sutra-runtime/vendor/nsdeploy/UPSTREAM.json' with {type:'json'};
import {createConsentInspector} from '../../../packages/sutra-consent/index.js';
import {admitReviewedAnswer} from '../../../packages/sutra-runtime/reviewed-answer.js';
import {prepareWorkspaceEvidence} from '../../../packages/sutra-runtime/workspace-evidence.js';
import {loadLocalNetwork,runNetwork,RuntimeError} from '../../../packages/sutra-runtime/index.js';
import {SITE_TOOLS_REF} from '../../../packages/sutra-runtime/site-tools.js';
import {readBoundedResponse,isFullJson} from '../../../packages/sutra-runtime/bounded-response.js';
import {parseUniqueJson} from '../../../packages/sutra-runtime/strict-json.js';
import {createProviderAdapter} from '../../../packages/sutra-inference/client.js';
const GUIDE_ORIGIN='https://sutra-guide-hul.pages.dev';
const peerLimits=Object.freeze({maxDepth:3,maxAgents:3,maxModelCalls:6,maxSteps:3,concurrency:1,timeoutMs:60000,maxOutputChars:12000,maxToolCalls:6,maxContextBytes:32768});
const defaultLimits=Object.freeze({maxDepth:2,maxAgents:2,maxModelCalls:4,maxSteps:3,concurrency:1,timeoutMs:60000,maxOutputChars:12000,maxToolCalls:4,maxContextBytes:32768});
const canonicalLimits=Object.freeze({maxDepth:4,maxAgents:12,maxModelCalls:20,maxSteps:8,concurrency:2,timeoutMs:60000,maxOutputChars:16000,maxToolCalls:20,maxContextBytes:65536});
const adaptiveLimits=Object.freeze({ordinary:Object.freeze({...canonicalLimits,maxModelCalls:3,maxSteps:3,concurrency:1,maxToolCalls:3}),complex:Object.freeze({...canonicalLimits,maxModelCalls:10,maxSteps:5,maxToolCalls:10})});
const canonicalRoles=Object.freeze(['planner','researcher','coder','analyst','critic','coordinator']);
const fail=code=>{throw Error(code);};
const validOrigin=origin=>{const u=new URL(origin);return u.origin===origin&&(u.protocol==='https:'||u.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(u.hostname));};
const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)))),x=>x.toString(16).padStart(2,'0')).join('');
const local=u=>u.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(u.hostname);
function findPeer(definition,origin){
 for(const agent of definition.tools??[])for(const ref of agent.tools??[])if(typeof ref==='string'&&/^https?:\/\//.test(ref)){
  const dest=new URL(ref);
  if(dest.pathname==='/agents/checklist'&&!dest.search&&!dest.hash&&!dest.username&&!dest.password&&dest.origin!==origin&&(dest.origin===GUIDE_ORIGIN||local(new URL(origin))&&local(dest)))return dest.href;
 }
 return null;
}
export async function prepareBrowserInvestigation({origin,objective,selection,getSelection,peer=false,networkName,callerPeerUrl,fetchImpl=fetch,signal,modelAdapter,siteTools,executionProfile='conformance'}={}){
 if(!validOrigin(origin)||typeof objective!=='string'||!objective.trim()||objective.length>1000)fail('BROWSER_PLAN_INPUT');
 const selectedName=networkName??(peer?'peer_investigation':selection?'reviewed_investigation':'investigation');
 if(!['sutra','investigation','reviewed_investigation','peer_investigation'].includes(selectedName)||peer&&selectedName!=='peer_investigation'||selection&&selectedName!=='reviewed_investigation')fail('BROWSER_PLAN_INPUT');
 const canonical=selectedName==='sutra';
 if(!['conformance','ordinary','complex'].includes(executionProfile)||!canonical&&executionProfile!=='conformance')fail('BROWSER_EXECUTION_PROFILE');
 const adaptive=canonical&&executionProfile!=='conformance';
 const selected=selection===undefined?null:structuredClone(selection),evidence=selected?await prepareWorkspaceEvidence(selected):null;
 const current=()=>!selected||typeof getSelection==='function'&&JSON.stringify(getSelection())===JSON.stringify(selected);
 if(!current())fail('EVIDENCE_STALE');
 if((peer||canonical)&&evidence||callerPeerUrl!==undefined&&!['peer_investigation','sutra'].includes(selectedName)||canonical&&!siteTools)fail('BROWSER_PLAN_INPUT');
 if(modelAdapter!==undefined&&(modelAdapter?.mode!=='provider'||typeof modelAdapter?.chat!=='function'||typeof modelAdapter?.approvedModel!=='string'))fail('BROWSER_MODEL');
 const limits=adaptive?adaptiveLimits[executionProfile]:canonical?canonicalLimits:peer?peerLimits:defaultLimits;
 const controller=new AbortController(),abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();const timer=setTimeout(abort,5000);
 let network,route=null,peerUrl=null;
 try{
  const resolveLinks=peer||canonical;
  const overrides=callerPeerUrl===undefined?{}:{callerLinkOverrides:{version:1,networks:{[selectedName]:{guide_peer:callerPeerUrl}}}};
  network=await loadLocalNetwork({baseUrl:origin+'/agents/',networkName:selectedName,resolvePublishedLinks:resolveLinks,...overrides,allowWorkspaceEvidence:!!evidence,allowSiteTools:!!siteTools,expectedOrigin:origin,fetchImpl,signal:controller.signal});
  if(network.frontMan!=='planner')fail('BROWSER_GRAPH');
  if(canonical){
   const names=network.definition.tools.map(a=>a.name);
   if(names.length!==canonicalRoles.length||canonicalRoles.some((name,i)=>names[i]!==name))fail('BROWSER_GRAPH');
   peerUrl=findPeer(network.definition,origin);if(!peerUrl)fail('BROWSER_PEER_DESTINATION');
  }else if(peer){
   const tools=network.definition.tools;if(tools.length!==1||tools[0].tools.length!==1||typeof tools[0].tools[0]!=='string')fail('BROWSER_GRAPH');
   peerUrl=findPeer(network.definition,origin);if(!peerUrl)fail('BROWSER_PEER_DESTINATION');
  }else if(network.definition.tools.length!==2||!network.definition.tools.some(a=>a.name==='critic'))fail('BROWSER_GRAPH');
  if(!modelAdapter){
   const {bytes}=await readBoundedResponse({url:origin+'/api/status',fetchImpl,signal:controller.signal,maxBytes:8192,init:{method:'GET',headers:{Accept:'application/json'}},inspect:r=>{if(!isFullJson(r))fail('BROWSER_ROUTER_UNAVAILABLE');return true;}});
   route=parseUniqueJson(new TextDecoder('utf-8',{fatal:true}).decode(bytes),{maxChars:8192,maxDepth:16});
   if(route?.inference!=='configured'||route.routerBase!=='/api/v1'||route.publisherFunded!==true||route.byok!==false||!['hosted','self_hosted'].includes(route.backend)||route.provider!==undefined&&!(route.backend==='hosted'?['openai','gemini','groq','openrouter']:['self_hosted']).includes(route.provider)||typeof route.model!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,99}$/.test(route.model)||route.model==='mock-1'||typeof route.inferenceContractId!=='string'||!/^[a-f0-9]{64}$/.test(route.inferenceContractId))fail('BROWSER_ROUTER_UNAVAILABLE');
  }
 }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);controller.abort();}
 const publishedDefinition=structuredClone(network.definition),graphPin=await digest(publishedDefinition);
 const definition=structuredClone(publishedDefinition);
 if(canonical&&siteTools)for(const agent of definition.tools)if(adaptive||agent.name!=='planner')agent.tools=[...agent.tools,{url:SITE_TOOLS_REF}];
 if(adaptive){definition.max_steps=limits.maxSteps;for(const agent of definition.tools)if(agent.max_steps!==undefined)agent.max_steps=Math.min(agent.max_steps,limits.maxSteps);
 const planner=definition.tools[0];planner.instructions='You are the front agent. Answer ordinary objectives directly when sufficient. Use only necessary offered tools; for current workspace facts read the exact website state. Delegate only when materially helpful. Never require all roles. Stay within '+limits.maxModelCalls+' total model calls including specialist calls; report missing evidence and distinguish model inference from deterministic computation and observed state. No unapproved action or peer contact.';
 planner.function.description='Choose the smallest sufficient execution path for the objective.';}
 const executionGraphPin=await digest(definition);
 const model=modelAdapter?.approvedModel??route.model,contract=route?.inferenceContractId;
 const preview=Object.freeze({objective,model,router:modelAdapter?.endpoint??origin+'/api/v1',provider:modelAdapter?.providerLabel??route?.provider??'publisher_unspecified',backend:modelAdapter?'browser_direct':route.backend,...(contract?{inferenceContractId:contract}:{}),graphPin,executionGraphPin,executionProfile:canonical?executionProfile:'specialized',...(modelAdapter?.limits?{providerLimits:modelAdapter.limits}:{}),artifactDigests:network.artifactDigests,runtimeCommit:runtimeIdentity.commit,network:network.name,front:network.frontMan,limits,actionPolicy:Object.freeze(siteTools?{registeredSiteActions:3,externalWrites:'human_confirmed_local_only'}:{registeredSiteActions:0,externalWrites:'disabled'}),...(evidence?{evidence}:{}),...(peerUrl?{peerUrl,peerBinding:callerPeerUrl===undefined?'publisher':'caller'}:{})});
 let consumed=false;
 return Object.freeze({preview,async run({signal,onEvent,decidePeer}={}){
  if(consumed)fail('BROWSER_PLAN_CONSUMED');consumed=true;
  let attempted=0,responses=0,inspector;
  try{
   const assertCurrent=()=>{if(signal?.aborted)fail('CANCELLED');if(!current())fail('EVIDENCE_STALE');};assertCurrent();
   const base=modelAdapter??createProviderAdapter({origin,model,fetchImpl:(url,init)=>{assertCurrent();if(url!==origin+'/api/v1/chat/completions')fail('BROWSER_ROUTER');return fetchImpl(url,{...init,headers:{...init.headers,'X-Sutra-Inference-Contract':contract}});}});
   let groundedRead=false;
   const observe=event=>{if(evidence&&event.kind==='tool'&&event.phase==='end'&&event.tool==='mcp_inspect_evidence'&&event.status==='ok')groundedRead=true;onEvent?.(event);};
   const adapter=Object.freeze({...base,async chat(input){assertCurrent();attempted++;try{
    const response=await base.chat(input);responses++;assertCurrent();
    if(evidence)for(const call of response.toolCalls??[]){
     if(call.function?.name!=='critic')continue;
     let args;try{args=parseUniqueJson(call.function.arguments,{maxChars:8000,maxDepth:16});}catch{throw new RuntimeError('EVIDENCE_CRITIC_ARGUMENTS','Critique arguments invalid.');}
     if(!groundedRead||typeof args?.request!=='string'||!args.request.includes(evidence.quote))throw new RuntimeError('EVIDENCE_CRITIC_UNGROUNDED','Critique requires a completed approved span read and its exact quote.');
    }
    return response;
   }catch(error){assertCurrent();throw error;}}});
   const request=evidence?objective+'\nApproved evidence coordinates: '+JSON.stringify({sourceId:evidence.sourceId,start:evidence.start,end:evidence.end}):objective;
   if(peerUrl){
    const peerOrigin=new URL(peerUrl).origin;
    inspector=createConsentInspector({decide(contact,options){
     const expected=contact.kind==='peer_manifest'?'/agents/agent-manifest.json':contact.kind==='peer_graph'?'/agents/checklist.network.json':null;
     if(!expected||contact.origin!==peerOrigin||contact.resource!==peerOrigin+expected||contact.network!=='checklist')return 'deny';
     return typeof decidePeer==='function'?decidePeer(contact,options):'deny';
    },onEvent:e=>onEvent?.({kind:'peer_consent',phase:e.type,status:e.decision??e.status,origin:e.origin})});
   }
   const result=await runNetwork({definition,name:network.name,frontMan:network.frontMan,request,model:adapter,limits,signal,onEvent:observe,...(evidence?{workspaceEvidence:{selection:selected,assertCurrent:current}}:{}),...(siteTools?{siteTools}:{}),...(inspector?{peerRuntime:{inspector,fetchImpl}}:{})});
   assertCurrent();
   if(evidence){
    const reads=result.events.filter(e=>e.kind==='tool'&&e.phase==='end'&&e.tool==='mcp_inspect_evidence'&&e.status==='ok');
    const readIndex=result.events.indexOf(reads[0]),criticIndex=result.events.findIndex(e=>e.kind==='agent'&&e.phase==='start'&&e.agent==='critic');
    if(reads.length!==1||criticIndex<=readIndex)fail('BROWSER_EVIDENCE_MISSING');
   }
   if(canonical&&!adaptive){
    for(const role of canonicalRoles)if(!result.events.some(e=>e.kind==='agent'&&e.phase==='end'&&e.agent===role&&e.status==='ok'))fail('BROWSER_ROLE_COVERAGE');
    const grounded=result.events.some(e=>e.kind==='tool'&&e.phase==='end'&&['mcp_website_read_workspace','mcp_website_review_living_version','mcp_website_get_sutra_capabilities','mcp_website_list_knowledge_links','mcp_website_inspect_knowledge_link'].includes(e.tool)&&e.status==='ok');
    if(!grounded)fail('BROWSER_SITE_GROUNDING_MISSING');
    const coordinatorStart=result.events.findIndex(e=>e.kind==='agent'&&e.phase==='start'&&e.agent==='coordinator');
    const specialistEnds=canonicalRoles.slice(1,5).map(role=>result.events.findIndex(e=>e.kind==='agent'&&e.phase==='end'&&e.agent===role&&e.status==='ok'));
    if(coordinatorStart<0||specialistEnds.some(index=>index<0||index>coordinatorStart))fail('BROWSER_COORDINATION_ORDER');
   }else if(!adaptive&&peerUrl){
    const peerOrigin=new URL(peerUrl).origin;if(!['checklist','source_select'].every(agent=>result.events.some(e=>e.kind==='agent'&&e.phase==='end'&&e.agent===agent&&e.origin===peerOrigin&&e.status==='ok')))fail('BROWSER_PEER_DELEGATION_MISSING');
   }else if(!adaptive&&!result.events.some(e=>e.kind==='agent'&&e.phase==='end'&&e.agent==='critic'&&e.status==='ok'))fail('BROWSER_DELEGATION_MISSING');
   const reviewed=evidence?admitReviewedAnswer(result.text,evidence):null;
   const receipt=createBrowserRunReceipt({preview,result,consentEvents:inspector?.exportEvents()??[]});
   return Object.freeze({receipt,text:reviewed?.text??result.text,...(reviewed?{claims:reviewed.claims}:{}),modelCalls:result.modelCalls,agentCalls:result.agentCalls,graphPin,qualification:adaptive?'Adaptive browser execution used only observed roles under the selected call ceiling. Model output is candidate information, not evidence or authority.':canonical?'Canonical six-role SUTRA network executed in this browser. Website writes remain human-confirmed proposals; peer output and model inference are not empirical truth.':peerUrl?'Candidate peer critique; peer graph executed in this browser using caller router; no verified external evidence.':evidence?'Candidate interpretation of one approved span; no empirical verification or new evidence acquisition.':'Candidate investigation plan only; no external evidence acquired or verified.'});
  }catch(error){
   const code=signal?.aborted?'CANCELLED':typeof error?.code==='string'&&/^[A-Z_]{1,60}$/.test(error.code)?error.code:typeof error?.message==='string'&&/^[A-Z_]{1,60}$/.test(error.message)?error.message:'BROWSER_RUN_FAILED';
   const safe=new RuntimeError(code,'Browser run stopped; no completed result is claimed.');
   safe.dispatch=Object.freeze({attempted,responses,outcome:attempted===0?'none_attempted':responses===attempted?'transport_completed':'outcome_unknown',billing:attempted?'unverified':'no_attempt'});
   throw safe;
  }finally{inspector?.clearSession();}
 }});
}
