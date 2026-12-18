// New consumer orchestration: no legacy frontend dependency.
import {loadLocalNetwork,runNetwork} from '../../../../packages/sutra-runtime/index.js';
import {createProviderAdapter} from '../../../../packages/sutra-inference/client.js';
import {createBrowserByokAdapter} from '../../../../packages/sutra-inference/browser-byok.js';
import {createDecisionSiteTools} from './decision-tools.mjs';
import {admitPublicStatus,readPublicStatus} from './public-status.mjs';
import {linkPeer,peerInvocation,peerSelections,admitComposedPeer} from './peer.mjs';
import {bindWorkspaceTool,createWorkspaceTools} from './workspace-tools.mjs';
import {bindMcp,createMcpSession} from './mcp.mjs';
import {loadComposedStarter} from './studio.mjs';
async function publicAdapter(origin,signal,routePin=null){const r=await readPublicStatus({origin,signal});
 if(!admitPublicStatus(r,Date.now()))throw Error('PUBLIC_ROUTE_UNAVAILABLE');
 let fixed=null;
 if(routePin!==null){
  const declared=r.publicIntegrated?.comparisonRoute;
  if(r.provider!=='publisher_pool'||!routePin||routePin.provider!==declared?.provider||routePin.model!==declared?.model||routePin.header!==declared?.requestHeader||routePin.value!==declared?.requestValue||declared?.fallback!==false)throw Error('PUBLIC_ROUTE_PIN_MISMATCH');
  fixed=Object.freeze({provider:declared.provider,model:declared.model,header:declared.requestHeader,value:declared.requestValue});
 }
 const adapter=createProviderAdapter({origin,model:r.model,fetchImpl:(url,init)=>{if(url!==origin+'/api/v1/chat/completions')throw Error('ROUTE_MISMATCH');if(!admitPublicStatus(r,Date.now()))throw Error('PUBLIC_ROUTE_UNAVAILABLE');const headers={...init.headers,'X-Sutra-Inference-Contract':r.inferenceContractId};if(r.publicFree||r.publicIntegrated?.qualification==='operator-attested-free-pool')headers['X-Sutra-Public-Free']='v1';if(fixed)headers[fixed.header]=fixed.value;return fetch(url,{...init,headers});}});
 const providerLabel=fixed?.provider??(r.provider==='publisher_pool'?r.providers.map(x=>x.provider+' / '+x.model).join(' → '):r.provider);
 return {...adapter,...(fixed?{approvedModel:fixed.model}:{}),providerLabel,routeRef:fixed?'public:'+r.inferenceContractId+':'+fixed.provider+':'+fixed.model:'public:'+r.inferenceContractId};
}
export async function executeSession({origin,mode,question,byok,approvedInputs,peer,workspaceTool=false,offerWorkspaceTool=false,mcp,includePeerContributions=false,includePeerReadEvaluation=false,includeLocalContributions=false,localSelection=null,publicRoutePin=null,limits=null,signal,onEvent,onReady}){
 if(!['public','byok'].includes(mode)||typeof question!=='string'||!question.trim()||question.length>1000||publicRoutePin!==null&&mode!=='public')throw Error('SESSION_INPUT');
 if(localSelection&&(mode!=='byok'||approvedInputs!==undefined||workspaceTool||mcp))throw Error('STUDIO_RUN_COMBINATION');
 if(limits!==null&&(!limits||typeof limits!=='object'||Array.isArray(limits)||Object.keys(limits).some(k=>!['maxModelCalls','maxToolCalls','maxTotalCalls'].includes(k))||!Number.isSafeInteger(limits.maxModelCalls??8)||!Number.isSafeInteger(limits.maxToolCalls??6)||!Number.isSafeInteger(limits.maxTotalCalls??14)||limits.maxModelCalls<1||limits.maxModelCalls>8||limits.maxToolCalls<1||limits.maxToolCalls>6||limits.maxTotalCalls<1||limits.maxTotalCalls>14))throw Error('SESSION_LIMITS');
 const runLimits={maxDepth:peer?3:2,maxAgents:peer?8:3,maxModelCalls:limits?.maxModelCalls??8,maxSteps:4,concurrency:1,timeoutMs:60000,maxToolCalls:limits?.maxToolCalls??6,maxTotalCalls:limits?.maxTotalCalls??14};
 const controller=new AbortController(),cancel=()=>controller.abort();signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();const deadline=setTimeout(cancel,65000);let adapter,mcpSession;
 try{if(mcp&&approvedInputs!==undefined)throw Error('MCP_REQUIRES_GENERAL_TASK');if(mcp)mcpSession=createMcpSession(mcp);
 const decision=approvedInputs===undefined?null:createDecisionSiteTools({approvedInputs,signal:controller.signal});
 const selectedPeers=peer?peerSelections(peer.selection):[];
 if(localSelection&&selectedPeers.length)admitComposedPeer(selectedPeers);
 const graph=localSelection?await loadComposedStarter(localSelection):await loadLocalNetwork({baseUrl:origin+'/agents/',networkName:decision?'consumer_decision':'consumer',expectedOrigin:origin,allowSiteTools:!!decision,signal:controller.signal});
 if(graph.frontMan!=='planner')throw Error('NETWORK_FRONT');
 adapter=mode==='byok'?(byok?.createAdapter?await byok.createAdapter({signal:controller.signal,localComposition:graph.identity??null,composedPeer:localSelection?selectedPeers[0]??null:null}):createBrowserByokAdapter({...byok,maxCalls:8})):await publicAdapter(origin,controller.signal,publicRoutePin);
 if(controller.signal.aborted)throw Error('CANCELLED');
 onReady?.({model:adapter.approvedModel,provider:adapter.providerLabel,routeRef:adapter.routeRef??(mode+':'+adapter.providerLabel+':'+adapter.approvedModel),roles:graph.definition.tools.map(t=>t.name),localComposition:graph.identity??null});
 const connected=peer?linkPeer(graph.definition,selectedPeers,{name:graph.name,local:!!localSelection}):graph.definition;
 const workspace=!decision&&(workspaceTool||offerWorkspaceTool&&!localSelection&&!peer&&!mcp)?createWorkspaceTools(graph,controller.signal):null;
 const withWorkspace=workspace?bindWorkspaceTool(connected,{required:workspaceTool}):connected;
 const definition=mcpSession?bindMcp(withWorkspace,mcpSession.options.url,mcpSession.options.toolProfile):withWorkspace;
 // Hash the actual root JSON passed to the runtime, not the original public artifact.
 const boundRootGraphDigest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(definition)))),b=>b.toString(16).padStart(2,'0')).join('');
 if(controller.signal.aborted)throw Error('CANCELLED');
 const peerRuntime=peer?peerInvocation(selectedPeers,peer.decide):undefined;
 const result=await runNetwork({definition,name:graph.name,frontMan:graph.frontMan,request:question,model:adapter,signal:controller.signal,onEvent,retryLocalHandoff:mode==='public'&&!peer&&!mcp&&!decision&&!localSelection,includePeerContributions:!!peer&&includePeerContributions===true,includePeerReadEvaluation:!!peer&&includePeerReadEvaluation===true,includeLocalContributions:!!localSelection&&includeLocalContributions===true,includeMcpObservations:!!mcp&&mcp.includeObservations===true,...(decision?{siteTools:decision.siteTools}:workspace?{siteTools:workspace.siteTools}:{}),...(peerRuntime?{peerRuntime,requiredPeerUrls:selectedPeers.map(s=>s.peerUrl)}:{}),...(mcpSession?{thirdPartyMcp:mcpSession.options}:{}),limits:runLimits});
 if(peer&&(result.completedPeerInvocations?.length!==selectedPeers.length||selectedPeers.some(s=>!result.completedPeerInvocations.some(r=>r.peerUrl===s.peerUrl&&r.digests.manifest===s.digests.manifest&&r.digests.definition===s.digests.definition))))throw Error('PEER_INVOCATION_REQUIRED');
 const workspaceMetadata=workspace?.getResult();
 if(workspaceTool&&workspace&&!workspaceMetadata)throw Error('WORKSPACE_TOOL_REQUIRED');
 const mcpRead=mcpSession?.completed();if(mcpSession&&!mcpRead)throw Error('MCP_INVOCATION_REQUIRED');
 const publication=localSelection?null:Object.freeze({name:graph.name,front:graph.frontMan,digests:graph.artifactDigests});
 if(localSelection){const completedRoles=graph.identity.roles.filter(role=>result.events.some(e=>e.kind==='agent'&&e.phase==='end'&&e.status==='ok'&&e.agent===role&&e.origin==='sutra-local'&&e.network===graph.name));if(completedRoles.length!==graph.identity.roles.length)throw Error('STUDIO_CONTRIBUTION_REQUIRED');return {...result,publication,boundRootGraphDigest,localComposition:{...graph.identity,completedRoles}};}
 if(!decision)return {...result,publication,boundRootGraphDigest,...(workspaceMetadata?{workspaceMetadata}:{}),...(mcpRead?{mcpRead}:{})};
 const groundedDecision=decision.getResult();
 if(!groundedDecision)throw Error('DECISION_TOOL_REQUIRED');
 // The exact local read is the grounding requirement. Analyst/critic remain
 // available to the planner, but a healthy grounded answer must not fail only
 // because the selected provider chose to synthesize directly after the read.
 return {...result,publication,boundRootGraphDigest,groundedDecision};
 }finally{clearTimeout(deadline);signal?.removeEventListener('abort',cancel);adapter?.revoke?.();mcpSession?.revoke();controller.abort();}
}


