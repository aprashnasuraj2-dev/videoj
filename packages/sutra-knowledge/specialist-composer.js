// Host-owned bounded specialist composition over explicitly reviewed needs.
// Composition selects among already-approved route identities; it grants no
// credential, transport, tool, disclosure or decision authority.
const ID=/^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
const NEEDS=new Set(['frame','evidence','quantitative','causal','method','challenge','synthesize']);
const fail=code=>{const e=new Error('Specialist composition refused ('+code+').');e.code=code;throw e;};
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const closed=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value');});
const dense=x=>Array.isArray(x)&&Object.getPrototypeOf(x)===Array.prototype&&Reflect.ownKeys(x).length===x.length+1&&Array.from({length:x.length},(_,i)=>Object.getOwnPropertyDescriptor(x,String(i))?.enumerable);
const uniq=a=>new Set(a).size===a.length;
const text=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n&&!/[\ud800-\udfff]/u.test(x);
function admitNeeds(list,{allowCore=false}={}){
 if(!dense(list)||list.length<1||list.length>7||!uniq(list)||list.some(x=>typeof x!=='string'||!NEEDS.has(x)||!allowCore&&['frame','challenge','synthesize'].includes(x)))fail('NEEDS');
 return [...list].sort();
}
function admitRoster(roster){
 if(!dense(roster)||roster.length<3||roster.length>12)fail('ROSTER');
 const ids=new Set();
 return roster.map((r,index)=>{
  if(!closed(r,['id','role','specialties'])||!ID.test(r.id)||ids.has(r.id)||!text(r.role,160))fail('ROSTER');
  ids.add(r.id);const specialties=admitNeeds(r.specialties,{allowCore:true});
  return Object.freeze({id:r.id,role:r.role,specialties:Object.freeze(specialties),index});
 });
}
const covers=(rows,required)=>{
 const have=new Set(rows.flatMap(r=>r.specialties));
 return [...required].every(x=>have.has(x));
};
const lexKey=rows=>rows.map(r=>r.id).sort().join('\0');
export function composeSpecialistTeam({objective,requirements,maxParticipants=6,roster}={}){
 if(!text(objective,4000)||!Number.isSafeInteger(maxParticipants)||maxParticipants<3||maxParticipants>6)fail('CONFIG');
 const admitted=admitRoster(roster),required=new Set(['frame','challenge','synthesize',...admitNeeds(requirements)]);
 let best=null;
 const total=1<<admitted.length;
 for(let mask=1;mask<total;mask++){
  const count=mask.toString(2).replace(/0/g,'').length;if(count>maxParticipants||best&&count>best.length)continue;
  const rows=admitted.filter((_,i)=>mask&(1<<i));
  if(!covers(rows,required))continue;
  if(!best||rows.length<best.length||rows.length===best.length&&lexKey(rows)<lexKey(best))best=rows;
 }
 if(!best)fail('COVERAGE');
 const choose=specialty=>best.filter(r=>r.specialties.includes(specialty)).sort((a,b)=>a.id.localeCompare(b.id))[0];
 const challenger=choose('challenge'),synthesizer=choose('synthesize');
 const analysis=best.map(r=>Object.freeze({id:'analysis_'+r.id,kind:'specialist_analysis',agentId:r.id,dependsOn:Object.freeze([]),specialties:r.specialties}));
 const challenge=Object.freeze({id:'challenge',kind:'specialist_challenge',agentId:challenger.id,dependsOn:Object.freeze(analysis.map(x=>x.id))});
 const synthesis=Object.freeze({id:'synthesis',kind:'specialist_synthesis',agentId:synthesizer.id,dependsOn:Object.freeze([...analysis.map(x=>x.id),'challenge'])});
 const team=best.map(({index,...r})=>Object.freeze(r)).sort((a,b)=>a.id.localeCompare(b.id));
 return Object.freeze({
  schema:'sutra-specialist-composition/v1',objective,requirements:Object.freeze([...required].sort()),
  team:Object.freeze(team),tasks:Object.freeze([...analysis,challenge,synthesis]),
  sharedArtifactContract:Object.freeze({schema:'sutra-specialist-artifact/v1',fields:Object.freeze(['taskId','agentId','kind','summary','claimRefs','challengeRefs','decisionAuthority']),maxSummaryChars:4000,maxRefs:32}),
  decisionAuthority:'NONE',
  qualification:'Composition covers caller-reviewed needs using already-approved route identities. It does not authorize models, tools, credentials, disclosure, transport, evidence adoption or conclusions.'
 });
}
export function selectSpecialistRoutes(plan,routes){
 if(plan?.schema!=='sutra-specialist-composition/v1'||plan.decisionAuthority!=='NONE'||!dense(routes))fail('PLAN');
 const byId=new Map();
 for(const r of routes){
  if(!plain(r)||!ID.test(r.id)||byId.has(r.id)||!text(r.role,160))fail('ROUTES');
  byId.set(r.id,r);
 }
 return Object.freeze(plan.team.map(member=>{
  const route=byId.get(member.id);if(!route||route.role!==member.role)fail('ROUTE_MISSING');
  // Preserve the exact already-approved route object; do not clone handles into
  // composition artifacts or invent a different model/provider identity.
  return route;
 }));
}
