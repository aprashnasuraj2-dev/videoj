// GitHub Actions read-only metadata check. No secret values or artifact
// download URLs are retained. Uses the exact PR merge-base, not mutable branch name.
import {readFileSync,writeFileSync} from 'node:fs';
import {verifyEvidenceDelta} from './evidence-delta.mjs';
const repo=process.env.GITHUB_REPOSITORY,token=process.env.GITHUB_TOKEN,base=process.env.BASE_REVISION,head=process.env.EXPECTED_REVISION,out=process.argv[2];
if(repo!=='aprashnasuraj2-dev/videoj'||!token||!out||![base,head].every(s=>/^[a-f0-9]{40}$/.test(s??'')))throw Error('EVIDENCE_CI_CONFIGURATION');
async function get(path){
 const response=await fetch('https://api.github.com/repos/'+repo+path,{headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},redirect:'error',signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error('EVIDENCE_CI_HTTP_'+response.status);
 return response.json();
}
let result;
try{
 const compare=await get('/compare/'+base+'...'+head+'?per_page=1'),mergeBase=compare.merge_base_commit?.sha;
 if(!/^[a-f0-9]{40}$/.test(mergeBase??''))throw Error('EVIDENCE_CI_MERGE_BASE');
 const old=await get('/contents/docs/sutra-v2/progress.json?ref='+mergeBase);
 if(old.encoding!=='base64'||typeof old.content!=='string')throw Error('EVIDENCE_CI_BASE_CONTENT');
 const baseline=JSON.parse(Buffer.from(old.content,'base64').toString('utf8')),current=JSON.parse(readFileSync('docs/sutra-v2/progress.json','utf8'));
 result=await verifyEvidenceDelta(baseline,current,(kind,id)=>get(kind==='run'?'/actions/runs/'+id:'/actions/jobs/'+id));
 result={...result,mergeBase,head,authority:'READ_ONLY_GITHUB_METADATA'};
}catch(e){result={eligible:false,head,error:/^EVIDENCE_CI_[A-Z0-9_]+$/.test(e?.message??'')?e.message:'EVIDENCE_CI_FAILED'};}
writeFileSync(out,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({eligible:result.eligible,addedReceipts:result.addedReceipts??null,errors:result.errors??[result.error]}));if(!result.eligible)process.exitCode=1;
