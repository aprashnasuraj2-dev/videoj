// Explicitly selected, stateless MCP 2025-06-18 public read profile.
// Reuse the bounded, consent-aware runtime; do not grant arbitrary tools.
import {createConsentInspector} from '../../../../packages/sutra-consent/index.js';
import {validateExternalMcpConfig} from '../../../../packages/sutra-runtime/external-mcp.js';
export function createMcpSession({url,decide}){
 const inspector=createConsentInspector({decide});
 const admitted=validateExternalMcpConfig({url,inspector});
 return Object.freeze({
  options:Object.freeze({url:admitted.url,inspector}),
  completed(){const count=inspector.exportEvents().filter(e=>e.type==='outcome'&&e.contactKind==='mcp_call'&&e.status==='completed').length;return count?Object.freeze({origin:admitted.origin,endpoint:admitted.url,reads:count,truthStatus:'unverified'}):null;},
  revoke(){inspector.clearSession();}
 });
}
export function bindMcp(definition,url){
 const graph=structuredClone(definition),front=graph.tools.find(a=>a.name==='planner');
 if(!front)throw Error('NETWORK_FRONT');
 front.tools.push({url});
 front.instructions+=' The visitor selected an external public read-only MCP source. Use its read_public tool once with a concise public query relevant to the task; do not send private identifiers, credentials or confidential text. Report the result as unverified third-party material, distinguish it from model interpretation and do not invent retrieval.';
 return graph;
}
export function mountMcpSelector(){
 const $=id=>document.getElementById(id);
 $('mcp-url').addEventListener('input',()=>{$('mcp-use').checked=false;});
 return Object.freeze({forRun(){
  if(!$('mcp-use').checked)return null;
  const url=$('mcp-url').value.trim();
  return {url,decide:async contact=>{
   const lines=contact.kind==='mcp_call'?
    ['Allow one public read at this MCP endpoint?',contact.resource,'Tool: '+contact.preview['tool name'],'Exact query: '+contact.preview['query text'],'Only this query and protocol metadata are sent; no provider key or cookies.']:
    ['Allow one MCP discovery sequence?',contact.resource,'Initialize, acknowledge, and list the fixed read-only tool. No question or provider credentials are sent.'];
   return confirm(lines.join('\n'))?'allow':'deny';
  }};
 }});
}
