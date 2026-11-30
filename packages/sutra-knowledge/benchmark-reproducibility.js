// Release-profile comparative evaluation crosswalk.
// Validates complete staged case/arm/resource coverage without authenticating
// external annotation, provider billing, human timing, or experiment chronology.
import {parseUniqueJson} from '../sutra-consent/strict-json.js';
import {casePin} from './pinned-investigation.js';

const fail=c=>{throw Object.assign(TypeError('BENCHMARK_CROSSWALK_'+c),{code:'BENCHMARK_CROSSWALK_'+c});};
const CASE_COUNTS=Object.freeze({semantic:40,assumption:40,revision:40,ancestry:30,acquisition:30,replay:20});
export const REQUIRED_COMPARATIVE_ARMS=Object.freeze([
 Object.freeze({id:'llm_only',requiredEvidence:'live_metered'}),
 Object.freeze({id:'llm_search_execution',requiredEvidence:'live_metered'}),
 Object.freeze({id:'llm_solver',requiredEvidence:'live_metered'}),
 Object.freeze({id:'multi_agent_critique',requiredEvidence:'live_metered'}),
 Object.freeze({id:'domain_software',requiredEvidence:'offline_measured'}),
 Object.freeze({id:'sutra_matched_model',requiredEvidence:'live_metered'}),
 Object.freeze({id:'sutra_offline',requiredEvidence:'offline_measured'})
]);
const LABELS=new Set(['supported','refuted','underdetermined','abstain','error']);
const GOLD=new Set(['supported','refuted','underdetermined']);
const EVIDENCE=new Set(['live_metered','offline_measured','scripted','declared_only']);
const PROVENANCE=new Set(['synthetic','public','expert']);
const SPLIT=new Set(['development','held_out']);
const ANNOTATION=new Set(['developer','independent','expert']);
const PIN=/^sha256:[a-f0-9]{64}$/,ID=/^[A-Za-z][A-Za-z0-9_-]{0,79}$/;
const own=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x))&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value');});
const dense=(x,n)=>Array.isArray(x)&&x.length===n&&Object.getPrototypeOf(x)===Array.prototype&&Reflect.ownKeys(x).length===x.length+1;
const int=(x,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=0&&x<=max&&!Object.is(x,-0);
const safeText=(x,n)=>typeof x==='string'&&x.length>0&&x.length<=n&&!/[\u0000-\u001f\u007f]/.test(x);
const percentage=(n,d)=>d?n/d:null;

function cases(manifest){
 if(!own(manifest,['version','cases'])||manifest.version!==1||!dense(manifest.cases,200))fail('CASE_MANIFEST');
 const ids=new Set(),counts=Object.fromEntries(Object.keys(CASE_COUNTS).map(k=>[k,0])),rows=[];
 for(const c of manifest.cases){
  if(!own(c,['id','group','split','provenance','annotation','contentPin','gold'])||!safeText(c.id,80)||!ID.test(c.id)||ids.has(c.id)||!Object.hasOwn(CASE_COUNTS,c.group)||!SPLIT.has(c.split)||!PROVENANCE.has(c.provenance)||!ANNOTATION.has(c.annotation)||typeof c.contentPin!=='string'||!PIN.test(c.contentPin)||!GOLD.has(c.gold))fail('CASE');
  ids.add(c.id);counts[c.group]++;rows.push(c);
 }
 for(const [group,n] of Object.entries(CASE_COUNTS))if(counts[group]!==n)fail('GROUP_COUNTS');
 return {ids,counts,rows};
}
function usage(u){
 const keys=['calls','inputTokens','outputTokens','latencyMs','costMicros','reviewMs'];
 if(!own(u,keys)||!keys.every(k=>int(u[k],1_000_000_000_000)))fail('USAGE');
 return u;
}
function scoreArm(arm,truth){
 let correct=0,answered=0,unsupported=0,failures=0;
 const totals={calls:0,inputTokens:0,outputTokens:0,latencyMs:0,costMicros:0,reviewMs:0};
 for(const r of arm.cases){
  const gold=truth.get(r.id);if(!gold)fail('CASE_SET');
  if(!['abstain','error'].includes(r.label)){answered++;if(r.label===gold)correct++;}
  if(gold==='underdetermined'&&['supported','refuted'].includes(r.label))unsupported++;
  if(r.label==='error')failures++;
  for(const k of Object.keys(totals))totals[k]+=r.usage[k];
 }
 return Object.freeze({id:arm.id,evidenceClass:arm.evidenceClass,cases:arm.cases.length,answered,correct,failures,unsupportedDecisive:unsupported,coverage:percentage(answered,arm.cases.length),accuracyAll:percentage(correct,arm.cases.length),accuracyAnswered:percentage(correct,answered),usage:Object.freeze(totals)});
}
export async function auditComparativeEvaluation({caseManifestText,caseManifestPin,runText,runPin}={}){
 if(await casePin(caseManifestText)!==caseManifestPin||await casePin(runText)!==runPin)fail('PIN');
 // Both inputs already pass casePin's 256 KiB byte ceiling; preserve the same strict parser limit.
 const manifest=parseUniqueJson(caseManifestText,{maxChars:262144,maxDepth:6}),m=cases(manifest),run=parseUniqueJson(runText,{maxChars:262144,maxDepth:8});
 if(!own(run,['version','caseManifestPin','arms'])||run.version!==1||run.caseManifestPin!==caseManifestPin||!dense(run.arms,7))fail('RUN');
 const required=new Map(REQUIRED_COMPARATIVE_ARMS.map(x=>[x.id,x])),seen=new Set(),truth=new Map(m.rows.map(x=>[x.id,x.gold])),armScores=[];
 for(const arm of run.arms){
  if(!own(arm,['id','evidenceClass','implementation','revision','provider','model','cases'])||!required.has(arm.id)||seen.has(arm.id)||!EVIDENCE.has(arm.evidenceClass)||!safeText(arm.implementation,160)||!safeText(arm.revision,160)||!(arm.provider===null||safeText(arm.provider,120))||!(arm.model===null||safeText(arm.model,160))||!dense(arm.cases,200))fail('ARM');
  seen.add(arm.id);const ids=new Set();
  for(const row of arm.cases){
   if(!own(row,['id','label','usage','failureId'])||!m.ids.has(row.id)||ids.has(row.id)||!LABELS.has(row.label)||!(row.failureId===null||safeText(row.failureId,120)))fail('RESULT');
   if(row.label==='error'&&row.failureId===null||row.label!=='error'&&row.failureId!==null)fail('FAILURE_ID');
   ids.add(row.id);usage(row.usage);
  }
  if(ids.size!==m.ids.size)fail('CASE_SET');
  armScores.push(scoreArm(arm,truth));
 }
 const armById=new Map(run.arms.map(x=>[x.id,x])),gaps=[];
 for(const req of REQUIRED_COMPARATIVE_ARMS){
  const a=armById.get(req.id);if(!a)gaps.push('missing_arm:'+req.id);
  else if(a.evidenceClass!==req.requiredEvidence)gaps.push('evidence_class:'+req.id+':'+a.evidenceClass);
 }
 const provenance=Object.fromEntries([...PROVENANCE].map(x=>[x,m.rows.filter(c=>c.provenance===x).length]));
 const splits=Object.fromEntries([...SPLIT].map(x=>[x,m.rows.filter(c=>c.split===x).length]));
 const annotations=Object.fromEntries([...ANNOTATION].map(x=>[x,m.rows.filter(c=>c.annotation===x).length]));
 if(!splits.held_out)gaps.push('no_held_out_cases');
 if(!provenance.public&&!provenance.expert)gaps.push('no_non_synthetic_cases');
 if(!annotations.independent&&!annotations.expert)gaps.push('no_independent_annotations');
 const reviewMeasured=run.arms.every(a=>a.cases.every(c=>int(c.usage.reviewMs)&&c.usage.reviewMs>0||a.id==='sutra_offline'&&c.usage.reviewMs===0));
 if(!reviewMeasured)gaps.push('review_time_incomplete');
 const liveArms=REQUIRED_COMPARATIVE_ARMS.filter(x=>x.requiredEvidence==='live_metered').map(x=>x.id);
 for(const id of liveArms){
  const a=armById.get(id);if(a&&a.cases.every(c=>c.usage.calls===0&&c.usage.inputTokens===0&&c.usage.outputTokens===0))gaps.push('live_usage_zero:'+id);
 }
 const paired=[];
 const full=armById.get('sutra_matched_model');
 if(full)for(const base of run.arms.filter(a=>a.id!=='sutra_matched_model')){
  let fullOnly=0,baseOnly=0,both=0,neither=0;const b=new Map(base.cases.map(x=>[x.id,x.label]));
  for(const f of full.cases){const gold=truth.get(f.id),fc=f.label===gold,bc=b.get(f.id)===gold;fc?(bc?both++:fullOnly++):(bc?baseOnly++:neither++);}
  paired.push(Object.freeze({baseline:base.id,bothCorrect:both,sutraOnlyCorrect:fullOnly,baselineOnlyCorrect:baseOnly,neitherCorrect:neither}));
 }
 return Object.freeze({schema:'sutra-comparative-evaluation-crosswalk/v1',caseManifestPin,runPin,cases:200,groupCounts:Object.freeze(m.counts),provenance:Object.freeze(provenance),splits:Object.freeze(splits),annotations:Object.freeze(annotations),requiredArms:REQUIRED_COMPARATIVE_ARMS,arms:Object.freeze(armScores),paired:Object.freeze(paired),structuralStatus:'COMPLETE',externalEvidenceStatus:gaps.length?'EVIDENCE_INCOMPLETE':'DECLARED_EVIDENCE_COMPLETE',gaps:Object.freeze(gaps),decisionAuthority:'NONE',qualification:'Structural completeness and caller-declared measurements only. This validator does not authenticate annotation independence, provider billing, experiment chronology, reviewer identity, public-source truth, sampling design or statistical generalizability.'});
}
