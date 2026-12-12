// Explicit local retention. Imported execution records are claims, not verified
// provenance. No inference, storage, network, credentials or automatic replay.
import {parseUniqueJson} from '../sutra-runtime/strict-json.js';
import {parseTaskBrief,formatTaskBrief} from './task-brief.mjs';
import {createExecutionRecord} from './execution-record.mjs';
const profile='sutra-living-outcome/v1',fail=()=>{throw Error('LIVING_OUTCOME_INVALID');};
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
function validate(v){
 if(!exact(v,['profile','revision','parentDigest','brief','question','modelAnswer','execution','notes'])||v.profile!==profile||!Number.isSafeInteger(v.revision)||v.revision<1||v.revision>1000||!(v.revision===1?v.parentDigest===null:typeof v.parentDigest==='string'&&/^[a-f0-9]{64}$/.test(v.parentDigest)))fail();
 const brief=v.brief===null?null:parseTaskBrief(JSON.stringify(v.brief)),question=v.question===null?null:text(v.question,1000),modelAnswer=v.modelAnswer===null?null:text(v.modelAnswer,16000),execution=validateExecution(v.execution),notes=text(v.notes,2000);
 if(brief&&question!==null&&formatTaskBrief(brief)!==question||!execution&&modelAnswer!==null||!execution&&!brief)fail();
 return {profile,revision:v.revision,parentDigest:v.parentDigest,brief,question,modelAnswer,execution,notes};
}
export function createLivingOutcome({brief=null,question=null,modelAnswer=null,execution=null}={}){
 return validate({profile,revision:1,parentDigest:null,brief,question,modelAnswer,execution,notes:''});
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
 const changedFields=['brief','question','modelAnswer','execution','notes'].filter(k=>JSON.stringify(canonical(a[k]))!==JSON.stringify(canonical(b[k])));
 return Object.freeze({parentRevision:a.revision,childRevision:b.revision,parentDigest,adjacent,parentMatches,notesOnly:changedFields.every(k=>k==='notes'),changedFields:Object.freeze(changedFields),validNotesRevision:adjacent&&parentMatches&&changedFields.every(k=>k==='notes')});
}
