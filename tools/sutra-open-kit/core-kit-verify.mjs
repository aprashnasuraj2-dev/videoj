import {readFile,readdir,lstat} from 'node:fs/promises';
import {resolve,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
export const sha=b=>'sha256:'+createHash('sha256').update(b).digest('hex');
export async function inventory(root){
 const result=[];let total=0;root=resolve(root);
 async function walk(dir){for(const name of (await readdir(dir)).sort()){
  const p=resolve(dir,name),r=relative(root,p).split(sep).join('/'),st=await lstat(p);
  assert.ok(!st.isSymbolicLink(),'Symlink: '+r);
  assert.doesNotMatch(r,/(^|\/)(?:\.env(?:\.[^/]*)?|node_modules|\.git|\.npmrc)(?:\/|$)|\.(?:pem|key|p12)$/i);
  if(st.isDirectory())await walk(p);else if(st.isFile()){
   if(r==='MANIFEST.json')continue;
   total+=st.size;assert.ok(total<=16*1024*1024&&result.length<200,'Kit bounds');
   const bytes=await readFile(p);result.push({path:r,bytes:bytes.length,sha256:sha(bytes)});
  }else throw Error('Non-regular file: '+r);
 }}
 const st=await lstat(root);assert.ok(st.isDirectory()&&!st.isSymbolicLink());
 await walk(root);return result.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
}
export async function verify(root){
 const m=JSON.parse(await readFile(resolve(root,'MANIFEST.json'),'utf8'));
 assert.equal(m.schema,'sutra-core-sdk-kit/v1');assert.match(m.sourceRevision,/^[a-f0-9]{40}$/);assert.equal(m.publication,'development-candidate');assert.equal(m.authority,'NONE');
 assert.match(m.releaseInventoryPin,/^sha256:[a-f0-9]{64}$/);assert.deepEqual(await inventory(root),m.files);
 for(const p of ['knowledge-runtime.js','knowledge-runtime.d.ts','sutra-core-contract.json','LICENSE.txt','NOTICE.txt','nsdeploy-LICENSE.txt','nsdeploy-NOTICE.txt','third-party-notices/manifest.json','README.md','example.mjs','core-sdk-consumer.mts','package.json','verify.mjs'])assert.ok(m.files.some(f=>f.path===p),'Missing '+p);
 return m;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const m=await verify(process.argv[2]??fileURLToPath(new URL('.',import.meta.url)));console.log(JSON.stringify({revision:m.sourceRevision,files:m.files.length,verified:true,authority:'NONE',qualification:'Byte inventory match, not publisher authentication.'}));}
