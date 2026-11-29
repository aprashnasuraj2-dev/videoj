// Reviewed two-parent history overlay. Original single-parent version bytes
// remain unchanged, and both parent lineages are retained in the exact history.
// Explicit conflict review is data, never a semantic or empirical truth grant.
import {casePin} from './pinned-investigation.js';
import {parseUniqueJson} from '../sutra-consent/strict-json.js';
import {openInvestigationHistory} from './investigation-history.js';
import {replayInvestigationVersion} from './investigation-revision.js';
import {projectAdmittedVersionObjects} from './sibling-branch-contrast.js';
import {verifyHistoryExtension} from './history-extension.js';
export const VERSION='sutra-reviewed-merge-history/v1',REVIEW='sutra-reviewed-merge-resolution/v1';
const MAX=262144,KINDS=['question','sources','bindings','candidates'];
const fail=c=>{throw TypeError('MERGE_HISTORY_'+c);};
const pin=x=>typeof x==='string'&&/^sha256:[a-f0-9]{64}$/.test(x);
const keys=(x,k)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const parse=(s,d=12)=>parseUniqueJson(s,{maxChars:MAX,maxDepth:d});
const sort=(a,b)=>a<b?-1:a>b?1:0;
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const canonical=x=>x===null||typeof x!=='object'?JSON.stringify(x):Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort(sort).map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
const same=(a,b)=>canonical(a)===canonical(b);
const identity=x=>x===null?Promise.resolve(null):casePin(canonical(x));
const key=(kind,id)=>kind+'/'+id;
const reason=x=>typeof x==='string'&&x.trim().length>0&&x.length<=512&&!/[\ud800-\udfff]/u.test(x);
const qualify='Exact primary versions plus separately reviewed secondary parent edges. Conflicting original object identities and both parent histories remain retained. Review is a declared selection or authored replacement, not semantic truth, independent freshness, durable storage, or action authority.';
function ancestors(parents,head){
 if(!parents.has(head))fail('UNKNOWN_VERSION');
 const found=new Set(),pending=[head];while(pending.length){const p=pending.pop();if(found.has(p))continue;found.add(p);for(const parent of parents.get(p))pending.push(parent);}
 return found;
}
function relationship(parents,left,right){
 const l=ancestors(parents,left),r=ancestors(parents,right),common=[...l].filter(x=>r.has(x));
 const nearest=common.filter(x=>!common.some(y=>y!==x&&ancestors(parents,y).has(x))).sort(sort);
 return {relation:left===right?'IDENTICAL':l.has(right)?'RIGHT_ANCESTOR':r.has(left)?'LEFT_ANCESTOR':'DIVERGED',commonAncestors:nearest};
}
function uniqueBase(parents,left,right){
 const r=relationship(parents,left,right);if(r.relation!=='DIVERGED')fail('NOT_DIVERGED');if(r.commonAncestors.length!==1)fail('AMBIGUOUS_BASE');return r.commonAncestors[0];
}
async function objectRows(base,left,right,child){
 const maps=[base,left,right,child].map(v=>projectAdmittedVersionObjects(v.versionText,v.report));
 const rows=[];
 for(const kind of KINDS){
  const entries=maps.map(m=>new Map(m[kind].map(o=>[o.id,o]))),ids=[...new Set(entries.flatMap(m=>[...m.keys()]))].sort(sort);
  for(const id of ids){
   const [b,l,r,c]=entries.map(m=>m.get(id)??null),lc=!same(b,l),rc=!same(b,r),cc=!same(b,c);
   if(!lc&&!rc&&!cc)continue;
   const conflict=lc&&rc&&!same(l,r),expected=lc?l:r;
   const classification=conflict?'CONFLICTING_CHANGES':lc&&rc?'SAME_CHANGE':lc?'LEFT_ONLY':rc?'RIGHT_ONLY':'AUTHORED_ONLY';
   const [baseIdentity,leftIdentity,rightIdentity,childIdentity]=await Promise.all([b,l,r,c].map(identity));
   rows.push({kind,id,classification,baseIdentity,leftIdentity,rightIdentity,childIdentity,requiresReview:conflict||!same(c,expected)});
  }
 }
 return rows;
}
async function validateReview(record,rows){
 if(!pin(record.reviewPin)||typeof record.reviewText!=='string'||await casePin(record.reviewText)!==record.reviewPin)fail('REVIEW_PIN');
 const review=parse(record.reviewText,7);
 if(!keys(review,['schema','baseDigest','leftDigest','rightDigest','childDigest','choices'])||review.schema!==REVIEW||['baseDigest','leftDigest','rightDigest','childDigest'].some(k=>review[k]!==record[k])||!Array.isArray(review.choices)||review.choices.length>256)fail('REVIEW_SHAPE');
 const required=new Map(rows.filter(r=>r.requiresReview).map(r=>[key(r.kind,r.id),r])),choices=new Map();
 for(const c of review.choices){
  if(!keys(c,['kind','id','choice','childIdentity','reason'])||!KINDS.includes(c.kind)||typeof c.id!=='string'||!reason(c.reason)||!['BASE','LEFT','RIGHT','AUTHORED'].includes(c.choice))fail('REVIEW_CHOICE');
  const k=key(c.kind,c.id),r=required.get(k);if(!r||choices.has(k)||c.childIdentity!==r.childIdentity)fail('REVIEW_CHOICE');
  const selected={BASE:r.baseIdentity,LEFT:r.leftIdentity,RIGHT:r.rightIdentity};
  if(c.choice==='AUTHORED'?Object.values(selected).includes(r.childIdentity):selected[c.choice]!==r.childIdentity)fail('REVIEW_IDENTITY');
  choices.set(k,c);
 }
 if(choices.size!==required.size)fail('REVIEW_INCOMPLETE');
 return rows.map(r=>({...r,review:choices.get(key(r.kind,r.id))??null}));
}
async function admit(text,expectedPin){
 if(!pin(expectedPin)||await casePin(text)!==expectedPin)fail('PIN');
 const wire=parse(text,8);
 if(!keys(wire,['version','historyText','historyPin','merges'])||wire.version!==VERSION||typeof wire.historyText!=='string'||!pin(wire.historyPin)||!Array.isArray(wire.merges)||wire.merges.length>11)fail('SHAPE');
 const history=await openInvestigationHistory(wire.historyText,wire.historyPin),primary=history.snapshot(),versions=new Map(primary.view.versions.map(v=>[v.digest,history.restore(v.digest)]));
 const byChild=new Map(),order=new Map(primary.view.versions.map((v,i)=>[v.digest,i]));let last=-1;
 for(const r of wire.merges){
  if(!keys(r,['baseDigest','leftDigest','rightDigest','childDigest','reviewText','reviewPin'])||!['baseDigest','leftDigest','rightDigest','childDigest'].every(k=>pin(r[k])&&versions.has(r[k]))||new Set([r.leftDigest,r.rightDigest,r.childDigest]).size!==3||byChild.has(r.childDigest)||order.get(r.childDigest)<=last)fail('MERGE_RECORD');
  last=order.get(r.childDigest);byChild.set(r.childDigest,r);
 }
 const parents=new Map(),reports=[];
 for(const v of primary.view.versions){
  const r=byChild.get(v.digest);
  if(!r){parents.set(v.digest,v.parent===null?[]:[v.parent]);continue;}
  if(v.parent!==r.leftDigest||!parents.has(r.leftDigest)||!parents.has(r.rightDigest)||uniqueBase(parents,r.leftDigest,r.rightDigest)!==r.baseDigest)fail('PARENTS');
  const rows=await objectRows(...[r.baseDigest,r.leftDigest,r.rightDigest,r.childDigest].map(p=>versions.get(p)));
  const reviewed=await validateReview(r,rows);
  reports.push({baseDigest:r.baseDigest,leftDigest:r.leftDigest,rightDigest:r.rightDigest,childDigest:r.childDigest,reviewPin:r.reviewPin,rows:reviewed,conflicts:reviewed.filter(x=>x.classification==='CONFLICTING_CHANGES')});
  parents.set(v.digest,[r.leftDigest,r.rightDigest]);
 }
 const view=freeze({version:VERSION,digest:expectedPin,primaryHistory:primary.view,parents:[...parents].map(([digest,parents])=>({digest,parents})),merges:reports,decisionAuthority:'NONE',qualification:qualify});
 return {wire,primary,versions,parents,view,text,pin:expectedPin};
}
const snap=s=>freeze({historyText:s.text,digest:s.pin,view:s.view});
async function pack(primary,merges){
 const text=JSON.stringify({version:VERSION,historyText:primary.historyText,historyPin:primary.digest,merges});return admit(text,await casePin(text));
}
export async function replayReviewedMergeHistory(text,expectedPin){return (await admit(text,expectedPin)).view;}
async function preview(state,{targetBranch,sourceBranch,expectedTargetHead,expectedSourceHead,versionText,versionPin}){
 const left=state.primary.view.branches.find(b=>b.name===targetBranch)?.head,right=state.primary.view.branches.find(b=>b.name===sourceBranch)?.head;
 if(!left||!right||left!==expectedTargetHead||right!==expectedSourceHead||targetBranch===sourceBranch||state.versions.has(versionPin)||!pin(versionPin))fail('BRANCH_HEAD');
 const base=uniqueBase(state.parents,left,right),report=await replayInvestigationVersion(versionText,versionPin);
 if(report.previousDigest!==left)fail('CHILD_PARENT');
 const rows=await objectRows(...[base,left,right].map(p=>state.versions.get(p)),{versionText,report});
 return freeze({schema:'sutra-reviewed-merge-preview/v1',historyPin:state.pin,baseDigest:base,leftDigest:left,rightDigest:right,childDigest:versionPin,rows,reviewRequired:rows.filter(r=>r.requiresReview),decisionAuthority:'NONE'});
}
function instance(initial){
 let state=initial,tail=Promise.resolve();
 function transact(expected,op){
  const result=tail.then(async()=>{if(expected!==state.pin)fail('STALE');const next=await op(state);state=next;return snap(state);});
  tail=result.catch(()=>{});return result;
 }
 async function underlying(s){return openInvestigationHistory(s.primary.historyText,s.primary.digest);}
 return Object.freeze({snapshot:()=>snap(state),
  restore(digest){if(!state.versions.has(digest))fail('UNKNOWN_VERSION');return state.versions.get(digest);},
  compareAncestry({expectedHistoryPin,leftDigest,rightDigest}={}){
   if(expectedHistoryPin!==state.pin)fail('STALE');return freeze({historyPin:state.pin,leftDigest,rightDigest,...relationship(state.parents,leftDigest,rightDigest),decisionAuthority:'NONE'});
  },
  async prepareMerge(input={}){
   const captured=state;if(input.expectedHistoryPin!==captured.pin)fail('STALE');
   const result=await preview(captured,input);if(captured!==state)fail('STALE');return result;
  },
  appendReviewedMerge(input={}){
   return transact(input.expectedHistoryPin,async s=>{
    const plan=await preview(s,input);
    const record={baseDigest:plan.baseDigest,leftDigest:plan.leftDigest,rightDigest:plan.rightDigest,childDigest:plan.childDigest,reviewText:input.reviewText,reviewPin:input.reviewPin};
    await validateReview(record,plan.rows);
    const history=await underlying(s),primary=await history.append({expectedHistoryPin:s.primary.digest,branch:input.targetBranch,expectedHead:plan.leftDigest,versionText:input.versionText,versionPin:input.versionPin});
    return pack(primary,[...s.wire.merges,record]);
   });
  },
  append({expectedHistoryPin,branch,expectedHead,versionText,versionPin}={}){
   return transact(expectedHistoryPin,async s=>{const h=await underlying(s),primary=await h.append({expectedHistoryPin:s.primary.digest,branch,expectedHead,versionText,versionPin});return pack(primary,s.wire.merges);});
  },
  fork({expectedHistoryPin,branch,fromDigest}={}){
   return transact(expectedHistoryPin,async s=>{const h=await underlying(s),primary=await h.fork({expectedHistoryPin:s.primary.digest,branch,fromDigest});return pack(primary,s.wire.merges);});
  }
 });
}
export async function createReviewedMergeHistory(historyText,historyPin){
 const h=await openInvestigationHistory(historyText,historyPin);return instance(await pack(h.snapshot(),[]));
}
export async function openReviewedMergeHistory(text,pin){return instance(await admit(text,pin));}
export async function verifyReviewedMergeHistoryExtension({previousText,previousPin,nextText,nextPin}={}){
 const [old,next]=await Promise.all([admit(previousText,previousPin),admit(nextText,nextPin)]);
 const primary=await verifyHistoryExtension({previousText:old.primary.historyText,previousPin:old.primary.digest,nextText:next.primary.historyText,nextPin:next.primary.digest});
 if(old.wire.merges.some((r,i)=>!same(r,next.wire.merges[i]))||next.wire.merges.slice(old.wire.merges.length).some(r=>old.versions.has(r.childDigest)))fail('RETROACTIVE_MERGE');
 return freeze({status:previousPin===nextPin?'UNCHANGED':'APPEND_ONLY_EXTENSION',previousPin,nextPin,primary,addedMergeChildren:next.wire.merges.slice(old.wire.merges.length).map(r=>r.childDigest),decisionAuthority:'NONE'});
}
