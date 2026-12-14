import {collectReadReceipts} from './read-receipt.mjs';
const reject=()=>{throw Error('COMPARISON_RECORD_INVALID');};
const text=(v,max=256)=>{if(typeof v!=='string'||!v.trim()||v.length>max||/[\u0000-\u001f\u007f]/.test(v))reject();return v;};
const revision=v=>{if(typeof v!=='string'||!/^[a-f0-9]{7,64}$/.test(v))reject();return v;};
const count=(v,max=10000000)=>{if(!Number.isSafeInteger(v)||v<0||v>max)reject();return v;};
const digest=v=>{if(typeof v!=='string'||!/^[a-f0-9]{64}$/.test(v))reject();return v;};
const endpoint=v=>{if(typeof v!=='string'||v.length>2048)reject();let u;try{u=new URL(v);}catch{reject();}if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.search||u.hash||u.protocol==='http:'&&!['localhost','127.0.0.1','[::1]'].includes(u.hostname))reject();return u.href;};
const pins=v=>({manifest:digest(v?.manifest),definition:digest(v?.definition)});
const checks=rows=>{if(!Array.isArray(rows)||rows.length>24)reject();return rows.map(row=>{if(!row||typeof row!=='object'||Array.isArray(row)||!['pass','fail','unknown','conflict','omitted'].includes(row.state))reject();const out={id:text(row.id,80),state:row.state};if(row.count!==undefined)out.count=count(row.count,10000);return Object.freeze(out);});};
const summarizeArm=(arm,armChecks)=>{
 if(!arm||!['completed','failed','cancelled','missing'].includes(arm.status)||typeof arm.elapsedMs!=='number'||!Number.isFinite(arm.elapsedMs)||arm.elapsedMs<0||arm.elapsedMs>600000)reject();
 const out={status:arm.status,elapsedMs:Math.round(arm.elapsedMs),checks:Object.freeze(checks(armChecks??[]))};
 if(arm.status!=='completed'){out.error=typeof arm.error==='string'&&/^[A-Z][A-Z0-9_]{1,80}$/.test(arm.error)?arm.error:'INCOMPLETE';return Object.freeze(out);}
 const r=arm.result;if(!r||typeof r!=='object'||Array.isArray(r))reject();
 out.route={provider:text(r.provider,80),model:text(r.model,160),routeRef:text(r.routeRef,256)};
 out.counts={logicalModelCalls:count(r.counts?.logicalModelCalls,32),observedToolCalls:count(r.counts?.observedToolCalls,64),reportedTokens:r.counts?.reportedTokens===null?null:count(r.counts?.reportedTokens,10000000)};
 if(r.publication){out.publication={network:text(r.publication.network,80),digests:pins(r.publication.digests)};}
 if(r.peer){out.peer={network:text(r.peer.network,80),origin:new URL(endpoint(r.peer.origin)).origin,digests:pins(r.peer.digests)};}
 out.readReceipts=collectReadReceipts(r.peerReadReceipts??[]);
 return Object.freeze(out);
};
export function createComparisonRecord({appRevision,taskId,rubricVersion,comparison,checksByArm={}}={}){
 if(!comparison||!comparison.arms||typeof comparison.comparable!=='boolean'||!['complete','incomplete'].includes(comparison.status))reject();
 const a=summarizeArm(comparison.arms.a,checksByArm.a),b=summarizeArm(comparison.arms.b,checksByArm.b),hasDirect=comparison.arms.direct!==undefined,direct=hasDirect?summarizeArm(comparison.arms.direct,checksByArm.direct):null;
 return Object.freeze({profile:hasDirect?'sutra-comparison-record/v2':'sutra-comparison-record/v1',authority:'browser-observed-metadata-only',appRevision:revision(appRevision),taskId:text(taskId,120),rubricVersion:text(rubricVersion,120),comparable:comparison.comparable,status:comparison.status,arms:Object.freeze(hasDirect?{direct,baseline:a,peer:b}:{baseline:a,peer:b}),limitations:Object.freeze(['No task content or model response is included.','Each arm has an equal independent execution ceiling; actual usage may differ.','Read receipts show browser-observed bounded events, not publisher truth.','A deterministic replay does not reproduce model inference.'])});
}
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
const hash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canonical(value))))),b=>b.toString(16).padStart(2,'0')).join('');
const iso=v=>{if(typeof v!=='string'||!Number.isFinite(Date.parse(v))||new Date(Date.parse(v)).toISOString()!==v)reject();return v;};
const publicRecord=row=>{if(!row||typeof row!=='object'||Array.isArray(row))reject();return Object.freeze({id:text(row.id,120),deadline:text(row.deadline,10),url:endpoint(row.url)});};
export async function sealFixturePack({taskId,rubricVersion,startIso,endExclusiveIso,referenceRecords=[],translationRequiredDate=null,sourceLabel='public fixture'}={}){
 if(!Array.isArray(referenceRecords)||referenceRecords.length>100)reject();const start=iso(startIso),end=iso(endExclusiveIso);if(Date.parse(end)<=Date.parse(start))reject();
 const fixture=Object.freeze({profile:'sutra-comparison-fixture/v1',taskId:text(taskId,120),rubricVersion:text(rubricVersion,120),window:Object.freeze({startIso:start,endExclusiveIso:end}),referenceRecords:Object.freeze(referenceRecords.map(publicRecord)),translationRequiredDate:translationRequiredDate===null?null:text(translationRequiredDate,80),sourceLabel:text(sourceLabel,120)});
 return Object.freeze({profile:'sutra-comparison-fixture-pack/v1',fixture,digest:await hash(fixture)});
}
export async function openFixturePack(pack){
 if(!pack||pack.profile!=='sutra-comparison-fixture-pack/v1'||!pack.fixture||digest(pack.digest)!==await hash(pack.fixture))reject();
 const f=pack.fixture;if(f.profile!=='sutra-comparison-fixture/v1')reject();
 return (await sealFixturePack({taskId:f.taskId,rubricVersion:f.rubricVersion,startIso:f.window?.startIso,endExclusiveIso:f.window?.endExclusiveIso,referenceRecords:f.referenceRecords,translationRequiredDate:f.translationRequiredDate,sourceLabel:f.sourceLabel})).fixture;
}
