// New consumer orchestration: no legacy frontend dependency.
import {loadLocalNetwork,runNetwork} from '../../../../packages/sutra-runtime/index.js';
import {readBoundedResponse,isFullJson} from '../../../../packages/sutra-runtime/bounded-response.js';
import {parseUniqueJson} from '../../../../packages/sutra-runtime/strict-json.js';
import {createProviderAdapter} from '../../../../packages/sutra-inference/client.js';
import {createBrowserByokAdapter} from '../../../../packages/sutra-inference/browser-byok.js';
import {createDecisionSiteTools} from './decision-tools.mjs';
const validModel=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/.test(v)&&v!=='mock-1';
async function publicAdapter(origin,signal){const {bytes}=await readBoundedResponse({url:origin+'/api/status',signal,maxBytes:8192,init:{method:'GET',headers:{Accept:'application/json'}},inspect:r=>{if(!isFullJson(r))throw Error('PUBLIC_ROUTE_UNAVAILABLE');return true;}});
 const r=parseUniqueJson(new TextDecoder('utf-8',{fatal:true}).decode(bytes),{maxChars:8192,maxDepth:16});
 if(r.inference!=='configured'||r.routerBase!=='/api/v1'||r.publisherFunded!==true||r.byok!==false||!['hosted','self_hosted'].includes(r.backend)||!validModel(r.model)||typeof r.inferenceContractId!=='string'||!/^[a-f0-9]{64}$/.test(r.inferenceContractId))throw Error('PUBLIC_ROUTE_UNAVAILABLE');
 return createProviderAdapter({origin,model:r.model,fetchImpl:(url,init)=>{if(url!==origin+'/api/v1/chat/completions')throw Error('ROUTE_MISMATCH');return fetch(url,{...init,headers:{...init.headers,'X-Sutra-Inference-Contract':r.inferenceContractId}});}});
}
export async function executeSession({origin,mode,question,byok,approvedInputs,signal,onEvent,onReady}){
 if(!['public','byok'].includes(mode)||typeof question!=='string'||!question.trim()||question.length>1000)throw Error('SESSION_INPUT');
 const controller=new AbortController(),cancel=()=>controller.abort();signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();const deadline=setTimeout(cancel,65000);let adapter;
 try{const decision=approvedInputs===undefined?null:createDecisionSiteTools({approvedInputs,signal:controller.signal});
 const graph=await loadLocalNetwork({baseUrl:origin+'/agents/',networkName:decision?'consumer_decision':'consumer',expectedOrigin:origin,allowSiteTools:!!decision,signal:controller.signal});
 if(graph.frontMan!=='planner')throw Error('NETWORK_FRONT');
 adapter=mode==='byok'?createBrowserByokAdapter({...byok,maxCalls:8}):await publicAdapter(origin,controller.signal);
 onReady?.({model:adapter.approvedModel,roles:graph.definition.tools.map(t=>t.name)});
 const result=await runNetwork({definition:graph.definition,name:graph.name,frontMan:graph.frontMan,request:question,model:adapter,signal:controller.signal,onEvent,...(decision?{siteTools:decision.siteTools}:{}),limits:{maxDepth:2,maxAgents:3,maxModelCalls:8,maxSteps:4,concurrency:2,timeoutMs:60000,maxToolCalls:6}});
 if(!decision)return result;
 const groundedDecision=decision.getResult();
 if(!groundedDecision)throw Error('DECISION_TOOL_REQUIRED');
 if(result.agentCalls<2)throw Error('DECISION_DELEGATION_REQUIRED');
 return {...result,groundedDecision};
 }finally{clearTimeout(deadline);signal?.removeEventListener('abort',cancel);adapter?.revoke?.();controller.abort();}
}
