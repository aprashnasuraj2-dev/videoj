// Cross-site bridge deliberately exposes public read-only capability metadata only.
// Visitor workspace state, evidence, question drafts and writes never cross this bridge.
const empty={type:'object',properties:{},additionalProperties:false};
async function readPublicCapabilities(){
 const response=await fetch(new URL('../agent-manifest.json',import.meta.url),{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
 if(!response.ok)throw new Error('Public SUTRA manifest is unavailable.');
 const manifest=await response.json();
 return {brand:String(manifest.brand||'SUTRA'),networks:(manifest.networks||[]).map(x=>String(x.name)).slice(0,16),runtime:String(manifest.deployment?.runtime||'/runtime.js'),directByok:manifest.deployment?.direct_byok===true,publicMcpFacade:manifest.deployment?.public_mcp_facade===true,authority:'NONE'};
}
export function registerActions(actions){
 actions.register({name:'get_sutra_capabilities',description:'Read SUTRA public agent-network and browser-runtime capabilities. Public metadata only; no visitor or workspace state.',effect:'read',availability:'bridge',callerOrigins:['*'],inputSchema:empty,execute:readPublicCapabilities});
}
