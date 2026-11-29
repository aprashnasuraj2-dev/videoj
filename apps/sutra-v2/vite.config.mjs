import {defineConfig} from 'vite';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
export default defineConfig({
 root:here,base:'./',
 build:{rollupOptions:{input:{app:resolve(here,'index.html'),runtime:resolve(here,'src/runtime-entry.js')},output:{
  entryFileNames:chunk=>chunk.name==='runtime'?'runtime.js':'assets/[name]-[hash].js',
  chunkFileNames:'assets/[name]-[hash].js',
  assetFileNames:'assets/[name]-[hash][extname]'
 }}}
});
