import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
// The source checkout and extracted kit use the same inventory implementation.
const {inventory}=await import(import.meta.url.endsWith('/verify.mjs')?'./inventory.mjs':'./core-kit-verify.mjs');
export async function verify(root){
 const m=JSON.parse(await readFile(resolve(root,'MANIFEST.json'),'utf8'));
 assert.equal(m.schema,'sutra-workspace-sdk-kit/v1');assert.match(m.sourceRevision,/^[a-f0-9]{40}$/);assert.equal(m.publication,'development-candidate');assert.equal(m.authority,'caller-controlled');
 assert.deepEqual(await inventory(root),m.files);
 for(const p of ['index.mjs','package.json','README.md','LICENSE','example.mjs','verify.mjs','inventory.mjs','examples/deadline-fixture-pack.json','examples/deadline-expected.json','packages/sutra-workspace/index.mjs','packages/sutra-workspace/read-receipt.mjs','packages/sutra-workspace/comparison-record.mjs','packages/sutra-workspace/comparison-evaluation.mjs','packages/sutra-workspace/offline-evaluation.mjs','packages/sutra-runtime/vendor/nsdeploy/LICENSE.txt','packages/sutra-runtime/vendor/nsdeploy/NOTICE.md','packages/sutra-runtime/vendor/nsdeploy/UPSTREAM.json'])assert.ok(m.files.some(f=>f.path===p),'Missing '+p);
 return m;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const m=await verify(process.argv[2]??fileURLToPath(new URL('.',import.meta.url)));console.log(JSON.stringify({revision:m.sourceRevision,files:m.files.length,verified:true,qualification:'Byte inventory match; not publisher authentication or inference evidence.'}));}
