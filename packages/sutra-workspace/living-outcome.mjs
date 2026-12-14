// Explicit local retention. Imported execution records are claims, not verified
// provenance. No inference, storage, network, credentials or automatic replay.
import {parseUniqueJson} from '../sutra-runtime/strict-json.js';
import {parseTaskBrief,formatTaskBrief} from './task-brief.mjs';
import {createExecutionRecord} from './execution-record.mjs';
const profileV1='sutra-living-outcome/v1',profileV2='sutra-living-outcome/v2',fail=()=>{throw Error('LIVING_OUTCOME_INVALID');};
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const text=(v,max)=>{if(typeof v!=='string'||v.length>max)fail();return v;};
const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))),b=>b.toString(16).padStart(2,'0')).join('');
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
function validateExecution(e){
 if(e===null)return null;
 if(!e||!e.counts||!Array.isArray(e.completedSpecialists)||!(e.publication||e.localComposition))fail();
 const m=e.publicMcpRead;
 const normalized=createExecutionRecord({mode:e.mode,graph:e.publication?{name:e.publication.network,front:e.publication.front,digests:e.publication.digests}:null,activity:{tools:e.counts.observedToolInvocations},result:{localComposition:e.localComposition?{...e.localComposition,name:e.localComposition.network}:null,boundRootGraphDigest:e.boundRootGraphDigest,agentCalls:e.counts.agentInvocations,modelCalls:e.counts.logicalModelCalls,completedPeerInvocations:e.completedSpecialists.map(p=>({name:p.network,front:p.front,origin:p.origin,digests:p.digests})),workspaceMetadata:e.publicWorkspaceRead,groundedDecision:e.exactLocalDecisionRead,mcpRead:m?{...m,reads:m.completedReads}:null}});
 if(JSON.stringify(canonical(e))!==JSON.stringify(canonical(normalized)))fail();
 return normalized;
}
const dependencyKeys=['id','kind','origin','network','endpoint','tool','capturedAt','resultDigest','artifactDigest','truthStatus'];
const safeOrigin=v=>{if(typeof v!=='string'||v.length>2048)fail();let u;try{u=new URL(v);}catch{fail();}if(u.origin!==v||u.protocol!=='https:')fail();return u.origin;};
function validateDependencies(value){
 if(!Array.isArray(value)||value.length>8)fail();const seen=new Set();
 return value.map(d=>{if(!exact(d,dependencyKeys)||typeof d.id!=='string'||!/^[a-z0-9][a-z0-9:_-]{0,99}$/.test(d.id)||seen.has(d.id)||d.kind!=='peer-mcp-read'||typeof d.network!=='string'||!/^[A-Za-z][A-Za-z0-9_]{0,79}$/.test(d.network)||typeof d.endpoint!=='string'||d.endpoint.length>2048||typeof d.tool!=='string'||!/^[A-Za-z][A-Za-z0-9_]{0,99}$/.test(d.tool)||!Number.isSafeInteger(d.capturedAt)||d.capturedAt<0||typeof d.resultDigest!=='string'||!/^[a-f0-9]{64}$/.test(d.resultDigest)||typeof d.artifactDigest!=='string'||!/^[a-f0-9]{64}$/.test(d.artifactDigest)||d.truthStatus!=='unverified')fail();seen.add(d.id);let endpoint;try{endpoint=new URL(d.endpoint);}catch{fail();}const origin=safeOrigin(d.origin);if(endpoint.origin!==origin||endpoint.username||endpoint.password||endpoint.hash)fail();return {...d,origin,endpoint:endpoint.href};});
}
export function createOutcomeDependencies(result){
 const reads=result?.peerReadReceipts??[];if(!Array.isArray(reads)||reads.length>8)fail();
 return validateDependencies(reads.map((r,i)=>({id:'peer-read:'+i,kind:'peer-mcp-read',origin:new URL(r.origin).origin,network:r.name,endpoint:r.endpoint,tool:r.tool,capturedAt:r.capturedAt,resultDigest:r.resultDigest,artifactDigest:r.digests?.definition,truthStatus:'unverified'})));
}
const dependencyIdentity=x=>[x.kind,x.origin,x.network,x.endpoint,x.tool].join('|');
export function compareOutcomeDependencies(previous,current){
 const a=validateDependencies(previous),b=validateDependencies(current),bm=new Map(b.map(x=>[dependencyIdentity(x),x])),am=new Map(a.map(x=>[dependencyIdentity(x),x]));
 const unchanged=[],changed=[],missing=[],added=[];
 for(const x of a){const y=bm.get(dependencyIdentity(x));if(!y)missing.push(x);else if(x.resultDigest===y.resultDigest&&x.artifactDigest===y.artifactDigest)unchanged.push({before:x,after:y});else changed.push({before:x,after:y,artifactChanged:x.artifactDigest!==y.artifactDigest,resultChanged:x.resultDigest!==y.resultDigest});}
 for(const y of b)if(!am.has(dependencyIdentity(y)))added.push(y);
 return Object.freeze({unchanged:Object.freeze(unchanged),changed:Object.freeze(changed),missing:Object.freeze(missing),added:Object.freeze(added),needsReview:changed.length>0||missing.length>0||added.length>0,refreshScope:Object.freeze([...changed.map(x=>x.after),...missing,...added])});
}
const claimId=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(v);
function validateImpactBindings(value){
 if(!Array.isArray(value)||value.length>32)fail();const seen=new Set(),out=new Map();
 for(const b of value){
  if(!exact(b,['origin','network','endpoint','tool','claimIds'])||typeof b.network!=='string'||!/^[A-Za-z][A-Za-z0-9_]{0,79}$/.test(b.network)||typeof b.tool!=='string'||!/^[A-Za-z][A-Za-z0-9_]{0,99}$/.test(b.tool)||!Array.isArray(b.claimIds)||b.claimIds.length<1||b.claimIds.length>32||b.claimIds.some(x=>!claimId(x))||new Set(b.claimIds).size!==b.claimIds.length)fail();
  const origin=safeOrigin(b.origin);let endpoint;try{endpoint=new URL(b.endpoint);}catch{fail();}if(endpoint.origin!==origin||endpoint.username||endpoint.password||endpoint.hash)fail();
  const key=dependencyIdentity({kind:'peer-mcp-read',origin,network:b.network,endpoint:endpoint.href,tool:b.tool});if(seen.has(key))fail();seen.add(key);out.set(key,Object.freeze([...b.claimIds]));
 }
 return out;
}
// Build a local refresh plan from observed digest changes. Claim impact is only
// selective when the caller supplies an explicit dependency-to-claim binding;
// otherwise the retained answer is conservatively marked for full review.
export function planOutcomeRefresh(previous,current,{bindings=[]}={}){
 const diff=compareOutcomeDependencies(previous,current),mapped=validateImpactBindings(bindings),impacts=[];
 const add=(change,before,after)=>{
  const dependency=after??before,key=dependencyIdentity(dependency),claims=mapped.get(key)??null;
  impacts.push(Object.freeze({change,dependency:Object.freeze({...dependency}),claimIds:Object.freeze(claims?[...claims]:[]),scope:claims?'selective-claims':'retained-answer'}));
 };
 for(const row of diff.changed)add(row.artifactChanged&&row.resultChanged?'artifact-and-result':row.artifactChanged?'artifact':'result',row.before,row.after);
 for(const row of diff.missing)add('missing',row,null);
 for(const row of diff.added)add('added',null,row);
 return Object.freeze({needsReview:diff.needsReview,fullAnswerReview:impacts.some(x=>x.scope==='retained-answer'),impacts:Object.freeze(impacts),unchangedCount:diff.unchanged.length});
}
function validate(v){
 const isV1=v?.profile===profileV1,isV2=v?.profile===profileV2,keys=isV2?['profile','revision','parentDigest','brief','question','modelAnswer','execution','dependencies','notes']:['profile','revision','parentDigest','brief','question','modelAnswer','execution','notes'];
 if((!isV1&&!isV2)||!exact(v,keys)||!Number.isSafeInteger(v.revision)||v.revision<1||v.revision>1000||!(v.revision===1?v.parentDigest===null:typeof v.parentDigest==='string'&&/^[a-f0-9]{64}$/.test(v.parentDigest)))fail();
 const brief=v.brief===null?null:parseTaskBrief(JSON.stringify(v.brief)),question=v.question===null?null:text(v.question,1000),modelAnswer=v.modelAnswer===null?null:text(v.modelAnswer,16000),execution=validateExecution(v.execution),dependencies=isV2?validateDependencies(v.dependencies):[],notes=text(v.notes,2000);
 if(brief&&question!==null&&formatTaskBrief(brief)!==question||!execution&&modelAnswer!==null||!execution&&!brief)fail();
 return isV2?{profile:profileV2,revision:v.revision,parentDigest:v.parentDigest,brief,question,modelAnswer,execution,dependencies,notes}:{profile:profileV1,revision:v.revision,parentDigest:v.parentDigest,brief,question,modelAnswer,execution,notes};
}
export function createLivingOutcome({brief=null,question=null,modelAnswer=null,execution=null,dependencies=[]}={}){
 return validate({profile:profileV2,revision:1,parentDigest:null,brief,question,modelAnswer,execution,dependencies,notes:''});
}
export function parseLivingOutcome(raw){
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>262144)fail();
 return validate(parseUniqueJson(raw,{maxChars:262144,maxDepth:24}));
}
export async function reviseLivingOutcome(previous,notes){
 const v=validate(previous);return validate({...v,revision:v.revision+1,parentDigest:await digest(v),notes});
}
// Compare normalized content, not arbitrary file formatting. This verifies
// adjacency and unchanged historical fields, not signatures or factual truth.
export async function compareOutcomeRevisions(parent,child){
 const a=validate(parent),b=validate(child);
 const parentDigest=await digest(a);
 const adjacent=b.revision===a.revision+1;
 const parentMatches=b.parentDigest===parentDigest;
 const changedFields=['brief','question','modelAnswer','execution',...(a.profile===profileV2||b.profile===profileV2?['dependencies']:[]),'notes'].filter(k=>JSON.stringify(canonical(a[k]))!==JSON.stringify(canonical(b[k])));
 return Object.freeze({parentRevision:a.revision,childRevision:b.revision,parentDigest,adjacent,parentMatches,notesOnly:changedFields.every(k=>k==='notes'),changedFields:Object.freeze(changedFields),validNotesRevision:adjacent&&parentMatches&&changedFields.every(k=>k==='notes')});
}
