// Missing license fields in npm's lockfile are not permission to guess.
import {inspectNpmLock} from './release-ci-evidence.js';
const name=/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/;
export async function resolveMissingLockLicenses(lock,loadExactVersion){
 if(typeof loadExactVersion!=='function')throw Error('LOCK_METADATA_LOADER');
 const first=inspectNpmLock(lock),copy=structuredClone(lock),observations=[];
 // Only missing license metadata may be enriched. Never override an explicit
 // unsupported license or malformed integrity/registry/version.
 const missing=first.issues.filter(x=>x.reason==='LICENSE_REVIEW'&&lock.packages[x.path]?.license==null);
 if(missing.length>64)throw Error('LOCK_METADATA_LIMIT');
 for(const issue of missing){
  const row=first.entries.find(x=>x.path===issue.path);
  if(!row||!name.test(row.name)||first.issues.some(x=>x.path===row.path&&x.reason!=='LICENSE_REVIEW'))continue;
  let result;try{result=await loadExactVersion(row.name,row.version);}catch{observations.push({path:row.path,name:row.name,version:row.version,state:'UNAVAILABLE'});continue;}
  const matches=result?.name===row.name&&result?.version===row.version&&result?.dist?.integrity===row.integrity&&result?.dist?.tarball===row.resolved;
  if(!matches||typeof result.license!=='string'||result.license.length>128){observations.push({path:row.path,name:row.name,version:row.version,state:'UNVERIFIED_METADATA'});continue;}
  copy.packages[row.path].license=result.license;
  observations.push({path:row.path,name:row.name,version:row.version,integrity:row.integrity,tarball:row.resolved,license:result.license,state:'EXACT_REGISTRY_DECLARATION'});
 }
 return {lock:copy,metadata:inspectNpmLock(copy),observations,authority:'EXACT_REGISTRY_DECLARATION_NOT_LICENSE_TEXT_REVIEW'};
}
export async function loadNpmVersion(nameValue,version){
 if(!name.test(nameValue)||!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(version))throw Error('LOCK_METADATA_ID');
 const url='https://registry.npmjs.org/'+encodeURIComponent(nameValue)+'/'+encodeURIComponent(version);
 const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(10000),headers:{Accept:'application/json'}});
 if(!response.ok||!response.body)throw Error('LOCK_METADATA_HTTP');
 const reader=response.body.getReader(),parts=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1_048_576)throw Error('LOCK_METADATA_SIZE');parts.push(value);}}finally{await reader.cancel().catch(()=>{});}
 return JSON.parse(Buffer.concat(parts).toString('utf8'));
}
