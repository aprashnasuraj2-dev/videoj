import {readFileSync} from 'node:fs';
import {defineConfig} from 'vite';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {mkdir,writeFile} from 'node:fs/promises';
const here=dirname(fileURLToPath(import.meta.url));
// Record the final bundler dependency graph outside dist. This does not modify
// the deployed assets or create another build of the computational engine.
function coreSdkGraph(){return {name:'sutra-core-sdk-graph',apply:'build',async writeBundle(_options,bundle){
 const entry='knowledge-runtime.js',seen=new Set();
 function visit(name){
  if(seen.has(name))return;
  const chunk=bundle[name];
  if(!chunk||chunk.type!=='chunk'||!(name===entry||/^assets\/[A-Za-z0-9_-]+\.js$/.test(name)))throw Error('SDK dependency outside reviewed JS closure: '+name);
  seen.add(name);
  for(const next of [...chunk.imports,...chunk.dynamicImports,...(chunk.implicitlyLoadedBefore??[]),...(chunk.referencedFiles??[]),...(chunk.viteMetadata?.importedCss??[]),...(chunk.viteMetadata?.importedAssets??[])])visit(next);
 }
 visit(entry);
 const dir=resolve(here,'test-output');await mkdir(dir,{recursive:true});
 await writeFile(resolve(dir,'core-sdk-file-graph.json'),JSON.stringify({schema:'sutra-core-sdk-graph/v1',sourceRevision:process.env.SUTRA_BUILD_SOURCE_COMMIT??null,entry,files:[...seen].sort()},null,2)+'\n');
}}}
// Reject any legacy frontend source in emitted JS chunks. Public SDK entry shims are not UI.
function consumerIsolation(){return {name:'sutra-consumer-isolation',apply:'build',generateBundle(_options,bundle){
 const legacy=[];for(const chunk of Object.values(bundle)){if(chunk.type!=='chunk')continue;for(const id of Object.keys(chunk.modules)){const normalized=id.replace(/\\/g,'/');const marker='/apps/sutra-v2/src/';const pos=normalized.indexOf(marker);if(pos<0)continue;const rel=normalized.slice(pos+marker.length);if(!rel.startsWith('consumer/')&&!['runtime-entry.js','knowledge-runtime-entry.js'].includes(rel))legacy.push(rel);}}
 if(legacy.length)throw Error('Legacy frontend dependency: '+[...new Set(legacy)].join(', '));
}}}
export default defineConfig({
 root:here,base:'./',plugins:[coreSdkGraph(),consumerIsolation()],
 define:{
  // The no-key demos use the same declarative files we publish under /agents/.
  __SUTRA_DEMO_FILES__:JSON.stringify(Object.fromEntries(
   ['agent-manifest.json','consumer-decision.network.json','consumer.network.json'].map(name=>
    [name,readFileSync(resolve(here,'public/agents',name),'utf8')]))),
  __SUTRA_COMPILED_REVISION__:JSON.stringify(/^[a-f0-9]{40}$/.test(process.env.SUTRA_BUILD_SOURCE_COMMIT??'')?process.env.SUTRA_BUILD_SOURCE_COMMIT:null)},
 build:{rollupOptions:{preserveEntrySignatures:'strict',input:{app:resolve(here,'index.html'),runtime:resolve(here,'src/runtime-entry.js'),knowledgeRuntime:resolve(here,'src/knowledge-runtime-entry.js')},output:{
  entryFileNames:chunk=>chunk.name==='runtime'?'runtime.js':chunk.name==='knowledgeRuntime'?'knowledge-runtime.js':'assets/[name]-[hash].js',
  chunkFileNames:'assets/[name]-[hash].js',
  assetFileNames:'assets/[name]-[hash][extname]'
 }}}
});
