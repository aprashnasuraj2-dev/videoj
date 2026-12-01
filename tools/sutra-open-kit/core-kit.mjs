// Detached development distribution of the existing built SDK, never a second solver.
import {mkdir,readFile,writeFile,copyFile,rm,realpath} from 'node:fs/promises';
import {resolve,dirname,relative,sep,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {inventory,verify,sha} from './core-kit-verify.mjs';
const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'../..'),app=resolve(root,'apps/sutra-v2'),dist=resolve(app,'dist');
export async function buildCoreKit(destination){
 const dest=resolve(destination),parent=await realpath(dirname(dest)),out=resolve(parent,relative(dirname(dest),dest));
 assert.ok(relative(root,out)!==''&&!out.startsWith(dist+sep)&&out!==dist,'Never write the kit into the release tree');
 const read=name=>readFile(resolve(dist,name)),wire=await read('release-inventory.json'),release=JSON.parse(wire),info=JSON.parse(await read('build-info.json'));
 const graph=JSON.parse(await readFile(resolve(app,'test-output/core-sdk-file-graph.json'),'utf8'));
 const revision=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
 assert.equal(info.sourceCommit,revision);assert.equal(graph.sourceRevision,revision);assert.equal(graph.schema,'sutra-core-sdk-graph/v1');assert.equal(graph.entry,'knowledge-runtime.js');
 assert.equal(release.schema,'sutra-release-inventory/v1');assert.ok(graph.files.includes(graph.entry));assert.equal(new Set(graph.files).size,graph.files.length);
 assert.ok(graph.files.every(name=>name===graph.entry||/^assets\/[A-Za-z0-9_-]+\.js$/.test(name)));
 const pins=new Map(release.files.map(x=>[x.path,x]));assert.equal(pins.size,release.files.length);
 // Conservative attribution set; no native OCR, model, WASM, workspace UI or runtime server.
 const names=[...graph.files,'knowledge-runtime.d.ts','sutra-core-contract.json','LICENSE.txt','NOTICE.txt','nsdeploy-LICENSE.txt','nsdeploy-NOTICE.txt',...release.files.filter(x=>x.path.startsWith('third-party-notices/')).map(x=>x.path)].sort();
 assert.equal(new Set(names).size,names.length);
 await mkdir(out);
 try{
  for(const name of names){
   assert.ok(!isAbsolute(name)&&!name.split('/').includes('..')&&!name.includes('\\'));
   const pin=pins.get(name),bytes=await read(name);assert.ok(pin);assert.equal(sha(bytes),pin.sha256);assert.equal(bytes.length,pin.bytes);
   const file=resolve(out,name);await mkdir(dirname(file),{recursive:true});await writeFile(file,bytes,{flag:'wx'});
  }
  for(const [source,name] of [[resolve(here,'core-kit-verify.mjs'),'verify.mjs'],[resolve(here,'CORE-KIT.md'),'README.md'],[resolve(root,'tools/sutra-neutral-consumer/core-sdk.mjs'),'example.mjs'],[resolve(root,'tools/sutra-neutral-consumer/core-sdk-consumer.mts'),'core-sdk-consumer.mts']])await copyFile(source,resolve(out,name));
  await writeFile(resolve(out,'package.json'),JSON.stringify({name:'sutra-core-release-candidate',version:'0.1.0',private:true,type:'module',license:'Apache-2.0',engines:{node:'>=22.12'},exports:{'.':{types:'./knowledge-runtime.d.ts',import:'./knowledge-runtime.js'}}},null,2)+'\n',{flag:'wx'});
  const m={schema:'sutra-core-sdk-kit/v1',sourceRevision:revision,releaseInventoryPin:sha(wire),publication:'development-candidate',authority:'NONE',files:await inventory(out)};
  await writeFile(resolve(out,'MANIFEST.json'),JSON.stringify(m,null,2)+'\n',{flag:'wx'});await verify(out);return m;
 }catch(error){await rm(out,{recursive:true,force:true});throw error;}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(!process.argv[2])throw Error('Usage: node core-kit.mjs NEW_DIRECTORY');
 const m=await buildCoreKit(process.argv[2]);console.log('CORE_SDK_KIT '+JSON.stringify({revision:m.sourceRevision,files:m.files.length,bytes:m.files.reduce((n,f)=>n+f.bytes,0),releaseInventoryPin:m.releaseInventoryPin,authority:m.authority}));
}
