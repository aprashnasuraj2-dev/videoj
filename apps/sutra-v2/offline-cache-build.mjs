import {createHash} from 'node:crypto';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {resolve,relative,sep} from 'node:path';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const allowed=path=>path==='offline.html'||/^assets\/[A-Za-z0-9_.-]+-[A-Za-z0-9_-]{8,}\.(?:js|css|woff2|svg|png)$/.test(path)||/^ocr-assets\/v1\/(?:worker\.min\.js|lang\/eng\.traineddata\.gz|core\/tesseract-core(?:-simd)?(?:-lstm)?\.wasm(?:\.js)?)$/.test(path);
export async function pinOfflineCache(dist,sourceCommit){
 if(!/^[a-f0-9]{40}$/.test(sourceCommit))throw Error('OFFLINE_SOURCE_PIN');
 const paths=[];
 async function walk(dir){for(const entry of await readdir(dir,{withFileTypes:true})){const file=resolve(dir,entry.name);if(entry.isDirectory())await walk(file);else if(entry.isFile()){const rel=relative(dist,file).split(sep).join('/');if(allowed(rel))paths.push(rel);}else throw Error('OFFLINE_NONREGULAR');}}
 await walk(dist);paths.sort();const files={};
 for(const path of paths){const bytes=await readFile(resolve(dist,path));if(!bytes.length||bytes.length>25*1024*1024)throw Error('OFFLINE_FILE_LIMIT '+path);files[path]={bytes:bytes.length,sha256:sha(bytes)};}
 if(!files['offline.html']||!files['ocr-assets/v1/worker.min.js']||!files['ocr-assets/v1/lang/eng.traineddata.gz'])throw Error('OFFLINE_REQUIRED_ASSET');
 const pin=sha(JSON.stringify({sourceCommit,files}));const profile={sourceCommit,pin,files};
 const path=resolve(dist,'orbit-sw.js'),source=await readFile(path,'utf8'),marker='const RELEASE=null; // BUILD_OFFLINE_PIN';
 if(source.split(marker).length!==2)throw Error('OFFLINE_TEMPLATE');
 await writeFile(path,source.replace(marker,'const RELEASE='+JSON.stringify(profile)+'; // BUILD_OFFLINE_PIN'));
 return {profile:'sutra-offline-cache/v3',pin:'sha256:'+pin,files:paths.length,authority:'NONE'};
}
