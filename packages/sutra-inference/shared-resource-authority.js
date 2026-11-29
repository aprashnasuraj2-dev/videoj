// Shared provider-independent resource authority for cross-host orchestration.
// Tracks operational ceilings only: reservation count, estimated monetary cost,
// input bytes, output tokens and concurrency. Disclosure/exposure accounting is
// intentionally separate and must continue to use the consent disclosure ledger.
export class SharedResourceAuthorityError extends Error {
  constructor(code){super('Shared resource authority refused ('+code+').');this.name='SharedResourceAuthorityError';this.code=code;}
}
const fail=code=>{throw new SharedResourceAuthorityError(code);};
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const closed=(x,keys)=>{
  if(!plain(x))return false;
  const d=Object.getOwnPropertyDescriptors(x),own=Reflect.ownKeys(x);
  return own.length===keys.length&&own.every(k=>typeof k==='string'&&keys.includes(k)&&d[k]?.enumerable&&Object.hasOwn(d[k],'value')&&typeof d[k].get!=='function'&&typeof d[k].set!=='function');
};
const dense=x=>Array.isArray(x)&&Object.getPrototypeOf(x)===Array.prototype&&Reflect.ownKeys(x).length===x.length+1&&Array.from({length:x.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(x,String(i));return d?.enumerable&&Object.hasOwn(d,'value');}).every(Boolean);
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const PROVIDER=/^[a-z][a-z0-9-]{0,31}$/;
const INVESTIGATION=/^sha256:[a-f0-9]{64}$/;
const OPERATION=/^op_[a-f0-9]{32}$/;
const MAX_RESERVATIONS=1_000_000,MAX_COST=1_000_000_000_000,MAX_BYTES=1_000_000_000_000,MAX_TOKENS=1_000_000_000,MAX_CONCURRENT=1000;
const MAX_INVESTIGATIONS=1024,MAX_OPERATIONS=10000,MAX_LEASES=20000,MAX_LEASE_TICKS=86_400_000;
const fields=['maxReservations','maxCostMicros','maxInputBytes','maxOutputTokens','maxConcurrent'];
function limits(value,parent=null,{operation=false}={}){
  if(!closed(value,fields))fail('LIMITS');
  const out={
    maxReservations:value.maxReservations,maxCostMicros:value.maxCostMicros,maxInputBytes:value.maxInputBytes,
    maxOutputTokens:value.maxOutputTokens,maxConcurrent:value.maxConcurrent
  };
  if(!int(out.maxReservations,1,MAX_RESERVATIONS)||!int(out.maxCostMicros,0,MAX_COST)||!int(out.maxInputBytes,1,MAX_BYTES)||!int(out.maxOutputTokens,1,MAX_TOKENS)||!int(out.maxConcurrent,1,Math.min(MAX_CONCURRENT,out.maxReservations)))fail('LIMITS');
  if(operation&&(out.maxReservations!==1||out.maxConcurrent!==1))fail('OPERATION_LIMITS');
  if(parent&&fields.some(k=>out[k]>parent[k]))fail('LIMITS');
  return Object.freeze(out);
}
const blank=()=>({reservations:0,reservedCostMicros:0,overrunCostMicros:0n,actualCostMicros:0n,unknownInvoiceCount:0,inputBytes:0,outputTokens:0,active:0,unknownActive:0});
const usedCost=u=>BigInt(u.reservedCostMicros)+u.overrunCostMicros;
// Exact internal accounting; numeric compatibility fields saturate only beyond safe integer range.
const publicUsed=u=>{const cap=BigInt(Number.MAX_SAFE_INTEGER),committed=usedCost(u),safe=n=>Number(n>cap?cap:n);return Object.freeze({...u,actualCostMicros:safe(u.actualCostMicros),overrunCostMicros:safe(u.overrunCostMicros),committedCostMicros:safe(committed),...(committed>cap||u.actualCostMicros>cap?{costOverflow:true,exactCostMicros:Object.freeze({actual:u.actualCostMicros.toString(),overrun:u.overrunCostMicros.toString(),committed:committed.toString()})}:{})});};
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');

