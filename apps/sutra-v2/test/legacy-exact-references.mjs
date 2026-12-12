// Exact-path migration evidence; not a JS parser or deletion authorization.
// Scan quoted literals (imports, require, new URL, readFile, CSS and config)
// and literal repo-relative paths. Keep dynamic/ambiguous references visible.
import {posix} from 'node:path';
import {execFileSync} from 'node:child_process';
import {readFile,lstat,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const prefix='apps/sutra-v2/src/';
const extensions=['','.js','.mjs','.cjs','.ts','.tsx','.jsx','.css','.json','/index.js','/index.mjs'];
const textExt=new Set(['.js','.mjs','.cjs','.ts','.tsx','.jsx','.css','.html','.json','.jsonc','.yml','.yaml','.toml','.py','.sh','.txt','.webmanifest']);
const sdk=new Set(['runtime-entry.js','knowledge-runtime-entry.js']);
export function resolveTrackedLiteral(from,value,tracked){
 if(typeof value!=='string'||value.length>1024||/[\x00-\x20\\?#]/.test(value))return [];
 const found=new Set();
 const bases=value.startsWith('./')||value.startsWith('../')?[posix.normalize(posix.join(posix.dirname(from),value))]:value.startsWith(prefix)||value.startsWith('apps/sutra-v2/public/')?[value]:[];
 // Non-relative bare module names never resolve by basename.
 for(const base of bases)if(!base.startsWith('../')&&!posix.isAbsolute(base))for(const suffix of extensions){const candidate=base+suffix;if(tracked.has(candidate))found.add(candidate);}
 return [...found].sort();
}
export function exactReferences(from,body,tracked){
 const refs=new Map(),dynamic=[];
 const add=(value,kind,line)=>{for(const target of resolveTrackedLiteral(from,value,tracked)){if(target===from)continue;const key=target+'|'+kind;const old=refs.get(key);if(!old)refs.set(key,{target,kind,line});}};
 const lines=body.split('\n');
 for(let i=0;i<lines.length;i++){
  const line=lines[i];
  // All quoted path-like literals, including non-import filesystem consumers.
  for(const m of line.matchAll(/(["'\x60])((?:\.\.?\/|apps\/sutra-v2\/(?:src|public)\/)[A-Za-z0-9_./@+-]+)\1/g))add(m[2],'literal',i+1);
  // Workflow and shell unquoted exact repository paths.
  for(const m of line.matchAll(/(?:^|[\s"'=])((?:apps\/sutra-v2\/(?:src|public)\/)[A-Za-z0-9_./@+-]+)(?=$|[\s"',;:)\]])/g))add(m[1],'repo-path',i+1);
  if(/\b(?:import|require)\s*\(\s*(?!["'\x60])[^)\s]/.test(line)||/import\.meta\.glob\s*\(/.test(line)||/\b(?:readFile|readFileSync|new URL|resolve|join)\s*\(.*\$\{/.test(line))dynamic.push(i+1);
 }
 return {references:[...refs.values()],dynamicLines:dynamic};
}
export function migrationClosure(candidates,edges,roots){
 const retained=new Set(roots),queue=[...retained];
 while(queue.length){const from=queue.pop();for(const to of edges.get(from)??[])if(candidates.has(to)&&!retained.has(to)){retained.add(to);queue.push(to);}}
 return [...retained].sort();
}
async function main(){
 const root=execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim(),revision=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
 const paths=execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024}).split('\0').filter(Boolean).sort(),tracked=new Set(paths);
 const candidates=new Set(paths.filter(p=>p.startsWith(prefix)&&!p.startsWith(prefix+'consumer/')&&!sdk.has(p.slice(prefix.length))));
 const roots=new Set(),edges=new Map(),incoming=new Map([...candidates].map(p=>[p,[]])),dynamic=[],skipped=[];
 let scanned=0;
 for(const from of paths){
  if(!textExt.has(posix.extname(from))||from.endsWith('/package-lock.json'))continue;
  const full=posix.join(root,from),info=await lstat(full);
  if(!info.isFile()||info.size>2*1024*1024){skipped.push(from);continue;}
  const body=await readFile(full,'utf8'),r=exactReferences(from,body,tracked);scanned++;
  for(const e of r.references){if(!candidates.has(e.target))continue;const list=edges.get(from)??new Set();list.add(e.target);edges.set(from,list);incoming.get(e.target).push({from,kind:e.kind,line:e.line});if(!candidates.has(from))roots.add(e.target);}
  if(r.dynamicLines.length&&(from.startsWith('apps/sutra-v2/')||r.references.some(e=>candidates.has(e.target))))dynamic.push({path:from,lines:r.dynamicLines});
 }
 const retained=migrationClosure(candidates,edges,roots),retainedSet=new Set(retained),unreached=[...candidates].filter(p=>!retainedSet.has(p));
 const report={profile:'sutra-legacy-exact-references/v1',revision,qualification:'exact-literal-reference-closure-only',scanned,skipped,roots:[...roots].sort(),retained,unreached,dynamic,files:[...incoming].map(([path,references])=>({path,references})),limitations:['not a syntax parser','all tracked test roots retained regardless of historical workflow usage','computed paths, aliases, glob patterns and generated paths require manual review','unreached is not permission to delete']};
 const out=posix.join(root,'apps/sutra-v2/test-output');await mkdir(out,{recursive:true});await writeFile(posix.join(out,'legacy-exact-references.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({fixture:'legacy-exact-references',revision,scanned,skipped:skipped.length,candidates:candidates.size,roots:roots.size,retained:retained.length,unreached,dynamicFiles:dynamic.length,qualification:report.qualification}));
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])await main();
