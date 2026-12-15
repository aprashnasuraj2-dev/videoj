import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {readFile,copyFile,mkdir,readdir,stat,writeFile,rm} from 'node:fs/promises';
import {dirname,resolve,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const here=dirname(fileURLToPath(import.meta.url));
const root=resolve(here,'../..');
const node=process.execPath;
const vite=resolve(root,'apps/sutra-v2/node_modules/vite/bin/vite.js');
const run=(cmd,args)=>{const r=spawnSync(cmd,args,{cwd:root,stdio:'inherit',env:process.env});if(r.error)throw r.error;if(r.status!==0)throw Error('Command failed: '+cmd+' '+args.join(' '));};
if(!existsSync(vite))throw Error('Missing pinned SUTRA toolchain. Run npm ci --prefix apps/sutra-v2 first.');
const gitValue=args=>{const r=spawnSync('git',args,{cwd:root,encoding:'utf8'});return r.status===0?String(r.stdout||'').trim():'';};
const checkedOutCommit=gitValue(['rev-parse','HEAD']).trim();
const sourceCommit=(process.env.CF_PAGES_COMMIT_SHA||checkedOutCommit||process.env.GITHUB_SHA||'').trim();
if(!/^[a-f0-9]{40}$/.test(sourceCommit))throw Error('Unable to determine exact SUTRA source commit.');
if(checkedOutCommit&&checkedOutCommit!==sourceCommit)throw Error('SUTRA source commit disagrees with checkout.');
const buildEpoch=String(process.env.SOURCE_DATE_EPOCH||gitValue(['show','-s','--format=%ct',checkedOutCommit||'HEAD'])).trim();
if(!/^\d+$/.test(buildEpoch))throw Error('Unable to determine deterministic SUTRA build timestamp.');
process.env.SUTRA_BUILD_SOURCE_COMMIT=sourceCommit;
run('sh',['packages/sutra-knowledge/support-lattice/build-wasm.sh']);
run(node,[vite,'build','apps/sutra-v2','--config','apps/sutra-v2/vite.config.mjs']);
run(node,['packages/sutra-knowledge/examples/export-knowledge-links.mjs','apps/sutra-v2/dist']);
// OCR assets are copied from exact npm-ci dependencies, not fetched at runtime.
// Prefix is versioned so the opt-in PWA cannot reuse stale workers/core/models.
const ocr=resolve(here,'dist/ocr-assets/v1');
const installed=resolve(here,'node_modules');
const dist=resolve(here,'dist');
const sha256=bytes=>'sha256:'+createHash('sha256').update(bytes).digest('hex');
await mkdir(resolve(ocr,'core'),{recursive:true});
await mkdir(resolve(ocr,'lang'),{recursive:true});
await copyFile(resolve(installed,'tesseract.js/dist/worker.min.js'),resolve(ocr,'worker.min.js'));
for(const name of [
 'tesseract-core-lstm.wasm','tesseract-core-lstm.wasm.js',
 'tesseract-core-simd-lstm.wasm','tesseract-core-simd-lstm.wasm.js'
])await copyFile(resolve(installed,'tesseract.js-core',name),resolve(ocr,'core',name));
await copyFile(resolve(installed,'@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'),resolve(ocr,'lang/eng.traineddata.gz'));
await copyFile(resolve(here,'_headers'),resolve(here,'dist/_headers'));
await mkdir(resolve(here,'dist/conformance'),{recursive:true});
await copyFile(resolve(root,'docs/engineering/open-agentic-web-upstream.json'),resolve(here,'dist/conformance/open-agentic-web-upstream.json'));
await copyFile(resolve(root,'docs/engineering/release-baseline.json'),resolve(here,'dist/conformance/release-baseline.json'));
const runtimeMeta=JSON.parse(await readFile(resolve(root,'packages/sutra-runtime/package.json'),'utf8'));
const publicManifest=JSON.parse(await readFile(resolve(here,'public/agents/agent-manifest.json'),'utf8'));
// Exclude retired shell and unadvertised legacy networks from V3 distribution.
// Historical source remains available for preserved regression fixtures.
const retiredShell=["offline.html","orbit-sw.js","orbit.webmanifest","sutra-orbit.svg","agents/sutra.network.json","agents/investigation.network.json","agents/reviewed-investigation.network.json","agents/peer-investigation.network.json"];
for(const name of retiredShell)await rm(resolve(dist,name),{force:true});
const offlineCache={profile:'disabled-consumer-clean-origin',authority:'NONE'};
const buildInfo={
 schema:'sutra-build-info/v1',
 product:'SUTRA',
 releaseTrack:'v3-consumer',
 releaseId:process.env.SUTRA_RELEASE_ID||('v3-'+sourceCommit.slice(0,12)),
 sourceCommit,
 offlineCache,
 buildTimestamp:new Date(Number(buildEpoch)*1000).toISOString(),
 timestampSource:process.env.SOURCE_DATE_EPOCH?'SOURCE_DATE_EPOCH':'source-commit-time-fallback',
 runtime:{package:runtimeMeta.name,version:runtimeMeta.version,selfContainedBrowser:publicManifest.deployment?.self_contained_runtime===true},
 capabilities:{
  portableAgentNetwork:'compiled',
  directByok:publicManifest.deployment?.direct_byok===true?'compiled':'unavailable',
  websiteActions:Array.isArray(publicManifest.actions?.agentTools)?publicManifest.actions.agentTools:'unavailable',
  portableKnowledge:publicManifest.knowledge?.profile||'unavailable',
  externalComposition:publicManifest.peer_policy?.mode==='closed'?'compiled-closed-policy':'compiled',
  liveInference:'requires-admitted-route',
  generalWebResearch:'not-publicly-verified',
  recall:'not-enabled'
 },
 authority:'NONE',
 qualification:'Build identity and compiled capability declaration only. This does not prove provider availability, public deployment health, research success or end-to-end functionality.'
};
await writeFile(resolve(dist,'build-info.json'),JSON.stringify(buildInfo,null,2)+'\n');
const {coreContract}=await import('../../packages/sutra-knowledge/public-core.js');
await writeFile(resolve(dist,'sutra-core-contract.json'),JSON.stringify(coreContract,null,2)+'\n');
// The generated browser entry also exports the separately consented provider adapter.
await writeFile(resolve(dist,'knowledge-runtime.d.ts'),(await readFile(resolve(root,'packages/sutra-knowledge/public-core.d.ts'),'utf8'))+'\n'+(await readFile(resolve(root,'packages/sutra-knowledge/core-provider.d.ts'),'utf8')));
for(const [name,source] of [["LICENSE.txt","LICENSE"],["NOTICE.txt","NOTICE"],["nsdeploy-LICENSE.txt","packages/sutra-runtime/vendor/nsdeploy/LICENSE.txt"],["nsdeploy-NOTICE.txt","packages/sutra-runtime/vendor/nsdeploy/NOTICE.md"]])await copyFile(resolve(root,source),resolve(here,'dist',name));
run('python3',['-B','packages/sutra-knowledge/reference/build_offline_verifier.py','apps/sutra-v2/dist']);
const {collectRuntimeNotices}=await import('./runtime-notices.mjs');
await collectRuntimeNotices(here,dist);

// Deterministic release inventory: every distributable byte except the inventory
// itself is pinned, and relevant bundled/upstream license metadata is explicit.
async function packageLicense(name){
 const meta=JSON.parse(await readFile(resolve(installed,name,'package.json'),'utf8'));
 if(typeof meta.version!=='string'||typeof meta.license!=='string')throw Error('Missing package license metadata: '+name);
 return {package:name,version:meta.version,license:meta.license};
}
async function makeReleaseInventory(){
 const files=[];
 async function walk(dir){
  for(const entry of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
   const file=resolve(dir,entry.name);
   if(entry.isDirectory())await walk(file);
   else if(entry.isFile()){
    const path=relative(dist,file).split(sep).join('/');
    if(path==='release-inventory.json')continue;
    const bytes=await readFile(file),meta=await stat(file);
    if(bytes.length!==meta.size)throw Error('Artifact size changed during inventory: '+path);
    files.push({path,bytes:bytes.length,sha256:sha256(bytes)});
   }else throw Error('Unexpected non-regular release artifact: '+file);
  }
 }
 await walk(dist);files.sort((a,b)=>a.path.localeCompare(b.path));
 const ocrPackages=await Promise.all(['tesseract.js','tesseract.js-core','@tesseract.js-data/eng'].map(packageLicense));
 const packageLock=await readFile(resolve(here,'package-lock.json'));
 return {schema:'sutra-release-inventory/v1',product:'sutra-v3-consumer',packageLockSha256:sha256(packageLock),files,
  licenses:[
   {scope:'SUTRA repository code and generated artifacts',licenseFile:'LICENSE.txt',noticeFile:'NOTICE.txt'},
   {scope:'Bundled nsDeploy runtime',licenseFile:'nsdeploy-LICENSE.txt',noticeFile:'nsdeploy-NOTICE.txt'},
   {scope:'Local OCR runtime/assets',packages:ocrPackages},
   {scope:'Conservative runtime and OCR-native notices; review required',manifestFile:'third-party-notices/manifest.json'}
  ],authority:'NONE',qualification:'Byte inventory and declared license metadata only; not a factual, security or provenance attestation.'};
}
await writeFile(resolve(dist,'release-inventory.json'),JSON.stringify(await makeReleaseInventory(),null,2)+'\n');
for(const name of retiredShell)if(existsSync(resolve(dist,name)))throw Error('Retired frontend shell in distribution: '+name);
const html=await readFile(resolve(here,'dist/index.html'),'utf8');
if(!html.includes('SUTRA')||!html.includes('The Open Intelligence Web')||!html.includes('consumer-workspace'))throw Error('Built artifact is not the canonical SUTRA consumer workspace entry.');
for(const file of ['dist/_headers','dist/runtime.js','dist/build-info.json','dist/support-lattice.wasm','dist/sutra-proof-verifier.pyz','dist/sutra-proof-verifier.pyz.sha256','dist/release-inventory.json'])if(!existsSync(resolve(here,file)))throw Error('Missing staged consumer artifact: '+file);
console.log(JSON.stringify({product:'sutra-consumer',entry:'apps/sutra-v2/dist/index.html',ocrAssets:'ocr-assets/v1/',ocrLanguage:'eng',deployment:false}));
