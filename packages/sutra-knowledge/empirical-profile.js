// Empirical assumptions are review obligations, never a proof of causal validity.
import {casePin} from './pinned-investigation.js';
const dimensions=['studyDesign','selectionBias','measurementBias','missingness','heterogeneity','multiplicity','power','causalIdentification'];
const statuses=new Set(['SUPPORTED','VIOLATED','UNKNOWN','NOT_APPLICABLE']);
const profiles=new Set(['descriptive','measurement','comparative','causal']);
const nonempty=x=>typeof x==='string'&&x.trim().length>0&&x.length<=2000;
const isPin=x=>typeof x==='string'&&/^sha256:[0-9a-f]{64}$/.test(x);
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
export async function assessEmpiricalProfile({profile,contractDigest,estimand,population,measurement,obligations}={}){
 if(!profiles.has(profile)||!isPin(contractDigest)||![estimand,population,measurement].every(nonempty)||!obligations||Object.keys(obligations).length!==dimensions.length)throw TypeError('EMPIRICAL_PROFILE_SCHEMA');
 const rows=[];
 for(const dimension of dimensions){
  const r=obligations[dimension];
  if(!r||!statuses.has(r.status)||!nonempty(r.reason)||!Array.isArray(r.evidenceDigests)||r.evidenceDigests.length>32||r.evidenceDigests.some(x=>!isPin(x))||new Set(r.evidenceDigests).size!==r.evidenceDigests.length)throw TypeError('EMPIRICAL_PROFILE_OBLIGATION');
  // No unsupported declaration is silently upgraded. N/A does not resolve causal identification.
  if(r.status==='SUPPORTED'&&!r.evidenceDigests.length)throw TypeError('EMPIRICAL_PROFILE_EVIDENCE');
  if(profile==='causal'&&['studyDesign','selectionBias','causalIdentification','measurementBias','missingness'].includes(dimension)&&r.status==='NOT_APPLICABLE')throw TypeError('EMPIRICAL_PROFILE_CAUSAL_NA');
  rows.push({dimension,status:r.status,reason:r.reason,evidenceDigests:[...r.evidenceDigests].sort()});
 }
 const pending=rows.filter(r=>r.status==='UNKNOWN'||r.status==='VIOLATED').map(r=>r.dimension);
 const payload={schema:'sutra-empirical-profile/v1',profile,contractDigest,estimand,population,measurement,obligations:rows,pending,reviewState:pending.length?'EMPIRICAL_OBLIGATIONS_REMAIN':'DECLARATIONS_COMPLETE_UNVERIFIED',causalAuthority:'NONE',decisionAuthority:'NONE',qualification:'Evidence digests are declared references, not independently validated evidence. Arithmetic and source integrity do not establish identification, valid uncertainty, adequate power, or causal effects.'};
 return freeze({...payload,profileDigest:await casePin(JSON.stringify(payload))});
}
// Holm step-down multiplicity adjustment: prespecified finite hypothesis family.
export function holmAdjustedPValues(pValues){
 if(!Array.isArray(pValues)||!pValues.length||pValues.length>10000||pValues.some(p=>!Number.isFinite(p)||p<0||p>1))throw RangeError('EMPIRICAL_P_VALUES');
 const n=pValues.length,ordered=pValues.map((p,i)=>({p,i})).sort((a,b)=>a.p-b.p||a.i-b.i),out=new Array(n);
 let prior=0;for(let j=0;j<n;j++){prior=Math.max(prior,Math.min(1,(n-j)*ordered[j].p));out[ordered[j].i]=prior;}
 return Object.freeze(out);
}
