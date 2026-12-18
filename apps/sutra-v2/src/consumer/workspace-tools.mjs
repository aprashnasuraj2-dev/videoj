// Read-only public publication data from the exact same-origin artifacts
// already admitted by loadLocalNetwork. No visitor private state or keys.
import {createLocalActionRegistry} from '../../../../packages/sutra-actions/index.js';
const name='website_read_workspace',description='Read the public SUTRA network identity, published agents and action names, and exact publication digests. No private workspace, user history, provider credentials or external retrieval.';
const schema={type:'object',properties:{},required:[],additionalProperties:false};
const empty=x=>x&&typeof x==='object'&&!Array.isArray(x)&&Reflect.ownKeys(x).length===0;
export function bindWorkspaceTool(definition,{required=true}={}){
 const result=structuredClone(definition),front=result.tools.find(x=>x.name==='planner');if(!front)throw Error('NETWORK_FRONT');
 front.tools.push({url:'/local/sutra-site'});
 front.instructions+=required?' The visitor explicitly requested a public workspace metadata read. Use website_read_workspace once and distinguish observed facts from interpretation.':' Use website_read_workspace when the user asks about SUTRA, its agents or its tools, or asks to use one of your tools without specifying which. It returns only published capability metadata. Do not use it for unrelated tasks or treat it as external evidence.';
 return result;
}
export function createWorkspaceTools(graph,signal){
 const data=Object.freeze({profile:'sutra-public-workspace/v1',network:graph.name,front:graph.frontMan,agents:graph.definition.tools.map(x=>x.name),description:graph.definition.metadata.description,publicActions:graph.publishedActions?.agentTools??[],artifactDigests:graph.artifactDigests,authority:'NONE'});
 let observed=false;
 const check=()=>{if(signal?.aborted)throw Error('CANCELLED');};
 const registry=createLocalActionRegistry([{name,effect:'read_local',destination:'Public SUTRA network metadata in this browser',description,validate:empty,execute:()=>{check();return data;}}]);
 return Object.freeze({getResult:()=>observed?data:null,siteTools:Object.freeze({async listTools(){check();return [{name,description,inputSchema:structuredClone(schema)}];},async callTool(n,args){check();if(n!==name||!empty(args)||observed)throw Error('WORKSPACE_TOOL_REFUSED');const proposal=registry.prepare(name,args);const result=await registry.execute(proposal.id);check();observed=true;return JSON.stringify(result);}})});
}
