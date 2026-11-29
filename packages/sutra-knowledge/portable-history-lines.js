// Larger read-only portable history without widening any individual wire parser
// or the durable store profile. Every line/version remains separately bounded.
import {parseUniqueJson} from '../sutra-consent/strict-json.js';
import {replayInvestigationVersion} from './investigation-revision.js';
import {openInvestigationHistory} from './investigation-history.js';
export const PORTABLE_HISTORY_LIMITS=Object.freeze({maxBytes:2097152,maxVersions:32,maxBranches:8,maxRecordBytes:262144,maxMilliseconds:20000});
const schema='sutra-portable-history-lines/v1',bytes=s=>new TextEncoder().encode(s).length,PIN=/^sha256:[a-f0-9]{64}$/,ID=/^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
const fail=c=>{throw Error('PORTABLE_HISTORY_'+c);};
export async function portableHistoryPin(text){if(typeof text!=='string'||!text.isWellFormed()||text.length>PORTABLE_HISTORY_LIMITS.maxBytes||bytes(text)>PORTABLE_HISTORY_LIMITS.maxBytes)fail('SIZE');return 'sha256:'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');}
const keys=(x,k)=>x&&typeof x==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(x))&&Reflect.ownKeys(x).length===k.length&&k.every(n=>{const d=Object.getOwnPropertyDescriptor(x,n);return d?.enumerable&&Object.hasOwn(d,'value');});
const dense=x=>Array.isArray(x)&&Object.getPrototypeOf(x)===Array.prototype&&Reflect.ownKeys(x).length===x.length+1&&Array.from({length:x.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(x,String(i));return d?.enumerable&&Object.hasOwn(d,'value');}).every(Boolean);
export async function openPortableHistoryLines(archiveText,archivePin,{signal}={}){
 const started=performance.now(),check=()=>{if(signal?.aborted)fail('CANCELLED');if(performance.now()-started>PORTABLE_HISTORY_LIMITS.maxMilliseconds)fail('DEADLINE');};check();
 if(typeof archiveText!=='string'||archiveText.length<1||archiveText.length>PORTABLE_HISTORY_LIMITS.maxBytes||bytes(archiveText)>PORTABLE_HISTORY_LIMITS.maxBytes||!archiveText.endsWith('\n')||archiveText.includes('\r')||typeof archivePin!=='string'||!PIN.test(archivePin)||await portableHistoryPin(archiveText)!==archivePin)fail('BYTES_OR_PIN');check();
 const lines=archiveText.slice(0,-1).split('\n');if(lines.length<2||lines.length>33||lines.some(s=>!s||bytes(s)>PORTABLE_HISTORY_LIMITS.maxRecordBytes))fail('RECORD_LIMIT');
 const header=parseUniqueJson(lines[0],{maxChars:16384,maxDepth:4});
 if(!keys(header,['schema','count','root','branches'])||JSON.stringify(header)!==lines[0]||header.schema!==schema||!Number.isSafeInteger(header.count)||header.count<1||header.count>32||header.count!==lines.length-1||!PIN.test(header.root)||!Array.isArray(header.branches)||header.branches.length<1||header.branches.length>8)fail('HEADER');
 const known=new Map(),versions=[],reports=new Map();let root=null;
 for(const line of lines.slice(1)){
  check();const row=parseUniqueJson(line,{maxChars:262144,maxDepth:4});if(JSON.stringify(row)!==line||!keys(row,['digest','versionText'])||typeof row.digest!=='string'||!PIN.test(row.digest)||known.has(row.digest)||typeof row.versionText!=='string')fail('VERSION');
  const report=await replayInvestigationVersion(row.versionText,row.digest);check();
  if(report.previousDigest===null){if(root!==null)fail('MULTIPLE_ROOTS');root=row.digest;}else if(!known.has(report.previousDigest))fail('PARENT_ORDER');
  known.set(row.digest,Object.freeze({...row}));reports.set(row.digest,report);
  versions.push(Object.freeze({digest:row.digest,parent:report.previousDigest,question:report.investigation.originalQuestion.text,triage:report.investigation.triage.state,candidates:Object.freeze(report.investigation.candidates.map(c=>Object.freeze({id:c.id,status:c.computation?.status??'REFUSED'})))}));
 }
 if(root!==header.root)fail('ROOT');const names=new Set(),reachable=new Set();
 for(const branch of header.branches){if(!keys(branch,['name','head'])||!ID.test(branch.name)||names.has(branch.name)||!known.has(branch.head))fail('BRANCH');names.add(branch.name);for(let head=branch.head;head!==null&&!reachable.has(head);head=reports.get(head).previousDigest)reachable.add(head);}
 if(reachable.size!==known.size)fail('UNREACHABLE_VERSION');check();
 const summary=Object.freeze({schema,root,versionCount:known.size,branches:Object.freeze(header.branches.map(b=>Object.freeze({...b}))),byteLength:bytes(archiveText),versions:Object.freeze(versions),limits:PORTABLE_HISTORY_LIMITS,authority:'NONE',qualification:'Read-only portable single-parent history. Every exact version replays; no durable-store widening, automatic restoration, credentials, freshness, semantic truth or action authority.'});
 reports.clear();return Object.freeze({archiveText,archivePin,summary,elapsedMilliseconds:performance.now()-started,select(digest){const row=known.get(digest);if(!row)fail('SELECTION');return row;}});
}
export async function sealPortableHistoryLines({versions,branches},{signal}={}){
 if(!dense(versions)||!versions.length||versions.length>32||!dense(branches)||!branches.length||branches.length>8)fail('COUNT');
 if(versions.some(v=>!keys(v,['digest','versionText'])||typeof v.digest!=='string'||!PIN.test(v.digest)||typeof v.versionText!=='string'||v.versionText.length>262144||bytes(v.versionText)>262144)||branches.some(b=>!keys(b,['name','head'])||typeof b.name!=='string'||!ID.test(b.name)||typeof b.head!=='string'||!PIN.test(b.head)))fail('VERSION_OR_BRANCH');
 const first=versions[0];if(!keys(first,['digest','versionText']))fail('VERSION');
 const header={schema,count:versions.length,root:first.digest,branches},archiveText=[JSON.stringify(header),...versions.map(v=>JSON.stringify(v))].join('\n')+'\n';
 if(bytes(archiveText)>PORTABLE_HISTORY_LIMITS.maxBytes)fail('SIZE');return openPortableHistoryLines(archiveText,await portableHistoryPin(archiveText),{signal});
}
export async function exportPortableHistoryLines(historyText,historyPin,{signal}={}){
 const history=await openInvestigationHistory(historyText,historyPin),snapshot=JSON.parse(history.snapshot().historyText);return sealPortableHistoryLines(snapshot,{signal});
}
