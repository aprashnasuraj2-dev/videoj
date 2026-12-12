// Browser-observed execution metadata, not a signed proof or replay of AI output.
// Explicit allowlist: no question, answer, tool arguments, instructions, keys,
// provider messages, raw trace, model reasoning, or arbitrary result fields.
const reject=()=>{throw Error('EXECUTION_RECORD_INVALID');};
const digest=v=>{if(typeof v!=='string'||!/^[a-f0-9]{64}$/.test(v))reject();return v;};
const name=v=>{if(typeof v!=='string'||!/^[A-Za-z][A-Za-z0-9_]{0,79}$/.test(v))reject();return v;};
const count=(v,max)=>{if(!Number.isSafeInteger(v)||v<0||v>max)reject();return v;};
const endpoint=(v,originOnly=false)=>{
 if(typeof v!=='string'||v.length>2048)reject();
 let u;try{u=new URL(v);}catch{reject();}
 if(u.username||u.password||u.search||u.hash||!(u.protocol==='https:'||u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname))||originOnly&&u.origin!==v)reject();
 return originOnly?u.origin:u.href;
};
const pins=x=>({manifest:digest(x?.manifest),definition:digest(x?.definition)});
export function createExecutionRecord({mode,graph,result,activity}){
 if(!['public','byok'].includes(mode)||!result||!activity)reject();
 const local=result.localComposition??null;if(local?(mode!=='byok'||graph!==null):!graph)reject();
 const selected=result.completedPeerInvocations??[];
 if(!Array.isArray(selected)||selected.length>2)reject();
 const peers=selected.map(p=>({network:name(p.name),front:name(p.front),origin:endpoint(p.origin,true),digests:pins(p.digests)}));
 const record={
  profile:local?(peers.length?'sutra-execution-record/v3':'sutra-execution-record/v2'):'sutra-execution-record/v1',authority:'browser-observed-metadata-only',mode,
  publication:local?null:{network:name(graph.name),front:name(graph.front),digests:pins(graph.digests)},
  counts:{agentInvocations:count(result.agentCalls,8),logicalModelCalls:count(result.modelCalls,8),observedToolInvocations:count(activity.tools,64)},
  completedSpecialists:peers,
  publicWorkspaceRead:!!result.workspaceMetadata,
  publicMcpRead:null,
  exactLocalDecisionRead:!!result.groundedDecision
 };
 if(local){const roles=local.roles,expected=roles?.length===3?['planner','specialist','critic']:['planner','specialist'];if(!['generated','imported'].includes(local.source)||local.front!=='planner'||JSON.stringify(roles)!==JSON.stringify(expected)||JSON.stringify(local.completedRoles)!==JSON.stringify(expected)||peers.length>1||result.workspaceMetadata||result.groundedDecision||result.mcpRead||result.boundRootGraphDigest===undefined)reject();if(peers.length&&(record.counts.agentInvocations<roles.length+1||record.counts.logicalModelCalls<roles.length+1))reject();record.localComposition={network:name(local.name),front:'planner',source:local.source,digests:{...pins(local.digests),links:digest(local.digests.links)},roles:[...roles],completedRoles:[...local.completedRoles]};}
 if(result.boundRootGraphDigest!==undefined)record.boundRootGraphDigest=digest(result.boundRootGraphDigest);
 if(result.mcpRead){
  const m=result.mcpRead;
  if(!['2025-06-18','2025-11-25','2026-07-28'].includes(m.protocolVersion)||!['public_records','public_search'].includes(m.toolProfile)||m.truthStatus!=='unverified')reject();
  record.publicMcpRead={origin:endpoint(m.origin,true),endpoint:endpoint(m.endpoint),protocolVersion:m.protocolVersion,toolProfile:m.toolProfile,completedReads:count(m.reads,8),truthStatus:'unverified'};
  if(new URL(record.publicMcpRead.endpoint).origin!==record.publicMcpRead.origin||record.publicMcpRead.completedReads===0)reject();
 }
 return record;
}
