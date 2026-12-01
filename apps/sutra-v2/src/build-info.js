import {compiledRevision} from './compiled-revision.js';
const by=id=>document.getElementById(id);
const status=by('build-info-status');
const text=(id,value)=>{const node=by(id);if(node)node.textContent=value;};
function summarize(value){
 if(!value||typeof value!=='object')return 'Unavailable';
 const entries=[];
 for(const [key,state] of Object.entries(value)){
  const display=Array.isArray(state)?state.length+' website actions':String(state);
  entries.push(key.replace(/([A-Z])/g,' $1')+': '+display);
 }
 return entries.join(' · ');
}
(async()=>{
 if(!status)return;
 try{
  const response=await fetch('./build-info.json',{cache:'no-store',credentials:'same-origin',headers:{Accept:'application/json'}});
  if(!response.ok)throw new Error('BUILD_INFO_HTTP_'+response.status);
  const info=await response.json();
  if(info?.schema!=='sutra-build-info/v1'||typeof info.sourceCommit!=='string'||!compiledRevision||info.sourceCommit!==compiledRevision)throw new Error('BUILD_INFO_REVISION_MISMATCH');
  text('build-info-release',info.releaseId||'Unknown');
  text('build-info-commit',info.sourceCommit);
  text('build-info-time',info.buildTimestamp?info.buildTimestamp+' · '+info.timestampSource:'Unavailable');
  text('build-info-runtime',info.runtime?.package&&info.runtime?.version?info.runtime.package+' '+info.runtime.version:'Unavailable');
  text('build-info-capabilities',summarize(info.capabilities));
  status.textContent='Exact compiled build metadata loaded. Public capability health still requires live acceptance evidence.';
  status.dataset.state='ready';
 }catch{
  status.textContent='Build metadata unavailable for this artifact. Treat deployment provenance as unverified.';
  status.dataset.state='refused';
 }
})();
