// One-time, cancellable contact approval. No persistent grants, no HTML
// interpretation, no automatically accepted requests. A queued request is
// never silently approved; simultaneous requests fail closed.
export function mountApprovalDialog(){
 const dialog=document.getElementById('contact-approval'),heading=document.getElementById('approval-title'),details=document.getElementById('approval-details'),allow=document.getElementById('approval-allow'),deny=document.getElementById('approval-deny');
 let pending=null;
 function settle(value){
  const p=pending;if(!p)return;pending=null;p.signal?.removeEventListener('abort',p.abort);
  if(dialog.open)dialog.close();details.textContent='';heading.textContent='External contact';p.resolve(value);
 }
 allow.addEventListener('click',()=>settle('allow'));deny.addEventListener('click',()=>settle('deny'));
 dialog.addEventListener('cancel',e=>{e.preventDefault();settle('deny');});
 dialog.addEventListener('close',()=>{if(!dialog.open)settle('deny');});
 function request({title,lines,signal}){
   if(pending||signal?.aborted)return Promise.resolve('deny');
   heading.textContent=title;details.textContent=lines.join('\n');
   return new Promise(resolve=>{
    const abort=()=>settle('deny');pending={resolve,signal,abort};signal?.addEventListener('abort',abort,{once:true});
    if(signal?.aborted){abort();return;}
    try{dialog.showModal();deny.focus();}catch{settle('deny');}
   });
 }
 return Object.freeze({
  request,
  decide(contact,{signal}={}){
   const kind=contact.kind;
   const title=kind==='mcp_call'?'Approve a public MCP query':kind==='mcp_discovery'?'Approve MCP discovery':'Approve public agent metadata';
   const lines=['Destination: '+(contact.resource??contact.origin),'Purpose: '+contact.purpose];
   if(contact.network)lines.push('Network: '+contact.network);
   if(kind==='mcp_call')lines.push('Tool: '+contact.preview['tool name'],'Exact query: '+contact.preview['query text'],'Only the approved query and protocol metadata will be sent. No provider credential or cookies.');
   else if(kind==='mcp_discovery')lines.push('Initialize, acknowledge, and list the fixed read-only tool. No question or provider credentials are sent.');
   else lines.push('Public metadata only. No question, cookies or provider credentials are sent.');
   return request({title,lines,signal});
  },
  cancel(){settle('deny');}
 });
}
