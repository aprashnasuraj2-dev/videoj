import {cp,mkdir,rm,copyFile,readFile,writeFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';import path from 'node:path';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),dist=path.join(root,'dist');
await rm(dist,{recursive:true,force:true});await mkdir(dist,{recursive:true});
await copyFile(path.join(root,'index.html'),path.join(dist,'index.html'));
await copyFile(path.join(root,'peer.config.json'),path.join(dist,'peer.config.json'));
await cp(path.join(root,'src'),path.join(dist,'src'),{recursive:true});
await cp(path.join(root,'public'),dist,{recursive:true});
for(const [name,source] of [["LICENSE.txt","LICENSE"],["NOTICE.txt","NOTICE"]])await copyFile(path.resolve(root,'../..',source),path.join(dist,name));
// Reuse the canonical data-only publisher. Preserve the normative network and knowledge link.
const {coreObservationFiles}=await import('../../../tools/sutra-knowledge-publisher/core-observation.mjs');
const observation=await coreObservationFiles();
const manifestPath=path.join(dist,'agents/agent-manifest.json');
const manifest=JSON.parse(await readFile(manifestPath,'utf8'));
manifest.core=JSON.parse(observation['/agents/agent-manifest.json']).core;
await writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n');
for(const name of ['/sutra-core-contract.json','/knowledge/grouped-breakdown.capsule.json'])
 await writeFile(path.join(dist,name.slice(1)),observation[name],{flag:'wx'});
console.log('Built independent static SUTRA peer at apps/sutra-peer/dist');
