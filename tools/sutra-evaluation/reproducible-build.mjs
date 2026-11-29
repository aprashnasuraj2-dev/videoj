// Run from repository root. Two detached clean worktrees, never reuse dist.
// Tool identities and all output differences are retained; differences fail.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,readdirSync,readFileSync,writeFileSync,rmSync,lstatSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join,relative,resolve} from 'node:path';
const root=execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim();
const command=(cmd,args,cwd=root,env=process.env)=>execFileSync(cmd,args,{cwd,env,encoding:'utf8',maxBuffer:16*1024*1024}).trim();
const sha=s=>createHash('sha256').update(s).digest('hex');
export function buildManifest(root){
 const out=[];function visit(dir){for(const name of readdirSync(dir).sort()){const path=join(dir,name),st=lstatSync(path);if(st.isDirectory())visit(path);else if(st.isFile())out.push({path:relative(root,path).split('\\').join('/'),bytes:st.size,sha256:sha(readFileSync(path))});else throw Error('REPRO_NONREGULAR_FILE');}}
 visit(root);return out.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
}
export function compareBuildManifests(a,b){
 const x=new Map(a.map(r=>[r.path,r])),y=new Map(b.map(r=>[r.path,r]));
 return [...new Set([...x.keys(),...y.keys()])].sort().flatMap(path=>{const l=x.get(path)??null,r=y.get(path)??null;return l&&r&&l.sha256===r.sha256&&l.bytes===r.bytes?[]:[{path,first:l,second:r}];});
}
export function runReproducibleBuild(expected,output){
 if(!/^[a-f0-9]{40}$/.test(expected)||command('git',['rev-parse','HEAD'])!==expected||!output)throw Error('REPRO_SOURCE');
 const temp=mkdtempSync(join(tmpdir(),'sutra-repro-')),worktrees=[],report={schema:'sutra-reproducible-build/v1',sourceRevision:expected,tools:{node:process.version,npm:command('npm',['--version']),rustc:command('rustc',['--version','--verbose']),python:command('python3',['--version']),runnerImage:process.env.ImageOS??null,runnerVersion:process.env.ImageVersion??null},sourceDateEpoch:command('git',['show','-s','--format=%ct',expected]),lockSha256:sha(readFileSync(join(root,'apps/sutra-v2/package-lock.json'))),builds:[],differences:null,state:'FAILED'};
 try{
  if(report.tools.node!=='v24.22.3'||report.tools.npm!=='11.19.1'||!report.tools.rustc.startsWith('rustc 1.100.0')||report.tools.python!=='Python 3.12.12')throw Error('REPRO_TOOLCHAIN');
  const env={...process.env,SOURCE_DATE_EPOCH:report.sourceDateEpoch,TZ:'UTC',LC_ALL:'C.UTF-8'};
  for(const label of ['first','second']){
   const dir=join(temp,label);command('git',['worktree','add','--detach',dir,expected]);worktrees.push(dir);
   if(command('git',['rev-parse','HEAD'],dir)!==expected||command('git',['status','--porcelain'],dir)!=='')throw Error('REPRO_WORKTREE');
   execFileSync('npm',['ci','--prefix','apps/sutra-v2'],{cwd:dir,env,stdio:['ignore','inherit','inherit'],timeout:180000});
   execFileSync(process.execPath,['apps/sutra-v2/build.mjs'],{cwd:dir,env,stdio:['ignore','inherit','inherit'],timeout:180000});
   const manifest=buildManifest(join(dir,'apps/sutra-v2/dist'));if(!manifest.some(x=>x.path==='support-lattice.wasm')||!manifest.some(x=>x.path==='index.html'))throw Error('REPRO_ARTIFACTS');
   report.builds.push({label,manifest,manifestSha256:sha(JSON.stringify(manifest))});
  }
  report.differences=compareBuildManifests(report.builds[0].manifest,report.builds[1].manifest);report.state=report.differences.length?'HASH_DIFFERENCES':'IDENTICAL';
 }catch(e){report.failure=e?.code==='ETIMEDOUT'?'BUILD_TIMEOUT':typeof e?.message==='string'&&/^REPRO_[A-Z_]+$/.test(e.message)?e.message:'BUILD_COMMAND_FAILED';}
 finally{for(const dir of worktrees.reverse())try{command('git',['worktree','remove','--force',dir]);}catch{report.cleanupFailed=true;}rmSync(temp,{force:true,recursive:true});mkdirSync(resolve(output,'..'),{recursive:true});writeFileSync(output,JSON.stringify(report,null,2)+'\n');}
 return report;
}
if(process.argv[1]&&resolve(process.argv[1])===new URL(import.meta.url).pathname){const r=runReproducibleBuild(process.argv[2],process.argv[3]);console.log(JSON.stringify({state:r.state,differences:r.differences?.length??null,sourceRevision:r.sourceRevision}));if(r.state!=='IDENTICAL'||r.cleanupFailed)process.exitCode=1;}
