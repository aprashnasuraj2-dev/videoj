import {defineConfig} from 'vite';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
export default defineConfig({
 root:here,base:'./',
 define:{__SUTRA_COMPILED_REVISION__:JSON.stringify(/^[a-f0-9]{40}$/.test(process.env.SUTRA_BUILD_SOURCE_COMMIT??'')?process.env.SUTRA_BUILD_SOURCE_COMMIT:null)},
 build:{rollupOptions:{preserveEntrySignatures:'strict',input:{app:resolve(here,'index.html'),runtime:resolve(here,'src/runtime-entry.js'),knowledgeRuntime:resolve(here,'src/knowledge-runtime-entry.js')},output:{
  entryFileNames:chunk=>chunk.name==='runtime'?'runtime.js':chunk.name==='knowledgeRuntime'?'knowledge-runtime.js':'assets/[name]-[hash].js',
  chunkFileNames:'assets/[name]-[hash].js',
  assetFileNames:'assets/[name]-[hash][extname]'
 }}}
});
