// Exact shared V3 SDK distribution; use existing audited starter copy path.
import {mkdir,cp,copyFile,readFile,writeFile,rm,realpath,mkdtemp} from 'node:fs/promises';
import {resolve,dirname,relative,sep,isAbsolute} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createStarter} from '../sutra-starter/create.mjs';
import {inventory as scanInventory} from './build.mjs';
import {inventory} from './core-kit-verify.mjs';
import {verify} from './workspace-kit-verify.mjs';
const here=dirname(fileURLToPath(import.meta.url)),repo=resolve(here,'../..');
const sourceNames=['index.mjs','studio.mjs','task-brief.mjs','living-outcome.mjs','execution-record.mjs','read-receipt.mjs','comparison-record.mjs','comparison-evaluation.mjs','offline-evaluation.mjs','package.json','README.md'];
const git=(...args)=>execFileSync('git',args,{cwd:repo,encoding:'utf8'});
export async function buildWorkspaceKit(destination){
 const out=resolve(await realpath(dirname(resolve(destination))),relative(dirname(resolve(destination)),resolve(destination)));
 const rel=relative(repo,out);if(!rel||(!rel.startsWith('..'+sep)&&rel!=='..'&&!isAbsolute(rel)))throw Error('Output must be outside source repository');
 const revision=git('rev-parse','HEAD').trim();if(!/^[a-f0-9]{40}$/.test(revision))throw Error('Invalid revision');
 if(git('status','--porcelain','--untracked-files=no','--','packages/sutra-workspace','packages/sutra-runtime','packages/sutra-consent','packages/sutra-actions','packages/sutra-source-tools','packages/sutra-evidence','tools/sutra-starter','tools/sutra-open-kit','LICENSE').trim())throw Error('Tracked kit inputs differ from source revision');
 const scratch=await mkdtemp(resolve(tmpdir(),'sutra-workspace-copy-'));let created=false;
 try{
  await mkdir(out);created=true;
  const starter=await createStarter(resolve(scratch,'starter'));
  await cp(resolve(starter,'packages'),resolve(out,'packages'),{recursive:true,errorOnExist:true,force:false});
  const target=resolve(out,'packages/sutra-workspace');await mkdir(target);
  for(const name of sourceNames){const path='packages/sutra-workspace/'+name;await writeFile(resolve(target,name),git('show',revision+':'+path),{flag:'wx'});}
  await copyFile(resolve(repo,'LICENSE'),resolve(out,'LICENSE'));
  for(const [source,dest] of [['WORKSPACE-KIT.md','README.md'],['workspace-kit-example.mjs','example.mjs'],['workspace-kit-verify.mjs','verify.mjs'],['core-kit-verify.mjs','inventory.mjs']])await copyFile(resolve(here,source),resolve(out,dest));
  await mkdir(resolve(out,'examples'));for(const name of ['deadline-fixture-pack.json','deadline-expected.json'])await copyFile(resolve(here,'examples',name),resolve(out,'examples',name));
  await writeFile(resolve(out,'index.mjs'),"export * from './packages/sutra-workspace/index.mjs';\nexport {compileNetwork,runNetwork} from './packages/sutra-runtime/index.js';\nexport {createConsentInspector} from './packages/sutra-consent/index.js';\n");
  await writeFile(resolve(out,'package.json'),JSON.stringify({name:'sutra-workspace-v3-candidate',version:'0.1.0',private:true,type:'module',license:'Apache-2.0',engines:{node:'>=22'},exports:{'.':'./index.mjs'}},null,2)+'\n');
  await scanInventory(out); // existing bounded credential canaries; not universal secret detection
  const manifest={schema:'sutra-workspace-sdk-kit/v1',sourceRevision:revision,publication:'development-candidate',authority:'caller-controlled',files:await inventory(out)};
  await writeFile(resolve(out,'MANIFEST.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
  await verify(out);return manifest;
 }catch(e){if(created)await rm(out,{recursive:true,force:true});throw e;}finally{await rm(scratch,{recursive:true,force:true});}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==3)throw Error('Usage: node workspace-kit.mjs NEW_DIRECTORY');
 const m=await buildWorkspaceKit(process.argv[2]);console.log(JSON.stringify({profile:m.schema,revision:m.sourceRevision,files:m.files.length,bytes:m.files.reduce((n,x)=>n+x.bytes,0),publication:m.publication}));
}
