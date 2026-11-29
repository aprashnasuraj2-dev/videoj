// Trusted-host coordinator for distinct resource authorities.
// It deliberately preserves accounting dimensions instead of converting them
// into one score. Reservations are conservative; partial admission can consume
// non-refundable quota even when a later dimension refuses.
const fail=(code,cause)=>{const e=Object.assign(Error('Resource governance refused ('+code+').'),{code});if(cause)e.cause=cause;throw e;};
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const closed=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value');});
const dense=(x,max)=>Array.isArray(x)&&x.length<=max&&Object.getPrototypeOf(x)===Array.prototype&&Reflect.ownKeys(x).length===x.length+1&&Array.from({length:x.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(x,String(i));return d?.enumerable&&Object.hasOwn(d,'value');}).every(Boolean);
const methods=(x,n)=>x===undefined||x!==null&&typeof x==='object'&&n.every(k=>typeof Object.getOwnPropertyDescriptor(x,k)?.value==='function');
const RESEARCH=new Set(['search','document','robots']);
function request(input={}){
 if(!plain(input)||!closed(input,['inference','research','disclosures']))fail('REQUEST');
 const inference=input.inference;
 if(inference!==null&&inference!==undefined&&!plain(inference))fail('REQUEST');
 if(!dense(input.research,16)||input.research.some(x=>!closed(x,['kind','bytes','costMicros'])||!RESEARCH.has(x.kind)))fail('REQUEST');
 if(!dense(input.disclosures,32)||input.disclosures.some(x=>!closed(x,['recipient','bytes','fields','exposureClass'])))fail('REQUEST');
 return input;
}
export function createResourceGovernance({inferenceAuthority,researchAuthorization,disclosureBudget}={}){
 if(!methods(inferenceAuthority,['reserve','settle','markUnknown','releaseBeforeEffect','snapshot'])||
    !methods(researchAuthorization,['assertActive','reserve','usage'])||
    !methods(disclosureBudget,['reserve','snapshot']))fail('CONFIG');
 const tickets=new WeakMap(),active=new Set();
 const snapshot=()=>Object.freeze({
  schema:'sutra-resource-governance/v1',
  qualification:'Dimensions remain separate. Counts, bytes, tokens, monetary micros and disclosure fields/bytes are not interchangeable and are never summed.',
  inference:inferenceAuthority?inferenceAuthority.snapshot():null,
  research:researchAuthorization?Object.freeze({...researchAuthorization.usage()}):null,
  disclosure:disclosureBudget?disclosureBudget.snapshot():null,
  activeTickets:active.size
 });
 function reserve(input){
  const x=request(input);let lease=null;
  // Inference first because it owns an explicit pre-effect release primitive.
  // Research and disclosure reservations are intentionally non-refundable.
  try{
   if(x.inference!==null&&x.inference!==undefined){
    if(!inferenceAuthority)fail('INFERENCE_UNAVAILABLE');
    lease=inferenceAuthority.reserve(x.inference);
   }
   if(x.research.length){
    if(!researchAuthorization)fail('RESEARCH_UNAVAILABLE');
    researchAuthorization.assertActive();
    for(const r of x.research)researchAuthorization.reserve(r.kind,{bytes:r.bytes,costMicros:r.costMicros});
   }
   if(x.disclosures.length){
    if(!disclosureBudget)fail('DISCLOSURE_UNAVAILABLE');
    for(const d of x.disclosures)disclosureBudget.reserve(d);
   }
  }catch(cause){
   if(lease&&inferenceAuthority){try{inferenceAuthority.releaseBeforeEffect(lease.leaseId);}catch{}}
   const e=Object.assign(Error('Resource governance refused (DIMENSION_REFUSED).'),{code:'DIMENSION_REFUSED',partialConservativeCharge:true,cause,snapshot:snapshot()});
   throw e;
  }
  const ticket=Object.freeze(Object.create(null));const state={leaseId:lease?.leaseId??null,terminal:false};tickets.set(ticket,state);active.add(ticket);
  return ticket;
 }
 function state(ticket){const s=tickets.get(ticket);if(!s)fail('TICKET');return s;}
 function terminal(ticket,kind,usage){
  const s=state(ticket);if(s.terminal)fail('TICKET_TERMINAL');
  if(s.leaseId&&inferenceAuthority){
   if(kind==='settled')inferenceAuthority.settle(s.leaseId,usage??{});
   else if(kind==='unknown')inferenceAuthority.markUnknown(s.leaseId);
   else inferenceAuthority.releaseBeforeEffect(s.leaseId);
  }
  s.terminal=true;active.delete(ticket);
  return snapshot();
 }
 return Object.freeze({
  reserve,
  settle:(ticket,usage)=>terminal(ticket,'settled',usage),
  markUnknown:ticket=>terminal(ticket,'unknown'),
  releaseBeforeEffect:ticket=>terminal(ticket,'refused'),
  snapshot
 });
}
