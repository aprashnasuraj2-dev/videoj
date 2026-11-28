// Caller-held portable history with bounded, single-process CAS transactions.
// No browser storage, cross-tab lock, automatic merge or external authority.
import {parseUniqueJson} from '../sutra-consent/strict-json.js';
import {casePin} from './pinned-investigation.js';
import {replayInvestigationVersion,compareInvestigationVersions,createInvestigationReplaySession} from './investigation-revision.js';
import {compareSiblingInvestigations,compareAdmittedVersionObjects} from './sibling-branch-contrast.js';
export const VERSION='sutra-investigation-history/v1';
export const MAX_VERSIONS=12,MAX_BRANCHES=8;
const fail=x=>{throw TypeError('HISTORY_'+x);};
const keys=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const pin=x=>typeof x==='string'&&/^sha256:[a-f0-9]{64}$/.test(x);
const name=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(x);
const sort=(a,b)=>a<b?-1:a>b?1:0;
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const admitHistorySize=text=>{if(typeof text!=='string'||text.length>262144||new TextEncoder().encode(text).length>262144)fail('SIZE');};
async function admit(historyText,expectedPin,retained=null,{fresh=false}={}){
 admitHistorySize(historyText);
 if(!pin(expectedPin)||await casePin(historyText)!==expectedPin)fail('PIN');
 const h=parseUniqueJson(historyText,{maxChars:262144,maxDepth:8});
 if(!keys(h,['version','versions','branches'])||h.version!==VERSION||!Array.isArray(h.versions)||!h.versions.length||h.versions.length>MAX_VERSIONS||!Array.isArray(h.branches)||!h.branches.length||h.branches.length>MAX_BRANCHES)fail('SHAPE');
 const versions=new Map(),reports=new Map(),sessions=new Map();let root=null;
 const counts={retainedVersions:0,newVersions:0,arithmeticExecuted:0,arithmeticReused:0};
 for(const v of h.versions){
  if(!keys(v,['digest','versionText'])||!pin(v.digest)||typeof v.versionText!=='string'||versions.has(v.digest))fail('VERSION');
  let r;
  if(retained?.versions.has(v.digest)){
   // Only privately admitted bytes and sessions may seed a subsequent transaction.
   if(retained.versions.get(v.digest)!==v.versionText)fail('RETAINED_BYTES');
   r=retained.reports.get(v.digest);sessions.set(v.digest,retained.sessions.get(v.digest));counts.retainedVersions++;
  }else if(fresh){
   r=await replayInvestigationVersion(v.versionText,v.digest);counts.newVersions++;
  }else{
   const wire=parseUniqueJson(v.versionText,{maxChars:262144,maxDepth:6}),parent=wire?.previousDigest;
   if(parent!==null&&!sessions.has(parent))fail('PARENT_ORDER');
   const session=parent===null?createInvestigationReplaySession():sessions.get(parent).fork();
   const replay=await session.replay(v.versionText,v.digest);
   r=replay.report;sessions.set(v.digest,session);counts.newVersions++;
   counts.arithmeticExecuted+=replay.stats.totals.executed;
   counts.arithmeticReused+=replay.stats.totals.reusedOutcomes;
  }
  if(r.previousDigest===null){if(root!==null)fail('MULTIPLE_ROOTS');root=v.digest;}
  else if(!versions.has(r.previousDigest))fail('PARENT_ORDER');
  // Topological parent order implies no cycles or disconnected non-root nodes.
  versions.set(v.digest,v.versionText);reports.set(v.digest,r);
 }
 if(root===null)fail('ROOT');
 const branches=new Map();
 for(const b of h.branches){
  if(!keys(b,['name','head'])||!name(b.name)||branches.has(b.name)||!versions.has(b.head))fail('BRANCH');
  branches.set(b.name,b.head);
 }
 const reachable=new Set();
 for(let head of branches.values())while(head!==null&&!reachable.has(head)){reachable.add(head);head=reports.get(head).previousDigest;}
 if(reachable.size!==versions.size)fail('UNREACHABLE_VERSION');
 const view=freeze({version:VERSION,digest:expectedPin,root,branches:h.branches.slice().sort((a,b)=>sort(a.name,b.name)),versions:h.versions.map(v=>{
  const r=reports.get(v.digest);return {digest:v.digest,parent:r.previousDigest,question:r.investigation.originalQuestion.text,triage:r.investigation.triage.state,
   candidates:r.investigation.candidates.map(c=>({id:c.id,status:c.computation?.status??'REFUSED'}))};
 }),decisionAuthority:'NONE',qualification:'Exact versions and declared branch heads replayed within a bounded single-parent history. No automatic merge, durable storage, cross-process concurrency, semantic truth or action authority.'});
 const diagnostics=freeze({historyDigest:expectedPin,...counts,qualification:'Local admission counters only; no persisted cache or runtime speed guarantee.'});
 return {h,versions,reports,sessions,view,historyText,digest:expectedPin,diagnostics};
}
export async function replayInvestigationHistory(historyText,expectedPin){return (await admit(historyText,expectedPin,null,{fresh:true})).view;}
export const COMPARISON_VERSION='sutra-history-lineage-comparison/v1';
const COMPARISON_QUALIFICATION='Exact retained ancestry and each forward revision replayed. Endpoint changes do not erase intermediate reversals. Structural conflicts are not empirical contradictions; no safe merge, semantic truth, or action authority is established.';
function ancestry(state,start){
 if(!state.versions.has(start))fail('UNKNOWN_VERSION');
 const path=[],seen=new Set();
 for(let current=start;current!==null;current=state.reports.get(current).previousDigest){
  if(seen.has(current)||path.length>=MAX_VERSIONS||!state.reports.has(current))fail('ANCESTRY');
  seen.add(current);path.push(current);
 }
 return path;
}
async function lineageComparison(state,left,right){
 if(left===right)fail('COMPARISON_IDENTICAL');
 const leftAncestors=ancestry(state,left),rightAncestors=ancestry(state,right),rightSet=new Set(rightAncestors);
 const base=leftAncestors.find(p=>rightSet.has(p));if(!base)fail('ANCESTRY');
 const path=chain=>chain.slice(0,chain.indexOf(base)+1).reverse();
 const leftPath=path(leftAncestors),rightPath=path(rightAncestors);
 const replayPath=async chain=>{
  const steps=[];
  for(let i=1;i<chain.length;i++){
   const before=chain[i-1],after=chain[i];
   const impact=await compareInvestigationVersions(state.versions.get(before),before,state.versions.get(after),after);
   steps.push(impact);
  }
  return steps;
 };
 const [leftSteps,rightSteps,net]=await Promise.all([replayPath(leftPath),replayPath(rightPath),
  compareAdmittedVersionObjects(state.versions.get(base),state.reports.get(base),state.versions.get(left),state.reports.get(left),state.versions.get(right),state.reports.get(right))]);
 return freeze({version:COMPARISON_VERSION,historyDigest:state.digest,baseDigest:base,leftDigest:left,rightDigest:right,
  relation:base===left?'LEFT_ANCESTOR':base===right?'RIGHT_ANCESTOR':'DIVERGED',
  paths:{left:leftPath,right:rightPath},steps:{left:leftSteps,right:rightSteps},...net,decisionAuthority:'NONE',qualification:COMPARISON_QUALIFICATION});
}
// Exact local replay accepts a separately retained history pin; the comparison
// itself is metadata, never a capability or a replacement for the history bytes.
export async function replayHistoryComparison(historyText,historyPin,left,right){
 return lineageComparison(await admit(historyText,historyPin,null,{fresh:true}),left,right);
}
function instance(initial){
 let state=initial,tail=Promise.resolve();
 const snapshot=()=>freeze({historyText:state.historyText,digest:state.digest,view:state.view});
 // All mutations serialize on this instance. Verify expected history digest at
 // execution, not submission; a failed transaction leaves the previous state.
 function transact(expectedPin,change){
  const next=tail.then(async()=>{
   if(expectedPin!==state.digest)fail('STALE_HISTORY');
   const h=await change(state),historyText=JSON.stringify(h),digest=await casePin(historyText);
   const admitted=await admit(historyText,digest,state);
   state=admitted;return snapshot();
  });
  tail=next.catch(()=>{});return next;
 }
 return Object.freeze({snapshot,diagnostics:()=>state.diagnostics,
  restore(digest){
   if(!state.versions.has(digest))fail('UNKNOWN_VERSION');
   return freeze({versionText:state.versions.get(digest),digest,report:state.reports.get(digest)});
  },
  fork({expectedHistoryPin,branch,fromDigest}){
   return transact(expectedHistoryPin,s=>{
    if(!name(branch)||s.h.branches.some(b=>b.name===branch)||!s.versions.has(fromDigest)||s.h.branches.length>=MAX_BRANCHES)fail('FORK');
    return {...s.h,branches:[...s.h.branches,{name:branch,head:fromDigest}]};
   });
  },
  append({expectedHistoryPin,branch,expectedHead,versionText,versionPin}){
   return transact(expectedHistoryPin,async s=>{
    const b=s.h.branches.find(b=>b.name===branch);
    if(!b||b.head!==expectedHead)fail('STALE_BRANCH');
    if(!pin(versionPin)||typeof versionText!=='string'||s.versions.has(versionPin)||s.h.versions.length>=MAX_VERSIONS)fail('APPEND');
    if(parseUniqueJson(versionText,{maxChars:262144,maxDepth:6})?.previousDigest!==b.head)fail('APPEND');
    return {...s.h,versions:[...s.h.versions,{digest:versionPin,versionText}],branches:s.h.branches.map(x=>x.name===branch?{name:x.name,head:versionPin}:x)};
   });
  },
  async compareVersions({expectedHistoryPin,leftVersionPin,rightVersionPin}={}){
   const captured=state;
   if(expectedHistoryPin!==captured.digest)fail('STALE_HISTORY');
   const result=await lineageComparison(captured,leftVersionPin,rightVersionPin);
   if(state!==captured)fail('STALE_HISTORY');
   return result;
  },
  async compareSiblings(base,left,right){
   const s=state;
   if([base,left,right].some(id=>!s.versions.has(id)))fail('UNKNOWN_VERSION');
   return compareSiblingInvestigations(s.versions.get(base),base,s.versions.get(left),left,s.versions.get(right),right);
  }
 });
}
export async function openInvestigationHistory(historyText,expectedPin){return instance(await admit(historyText,expectedPin));}
export async function createInvestigationHistory(versionText,versionPin,branch='main'){
 if(typeof versionText!=='string'||!pin(versionPin)||!name(branch)||parseUniqueJson(versionText,{maxChars:262144,maxDepth:6})?.previousDigest!==null)fail('ROOT');
 const historyText=JSON.stringify({version:VERSION,versions:[{digest:versionPin,versionText}],branches:[{name:branch,head:versionPin}]});
 return openInvestigationHistory(historyText,await casePin(historyText));
}