export async function executeDirectResponse({origin,mode,question,byok,publicRoutePin=null,signal,onReady}={}){
 if(!['public','byok'].includes(mode)||typeof question!=='string'||!question.trim()||question.length>1000||publicRoutePin!==null&&mode!=='public')throw Error('SESSION_INPUT');
 const controller=new AbortController(),cancel=()=>controller.abort();signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();const deadline=setTimeout(cancel,65000);let adapter;
 try{
  adapter=mode==='byok'?(byok?.createAdapter?await byok.createAdapter({signal:controller.signal,localComposition:null,composedPeer:null}):createBrowserByokAdapter({...byok,maxCalls:1})):await publicAdapter(origin,controller.signal,publicRoutePin);
  if(controller.signal.aborted)throw Error('CANCELLED');
  const routeRef=adapter.routeRef??(mode+':'+adapter.providerLabel+':'+adapter.approvedModel);
  onReady?.({model:adapter.approvedModel,provider:adapter.providerLabel,routeRef,roles:[]});
  const result=await adapter.chat({messages:[{role:'user',content:question}],tools:[],signal:controller.signal});
  if(controller.signal.aborted)throw Error('CANCELLED');
  if(!result||typeof result.content!=='string'||!result.content.trim()||result.finishReason!=='stop'||(result.toolCalls?.length??0)!==0)throw Error('DIRECT_INCOMPLETE');
  const reportedTokens=Number.isSafeInteger(result.usage?.total_tokens)?result.usage.total_tokens:null;
  return Object.freeze({text:result.content,modelCalls:1,toolCalls:0,reportedTokens,events:Object.freeze([]),routeRef,provider:adapter.providerLabel,model:adapter.approvedModel});
 }finally{clearTimeout(deadline);signal?.removeEventListener('abort',cancel);adapter?.revoke?.();controller.abort();}
}