export function createSharedResourceAuthority({globalLimits,providerPolicies,investigationLimits,operationLimits,leaseTicks=60000,randomBytes,clock=()=>Date.now()}={}){
  const global=limits(globalLimits),investigationPolicy=limits(investigationLimits,global),operationPolicy=limits(operationLimits,investigationPolicy,{operation:true});
  if(!Array.isArray(providerPolicies)||providerPolicies.length<1||providerPolicies.length>32||!dense(providerPolicies)||!int(leaseTicks,1,MAX_LEASE_TICKS)||typeof clock!=='function')fail('CONFIG');
  const providers=new Map();
  for(const row of providerPolicies){
    if(!closed(row,['providerId','limits','defaultCostMicros'])||typeof row.providerId!=='string'||!PROVIDER.test(row.providerId)||providers.has(row.providerId))fail('CONFIG');
    const policy=limits(row.limits,global);if(!int(row.defaultCostMicros,0,policy.maxCostMicros))fail('CONFIG');
    providers.set(row.providerId,{limits:policy,defaultCostMicros:row.defaultCostMicros,used:blank()});
  }
  const fill=randomBytes??(n=>{if(!globalThis.crypto?.getRandomValues)fail('RANDOM');const b=new Uint8Array(n);globalThis.crypto.getRandomValues(b);return b;});
  if(typeof fill!=='function')fail('RANDOM');
  const globalUsed=blank(),investigations=new Map(),operations=new Map(),leases=new Map(),expiryQueue=[];let expiryCursor=0,lastNow=-1,mutating=false;
  const exclusive=fn=>(...args)=>{if(mutating)fail('REENTRANT');mutating=true;try{return fn(...args);}finally{mutating=false;}};
  const readNow=()=>{const n=clock();if(!int(n,0,Number.MAX_SAFE_INTEGER)||n<lastNow)fail('CLOCK');lastNow=n;return n;};
  const operationKey=(investigationId,operationId)=>investigationId+'\0'+operationId;
  const getInvestigation=id=>{
    let row=investigations.get(id);if(row)return row;
    if(investigations.size>=MAX_INVESTIGATIONS)fail('INVESTIGATION_LIMIT');
    return {limits:investigationPolicy,used:blank()};
  };
  const getOperation=(investigationId,operationId)=>{
    const key=operationKey(investigationId,operationId);let row=operations.get(key);if(row)return row;
    if(operations.size>=MAX_OPERATIONS)fail('OPERATION_LIMIT');
    return {investigationId,operationId,limits:operationPolicy,used:blank(),terminalState:null};
  };
  const scopes=lease=>[globalUsed,providers.get(lease.providerId).used,investigations.get(lease.investigationId).used,operations.get(operationKey(lease.investigationId,lease.operationId)).used];
  const scopeRows=(provider,investigation,operation)=>[
    {used:globalUsed,limits:global},{used:provider.used,limits:provider.limits},{used:investigation.used,limits:investigation.limits},{used:operation.used,limits:operation.limits}
  ];
  const canReserve=(row,inputBytes,outputTokens,cost)=>row.used.reservations<row.limits.maxReservations&&usedCost(row.used)+BigInt(cost)<=BigInt(row.limits.maxCostMicros)&&row.used.inputBytes+inputBytes<=row.limits.maxInputBytes&&row.used.outputTokens+outputTokens<=row.limits.maxOutputTokens&&row.used.active<row.limits.maxConcurrent;
  const releaseActive=lease=>{if(!lease.active)return;lease.active=false;for(const u of scopes(lease)){u.active--;if(lease.unknown)u.unknownActive--;}};
  const publicLease=lease=>Object.freeze({leaseId:lease.id,providerId:lease.providerId,investigationId:lease.investigationId,operationId:lease.operationId,inputBytes:lease.inputBytes,maxOutputTokens:lease.outputTokens,reservedCostMicros:lease.costMicros,reservedAt:lease.reservedAt,expiresAt:lease.expiresAt,state:lease.state,active:lease.active,unknown:lease.unknown,...(lease.settlement?{actualCostMicros:lease.settlement.actualCostMicros}:{})});
  const leaseId=()=>{for(let i=0;i<4;i++){const b=fill(16);if(!(b instanceof Uint8Array)||b.length!==16)fail('RANDOM');const id='lease_'+hex(b);if(!/^lease_0+$/.test(id)&&!leases.has(id))return id;}fail('RANDOM_COLLISION');};
  const getLease=id=>{if(typeof id!=='string'||!leases.has(id))fail('LEASE');return leases.get(id);};
  function advanceExpiryCursor(now=null){
    let expired=0;
    while(expiryCursor<expiryQueue.length){
      const lease=expiryQueue[expiryCursor];
      if(!lease.active){expiryCursor++;continue;}
      if(now===null||lease.expiresAt>now)break;
      releaseActive(lease);lease.state=lease.unknown?'unknown-expired':'lease-expired';const op=operations.get(operationKey(lease.investigationId,lease.operationId));op.terminalState=lease.state;expiryCursor++;expired++;
    }
    return expired;
  }
  function prune(now=readNow()){
    if(!int(now,0,Number.MAX_SAFE_INTEGER)||now<lastNow)fail('CLOCK');lastNow=now;return advanceExpiryCursor(now);
  }
  function reserve(input={}){
    if(!plain(input))fail('REQUEST');
    const keys=['providerId','investigationId','operationId','inputBytes','maxOutputTokens',...(Object.hasOwn(input,'estimatedCostMicros')?['estimatedCostMicros']:[])];
    if(!closed(input,keys)||typeof input.providerId!=='string'||!PROVIDER.test(input.providerId)||typeof input.investigationId!=='string'||!INVESTIGATION.test(input.investigationId)||typeof input.operationId!=='string'||!OPERATION.test(input.operationId)||!int(input.inputBytes,1,1_048_576)||!int(input.maxOutputTokens,1,65536))fail('REQUEST');
    const provider=providers.get(input.providerId);if(!provider)fail('PROVIDER');
    const cost=Object.hasOwn(input,'estimatedCostMicros')?input.estimatedCostMicros:provider.defaultCostMicros;if(!int(cost,0,provider.limits.maxCostMicros))fail('REQUEST');
    const now=readNow();prune(now);if(now>Number.MAX_SAFE_INTEGER-leaseTicks)fail('CLOCK');
    const investigation=getInvestigation(input.investigationId),operation=getOperation(input.investigationId,input.operationId);
    // One operation identity is one external-effect attempt. This is a stronger
    // fence than configured provider/global quotas and blocks fallback after an
    // unknown outcome merely by switching recipients.
    if(operation.used.reservations!==0)fail(operation.terminalState?.startsWith('unknown')?'OUTCOME_UNKNOWN':'DUPLICATE_OPERATION');
    const rows=scopeRows(provider,investigation,operation);if(rows.some(row=>!canReserve(row,input.inputBytes,input.maxOutputTokens,cost)))fail('QUOTA');
    if(leases.size>=MAX_LEASES)fail('LEASE_LIMIT');
    const lease={id:leaseId(),providerId:input.providerId,investigationId:input.investigationId,operationId:input.operationId,inputBytes:input.inputBytes,outputTokens:input.maxOutputTokens,costMicros:cost,reservedAt:now,expiresAt:now+leaseTicks,state:'active',active:true,unknown:false,settlement:null};
    investigations.set(input.investigationId,investigation);operations.set(operationKey(input.investigationId,input.operationId),operation);
    leases.set(lease.id,lease);expiryQueue.push(lease);for(const row of rows){const u=row.used;u.reservations++;u.reservedCostMicros+=cost;u.inputBytes+=input.inputBytes;u.outputTokens+=input.maxOutputTokens;u.active++;}
    return publicLease(lease);
  }
  function assertActive(id){const now=readNow();prune(now);const lease=getLease(id);if(!lease.active||lease.unknown||lease.state!=='active')fail('LEASE_INACTIVE');return publicLease(lease);}
  function markUnknown(id){const now=readNow();prune(now);const lease=getLease(id),op=operations.get(operationKey(lease.investigationId,lease.operationId));
    if(lease.settlement)return publicLease(lease);
    if(!lease.active){if(lease.state==='lease-expired'||lease.state==='refused-before-effect'){lease.unknown=true;lease.state='unknown-expired';op.terminalState=lease.state;}return publicLease(lease);}
    if(!lease.unknown){lease.unknown=true;lease.state='unknown';for(const u of scopes(lease))u.unknownActive++;op.terminalState='unknown';}return publicLease(lease);
  }
  function settle(id,usage={}){
    if(!closed(usage,[])&&!closed(usage,['actualCostMicros']))fail('USAGE');
    const actualCostMicros=usage.actualCostMicros;
    const now=readNow();prune(now);const lease=getLease(id);if(actualCostMicros!==undefined&&!int(actualCostMicros,0,MAX_COST))fail('USAGE');
    const known=actualCostMicros!==undefined;
    if(lease.settlement){if(lease.settlement.actualCostMicros!==(known?actualCostMicros:null))fail('SETTLEMENT_CONFLICT');return publicLease(lease);}
    lease.settlement=Object.freeze({actualCostMicros:known?actualCostMicros:null});const delta=known?Math.max(0,actualCostMicros-lease.costMicros):0;
    for(const u of scopes(lease)){if(known){u.actualCostMicros+=BigInt(actualCostMicros);u.overrunCostMicros+=BigInt(delta);}else u.unknownInvoiceCount++;}
    releaseActive(lease);lease.state=!known?'settled-cost-unknown':delta?'settled-overrun':'settled';operations.get(operationKey(lease.investigationId,lease.operationId)).terminalState=lease.state;advanceExpiryCursor();return publicLease(lease);
  }
  // Trusted host may reconcile a later observed invoice without resubmitting the operation.
  // This is separate from ordinary settlement, which remains strictly idempotent.
  function reconcileInvoice(id,usage){
    if(!closed(usage,['actualCostMicros'])||!int(usage.actualCostMicros,0,MAX_COST))fail('USAGE');
    const now=readNow();prune(now);const lease=getLease(id),actual=usage.actualCostMicros;
    if(!lease.settlement)fail('INVOICE_NOT_SETTLED');
    if(lease.settlement.actualCostMicros!==null){if(lease.settlement.actualCostMicros!==actual)fail('SETTLEMENT_CONFLICT');return publicLease(lease);}
    const delta=Math.max(0,actual-lease.costMicros);
    for(const u of scopes(lease)){u.unknownInvoiceCount--;u.actualCostMicros+=BigInt(actual);u.overrunCostMicros+=BigInt(delta);}
    lease.settlement=Object.freeze({actualCostMicros:actual});lease.state=delta?'settled-overrun':'settled';operations.get(operationKey(lease.investigationId,lease.operationId)).terminalState=lease.state;return publicLease(lease);
  }
  function releaseBeforeEffect(id){const now=readNow();prune(now);const lease=getLease(id);if(lease.settlement)return publicLease(lease);if(lease.unknown)fail('OUTCOME_UNKNOWN');releaseActive(lease);lease.state='refused-before-effect';operations.get(operationKey(lease.investigationId,lease.operationId)).terminalState=lease.state;advanceExpiryCursor();return publicLease(lease);}
  function snapshot(){
    const states={active:0,unknown:0,'lease-expired':0,'unknown-expired':0,'refused-before-effect':0,settled:0,'settled-cost-unknown':0,'settled-overrun':0};for(const l of leases.values())states[l.state]=(states[l.state]??0)+1;
    return Object.freeze({schema:'sutra-shared-resource-authority/v1',qualification:'Operational reservations and estimated monetary cost only. Values disclosed to recipients are outside this authority and require a separate disclosure ledger. Reservations are conservative; unknown or refused outcomes do not refund cumulative quotas.',limits:Object.freeze({global,investigation:investigationPolicy,operation:operationPolicy,maxInvestigations:MAX_INVESTIGATIONS,maxOperations:MAX_OPERATIONS,maxLeases:MAX_LEASES,leaseTicks}),cleanup:Object.freeze({strategy:'monotonic-expiry-cursor',queuedLeases:expiryQueue.length,cursor:expiryCursor,pendingFromCursor:expiryQueue.length-expiryCursor,worstCaseRetainedEntries:MAX_LEASES}),global:Object.freeze({limits:global,used:publicUsed(globalUsed)}),providers:Object.freeze([...providers].map(([providerId,p])=>Object.freeze({providerId,limits:p.limits,defaultCostMicros:p.defaultCostMicros,used:publicUsed(p.used)}))),investigations:Object.freeze([...investigations].map(([investigationId,r])=>Object.freeze({investigationId,limits:r.limits,used:publicUsed(r.used)}))),operations:Object.freeze([...operations.values()].map(r=>Object.freeze({investigationId:r.investigationId,operationId:r.operationId,terminalState:r.terminalState,limits:r.limits,used:publicUsed(r.used)}))),states:Object.freeze(states)});
  }
  return Object.freeze({reserve:exclusive(reserve),assertActive:exclusive(assertActive),markUnknown:exclusive(markUnknown),settle:exclusive(settle),reconcileInvoice:exclusive(reconcileInvoice),releaseBeforeEffect:exclusive(releaseBeforeEffect),prune:exclusive(prune),snapshot,inspectLease:id=>publicLease(getLease(id))});
}
