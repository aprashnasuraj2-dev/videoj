// Read-only migration inventory on the exact checked-out source tree.
// Conservative literal-reference evidence, NOT a deletion authorization or
// proof of dynamic dependency closure. No provider or network operations.
import {execFileSync} from 'node:child_process';
import {lstat,readFile,mkdir,writeFile} from 'node:fs/promises';
import {basename,extname,resolve} from 'node:path';
const root=execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim();
const revision=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
const tracked=execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024}).split('\0').filter(Boolean).sort();
const prefix='apps/sutra-v2/src/',sdk=new Set(['runtime-entry.js','knowledge-runtime-entry.js']);
const excludedPublic=new Set(['offline.html','orbit-sw.js','orbit.webmanifest','sutra-orbit.svg','agents/sutra.network.json','agents/investigation.network.json','agents/reviewed-investigation.network.json','agents/peer-investigation.network.json']);
const candidates=tracked.filter(p=>p.startsWith(prefix)&&!p.startsWith(prefix+'consumer/')&&!sdk.has(p.slice(prefix.length))||p.startsWith('apps/sutra-v2/public/')&&excludedPublic.has(p.slice('apps/sutra-v2/public/'.length)));
const candidatesSet=new Set(candidates);
const textExt=new Set(['.js','.mjs','.cjs','.ts','.tsx','.jsx','.css','.html','.json','.jsonc','.md','.yml','.yaml','.toml','.py','.sh','.txt','.webmanifest']);
const classify=p=>candidatesSet.has(p)?'legacy-candidate':p.startsWith('.github/workflows/')?'workflow':p.startsWith('docs/')||p.endsWith('.md')?'documentation':p.includes('/test/')||p.includes('/tests/')||/\.test\.[cm]?[jt]s$/.test(p)?'test':p.startsWith(prefix+'consumer/')||sdk.has(p.slice(prefix.length))&&p.startsWith(prefix)?'current-frontend-or-sdk':'other-tracked-text';
const leafMap=new Map();
for(const path of candidates){const leaf=basename(path),list=leafMap.get(leaf)??[];list.push(path);leafMap.set(leaf,list);}
const escape=v=>v.replace(/[.*+?^$()|[\]\\]/g,'\\$&');
const matcher=leafMap.size?new RegExp('(?<![A-Za-z0-9_.-])(?:'+[...leafMap.keys()].sort((a,b)=>b.length-a.length||a.localeCompare(b)).map(escape).join('|')+')(?![A-Za-z0-9_.-])','g'):null;
const references=new Map(candidates.map(p=>[p,new Map()])),skipped=[];
let scanned=0;
for(const path of tracked){
 if(!textExt.has(extname(path))||path.endsWith('/package-lock.json'))continue;
 const full=resolve(root,path),info=await lstat(full);
 if(!info.isFile()||info.size>2*1024*1024){skipped.push({path,reason:'nonregular-or-over-2MiB'});continue;}
 scanned++;const body=await readFile(full,'utf8');if(!matcher)continue;
 const lines=body.split('\n');
 for(let i=0;i<lines.length;i++){
  for(const match of lines[i].matchAll(matcher)){
   for(const candidate of leafMap.get(match[0])){
    if(candidate===path)continue;
    const map=references.get(candidate),previous=map.get(path)??{path,category:classify(path),occurrences:0,firstLine:i+1,exactPathMention:false};
    previous.occurrences++;
    if(lines[i].includes(candidate))previous.exactPathMention=true;
    map.set(path,previous);
   }
  }
 }
}
const inventory=candidates.map(path=>{
 const refs=[...references.get(path).values()].sort((a,b)=>a.path.localeCompare(b.path));
 const nonHistorical=refs.filter(r=>!['legacy-candidate','documentation'].includes(r.category));
 return {path,kind:path.startsWith(prefix)?'legacy-source':'retired-public-source',references:refs,nonHistoricalLiteralReferenceFiles:nonHistorical.length};
});
// Retain every candidate with a literal reference from active tracked text,
// then conservatively retain its transitive candidate references. Preserve
// historical public artifacts and non-UI components as additional roots.
// This deliberately over-retains basename collisions.
const uiNames=new Set(['agent-studio','master','orbit','main','reviewed-workspace','pinned-workspace','workspace','debugger','quiz']);
const uiCandidate=path=>{const ext=extname(path),stem=basename(path,ext);return ext==='.css'||['.js','.mjs'].includes(ext)&&(uiNames.has(stem)||['-view','-panel','-console','-lab'].some(s=>stem.endsWith(s)));};
const retained=new Set(inventory.filter(x=>x.nonHistoricalLiteralReferenceFiles||x.kind==='retired-public-source'||!uiCandidate(x.path)).map(x=>x.path));
const initialRoots=[...retained].sort();
let changed=true;
while(changed){changed=false;for(const item of inventory)if(!retained.has(item.path)&&item.references.some(r=>r.category==='legacy-candidate'&&retained.has(r.path))){retained.add(item.path);changed=true;}}
const disconnectedUi=inventory.filter(x=>!retained.has(x.path)).map(x=>x.path);
const report={profile:'sutra-legacy-source-inventory/v1',revision,qualification:'conservative-literal-reference-closure-not-dynamic-dependency-proof',scannedTextFiles:scanned,skippedEligibleTextFiles:skipped,exclusions:['binary/nonlisted text extensions','package-lock.json','files larger than 2 MiB','dynamic/generated references not inferred'],initialRetentionRoots:initialRoots,retainedCandidates:[...retained].sort(),disconnectedUiCandidates:disconnectedUi,inventory};
const dir=resolve(root,'apps/sutra-v2/test-output');await mkdir(dir,{recursive:true});await writeFile(resolve(dir,'legacy-source-inventory.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({fixture:'legacy-source-inventory',revision,scannedTextFiles:scanned,skippedEligibleTextFiles:skipped.length,legacyCandidates:inventory.filter(x=>x.kind==='legacy-source').length,retiredPublicCandidates:inventory.filter(x=>x.kind==='retired-public-source').length,withoutNonHistoricalLiteralReferences:inventory.filter(x=>!x.nonHistoricalLiteralReferenceFiles).map(x=>x.path),retentionRoots:initialRoots.length,retainedClosure:retained.size,disconnectedUiCandidates:disconnectedUi,qualification:report.qualification}));
