import {defineConfig} from 'vite';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
export default defineConfig({
 root:here,base:'./',
 build:{rollupOptions:{preserveEntrySignatures:'strict',input:{app:resolve(here,'index.html'),runtime:resolve(here,'src/runtime-entry.js'),knowledgeRuntime:resolve(here,'src/knowledge-runtime-entry.js')},output:{
  entryFileNames:chunk=>chunk.name==='runtime'?'runtime.js':chunk.name==='knowledgeRuntime'?'knowledge-runtime.js':'assets/[name]-[hash].js',
  chunkFileNames:'assets/[name]-[hash].js',
  assetFileNames:'assets/[name]-[hash][extname]'
 }}}
});
