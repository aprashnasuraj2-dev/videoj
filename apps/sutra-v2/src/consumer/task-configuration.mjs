// Read-only preflight summary. It is not a route admission or consent decision.
export function describeTaskConfiguration({mode,local,peers=[],workspaceTool=false,mcp=null,decision=false,account}={}){
 const lines=['Configuration snapshot — not execution or approval. Refresh after changes.'];
 if(mode==='local')return [...lines,'No provider: zero model inference. Network inspection, task preparation and deterministic tools remain available.'];
 if(local){
  lines.push('Local '+local.source+' network: '+local.name,'Declared roles: '+local.roles.join(', '),'Reviewed graph SHA-256: '+local.digests.definition);
  if(mode!=='byok'||decision||peers.length>1||workspaceTool||mcp)lines.push('Incompatible selection: local teams require BYOK with at most one inspected external leaf, without site tools, MCP or comparison review.');
  if(peers.length===1)lines.push('Combined profile requires one inspected leaf with no declared tools; exact peer pins and separate contact approvals remain mandatory.');
 }else lines.push('Published default network: '+(decision?'consumer_decision':'consumer')+' (planner, analyst, critic; actual publication is loaded at run time).');
 if(peers.length)for(const peer of peers)lines.push('Selected external specialist: '+peer.front+' @ '+peer.origin+' / '+peer.name+' (not invoked; contact approvals required)');
 if(workspaceTool)lines.push('Selected site action: public workspace metadata.');
 if(mcp){let destination='unresolved destination';try{const u=new URL(mcp.url);if(!u.username&&!u.password&&!u.search&&!u.hash&&u.protocol==='https:')destination=u.origin;}catch{}lines.push('Selected public MCP read: '+destination+'; exact endpoint and query require approval.');}
 if(decision)lines.push('Selected exact comparison review: approved values only; general peer and workspace selections are not used.');
 if(mode==='byok'){
  const a=account;
  lines.push(a?.account?'Selected account model: '+a.account.provider+' / '+(a.account.model||'no exact model selected'):'No connected account.');
  if(a){lines.push('Routing policy: '+a.strategy+'; exact route resolved at run time.','Configured maximum attempts: '+(Number.isInteger(a.maxCalls)?a.maxCalls:'invalid')+'; output tokens per request: '+(Number.isInteger(a.maxOutput)?a.maxOutput:'invalid')+'.');
   for(const role of a.roleOverrides)lines.push('Configured role override: '+role.role+' — '+role.label);
   lines.push(a.fallback?'Initial quota fallback selected; exact alternate requires approval.':'No alternate quota fallback selected.');
   lines.push(a.allowPaid?'Paid routes permitted by account setting; charges may apply.':'Paid-route permission not selected; pricing and actual entitlement are not established by this preview.');
   if(local&&(a.strategy!=='manual'||a.roleOverrides.length||a.fallback))lines.push('Incompatible local route settings: choose Manual, no role override, no fallback.');
  }
 }else lines.push('Public AI: publisher route is resolved and admitted at run time; availability and entitlement are not established by this preview.');
 return lines;
}
