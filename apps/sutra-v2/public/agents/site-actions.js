// Sponsor-compatible SUTRA page actions. The page installs the trusted hook;
// this module contains no credentials and does not persist visitor data.
const empty={type:'object',properties:{},additionalProperties:false};
const question={type:'object',properties:{question:{type:'string',minLength:1,maxLength:2000}},required:['question'],additionalProperties:false};
const hook=()=>{const value=globalThis.__SUTRA_AGENT_ACTIONS__;if(!value)throw new Error('SUTRA page actions are not ready.');return value;};
const publicCapabilities=async()=>{
 const response=await fetch(new URL('./agent-manifest.json',import.meta.url),{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
 if(!response.ok)throw new Error('Public SUTRA manifest is unavailable.');
 const manifest=await response.json();
 return {brand:String(manifest.brand||'SUTRA'),networks:(manifest.networks||[]).map(x=>String(x.name)).slice(0,16),runtime:String(manifest.deployment?.runtime||'/runtime.js'),directByok:manifest.deployment?.direct_byok===true,publicMcpFacade:manifest.deployment?.public_mcp_facade===true,authority:'NONE'};
};
export function registerActions(actions){
 actions.register({name:'read_workspace',description:'Read bounded non-secret state from the current SUTRA page. No API key, raw private source text, session secret or hidden model message is returned.',effect:'read',inputSchema:empty,execute:()=>hook().readWorkspace()});
 actions.register({name:'review_living_version',description:'Run SUTRA deterministic six-role living-knowledge review on the exact current evaluated version. This performs no model request and changes nothing.',effect:'read',inputSchema:empty,execute:()=>hook().reviewLivingVersion()});
 actions.register({name:'propose_question_revision',description:'Call only when the visitor asks to change the investigation question. The runtime must obtain visitor confirmation before this local draft write executes. It changes only the editable question draft, not retained evidence or a reviewed version.',effect:'write',inputSchema:question,execute:args=>hook().applyQuestion(args.question)});
 actions.register({name:'get_sutra_capabilities',description:'Read SUTRA public browser-agent publication metadata and runtime capabilities. This contains only public site information.',effect:'read',inputSchema:empty,execute:publicCapabilities});
}
