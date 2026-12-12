// New consumer orchestration: no legacy frontend dependency.
import {loadLocalNetwork,runNetwork} from '../../../../packages/sutra-runtime/index.js';
import {readBoundedResponse,isFullJson} from '../../../../packages/sutra-runtime/bounded-response.js';
import {parseUniqueJson} from '../../../../packages/sutra-runtime/strict-json.js';
import {createProviderAdapter} from '../../../../packages/sutra-inference/client.js';
import {createBrowserByokAdapter} from '../../../../packages/sutra-inference/browser-byok.js';
import {createDecisionSiteTools} from './decision-tools.mjs';
import {admitPublicStatus} from './public-status.mjs';
import {linkPeer,peerInvocation,peerSelections,admitComposedPeer} from './peer.mjs';
import {bindWorkspaceTool,createWorkspaceTools} from './workspace-tools.mjs';
import {bindMcp,createMcpSession} from './mcp.mjs';
import {loadComposedStarter} from './studio.mjs';
async function publicAdapter(origin,signal){const {bytes}=await readBoundedResponse({url:origin+'/api/status',signal,maxBytes:8192,init:{method:'GET',headers:{Accept:'application/json'}},inspect:r=>{if(!isFullJson(r))throw Error('PUBLIC_ROUTE_UNAVAILABLE');return true;}});
 const r=parseUniqueJson(new TextDecoder('utf-8',{fatal:true}).decode(bytes),{maxChars:8192,maxDepth:16});
 if(!admitPublicStatus(r,Date.now()))throw Error('PUBLIC_ROUTE_UNAVAILABLE');
 const adapter=createProviderAdapter({origin,model:r.model,fetchImpl:(url,init)=>{if(url!==origin+'/api/v1/chat/completions')throw Error('ROUTE_MISMATCH');if(!admitPublicStatus(r,Date.now()))throw Error('PUBLIC_ROUTE_UNAVAILABLE');return fetch(url,{...init,headers:{...init.headers,'X-Sutra-Inference-Contract':r.inferenceContractId,'X-Sutra-Public-Free':'v1'}});}});
 return {...adapter,providerLabel:r.provider};
}
export async function executeSession({origin,mode,question,byok,approvedInputs,peer,workspaceTool=false,mcp,includePeerContributions=false,includeLocalContributions=false,localSelection=null,signal,onEvent,onReady}){
 if(!['public','byok'].includes(mode)||typeof question!=='string'||!question.trim()||question.length>1000)throw Error('SESSION_INPUT');
 if(localSelection&&(mode!=='byok'||approvedInputs!==undefined||workspaceTool||mcp))throw Error('STUDIO_RUN_COMBINATION');
 const controller=new AbortController(),cancel=()=>controller.abort();signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();const deadline=setTimeout(cancel,65000);let adapter,mcpSession;
 try{if(mcp&&approvedInputs!==undefined)throw Error('MCP_REQUIRES_GENERAL_TASK');if(mcp)mcpSession=createMcpSession(mcp);
 const decision=approvedInputs===undefined?null:createDecisionSiteTools({approvedInputs,signal:controller.signal});
 const selectedPeers=peer?peerSelections(peer.selection):[];
 if(localSelection&&selectedPeers.length)admitComposedPeer(selectedPeers);
 const graph=localSelection?await loadComposedStarter(localSelection):await loadLocalNetwork({baseUrl:origin+'/agents/',networkName:decision?'consumer_decision':'consumer',expectedOrigin:origin,allowSiteTools:!!decision,signal:controller.signal});
 if(graph.frontMan!=='planner')throw Error('NETWORK_FRONT');
 adapter=mode==='byok'?(byok?.createAdapter?await byok.createAdapter({signal:controller.signal,localComposition:graph.identity??null,composedPeer:localSelection?selectedPeers[0]??null:null}):createBrowserByokAdapter({...byok,maxCalls:8})):await publicAdapter(origin,controller.signal);
 if(controller.signal.aborted)throw Error('CANCELLED');
 onReady?.({model:adapter.approvedModel,provider:adapter.providerLabel,roles:graph.definition.tools.map(t=>t.name),localComposition:graph.identity??null});
 const connected=peer?linkPeer(graph.definition,selectedPeers,{name:graph.name,local:!!localSelection}):graph.definition;
 const workspace=workspaceTool&&!decision?createWorkspaceTools(graph,controller.signal):null;
 const withWorkspace=workspace?bindWorkspaceTool(connected):connected;
 const definition=mcpSession?bindMcp(withWorkspace,mcpSession.options.url,mcpSession.options.toolProfile):withWorkspace;
 // Hash the actual root JSON passed to the runtime, not the original public artifact.
 const boundRootGraphDigest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(definition)))),b=>b.toString(16).padStart(2,'0')).join('');
 if(controller.signal.aborted)throw Error('CANCELLED');
 const peerRuntime=peer?peerInvocation(selectedPeers,peer.decide):undefined;
 const result=await runNetwork({definition,name:graph.name,frontMan:graph.frontMan,request:question,model:adapter,signal:controller.signal,onEvent,includePeerContributions:!!peer&&includePeerContributions===true,includeLocalContributions:!!localSelection&&includeLocalContributions===true,includeMcpObservations:!!mcp&&mcp.includeObservations===true,...(decision?{siteTools:decision.siteTools}:workspace?{siteTools:workspace.siteTools}:{}),...(peerRuntime?{peerRuntime}:{}),...(mcpSession?{thirdPartyMcp:mcpSession.options}:{}),limits:{maxDepth:peer?3:2,maxAgents:peer?8:3,maxModelCalls:8,maxSteps:4,concurrency:selectedPeers.length>1||localSelection&&peer?1:2,timeoutMs:60000,maxToolCalls:6}});
 if(peer&&(result.completedPeerInvocations?.length!==selectedPeers.length||selectedPeers.some(s=>!result.completedPeerInvocations.some(r=>r.peerUrl===s.peerUrl&&r.digests.manifest===s.digests.manifest&&r.digests.definition===s.digests.definition))))throw Error('PEER_INVOCATION_REQUIRED');
 if(workspace&&!workspace.getResult())throw Error('WORKSPACE_TOOL_REQUIRED');
 const mcpRead=mcpSession?.completed();if(mcpSession&&!mcpRead)throw Error('MCP_INVOCATION_REQUIRED');
 const publication=localSelection?null:Object.freeze({name:graph.name,front:graph.frontMan,digests:graph.artifactDigests});
 if(localSelection){const completedRoles=graph.identity.roles.filter(role=>result.events.some(e=>e.kind==='agent'&&e.phase==='end'&&e.status==='ok'&&e.agent===role&&e.origin==='sutra-local'&&e.network===graph.name));if(completedRoles.length!==graph.identity.roles.length)throw Error('STUDIO_CONTRIBUTION_REQUIRED');return {...result,publication,boundRootGraphDigest,localComposition:{...graph.identity,completedRoles}};}
 if(!decision)return {...result,publication,boundRootGraphDigest,...(workspace?{workspaceMetadata:workspace.getResult()}:{}),...(mcpRead?{mcpRead}:{})};
 const groundedDecision=decision.getResult();
 if(!groundedDecision)throw Error('DECISION_TOOL_REQUIRED');
 if(result.agentCalls<2)throw Error('DECISION_DELEGATION_REQUIRED');
 return {...result,publication,boundRootGraphDigest,groundedDecision};
 }finally{clearTimeout(deadline);signal?.removeEventListener('abort',cancel);adapter?.revoke?.();mcpSession?.revoke();controller.abort();}
}
