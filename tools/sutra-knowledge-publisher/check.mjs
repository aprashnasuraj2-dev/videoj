import {readFile,stat} from 'node:fs/promises';
import {resolve,dirname,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {admitKnowledgeLinkText} from '../../packages/sutra-knowledge/knowledge-link.js';

const HASH=/^sha256:[a-f0-9]{64}$/;
const digest=b=>'sha256:'+createHash('sha256').update(b).digest('hex');
const fail=c=>{throw new Error('KNOWLEDGE_PUBLICATION_'+c);};
const inside=(root,path)=>{
 const rel=relative(root,path);
 if(rel===''||rel==='..'||rel.startsWith('..'+sep)||resolve(root,rel)!==path)fail('PATH');
 return path;
};
async function bytes(path,max=262144){const s=await stat(path);if(!s.isFile()||s.size<1||s.size>max)fail('RESOURCE_SIZE');return readFile(path);}
function localPath(root,linkPath,url){
 if(url.startsWith('./'))return inside(root,resolve(dirname(linkPath),url.slice(2)));
 if(url.startsWith('/'))return inside(root,resolve(root,'.'+url));
 return null;
}
async function verifyResource(root,linkPath,spec,label){
 if(!spec||typeof spec.url!=='string'||typeof spec.digest!=='string'||!HASH.test(spec.digest))fail(label+'_SPEC');
 const path=localPath(root,linkPath,spec.url);
 if(!path)return {label,url:spec.url,state:'EXTERNAL_NOT_FETCHED'};
 const data=await bytes(path);
 if(digest(data)!==spec.digest)fail(label+'_PIN');
 return {label,url:spec.url,state:'PIN_MATCH',bytes:data.byteLength,path:relative(root,path).split(sep).join('/')};
}
export async function checkKnowledgePublication(directory){
 const root=resolve(directory),indexPath=inside(root,resolve(root,'.well-known/sutra-knowledge.json'));
 const raw=JSON.parse((await bytes(indexPath,32768)).toString('utf8'));
 if(raw?.profile!=='sutra-knowledge-index/v1'||!Array.isArray(raw.links)||raw.links.length<1||raw.links.length>32||Object.keys(raw).some(k=>!['profile','links'].includes(k)))fail('INDEX');
 const seen=new Set(),results=[];
 for(const entry of raw.links){
  if(!entry||Object.keys(entry).length!==4||!['id','title','href','domain'].every(k=>typeof entry[k]==='string'&&entry[k])||seen.has(entry.id))fail('INDEX_ENTRY');
  seen.add(entry.id);
  if(!/^\/knowledge\/[A-Za-z0-9._-]+\.knowledge\.json$/.test(entry.href))fail('INDEX_HREF');
  const linkPath=inside(root,resolve(root,'.'+entry.href)),linkText=(await bytes(linkPath,32768)).toString('utf8'),link=admitKnowledgeLinkText(linkText);
  if(link.id!==entry.id||link.title!==entry.title)fail('INDEX_LINK_MISMATCH');
  const resources=[await verifyResource(root,linkPath,link.investigation,'INVESTIGATION')];
  if(link.revision)resources.push(await verifyResource(root,linkPath,link.revision,'REVISION'));
  for(const dep of link.dependsOn)resources.push(await verifyResource(root,linkPath,dep,'EVIDENCE_'+dep.id));
  results.push({id:link.id,domain:entry.domain,descriptor:relative(root,linkPath).split(sep).join('/'),descriptorDigest:digest(Buffer.from(linkText)),operations:link.operations,resources});
 }
 return {profile:'sutra-knowledge-publication-check/v1',root,links:results,counts:{links:results.length,pinnedLocalResources:results.flatMap(x=>x.resources).filter(x=>x.state==='PIN_MATCH').length,externalResources:results.flatMap(x=>x.resources).filter(x=>x.state==='EXTERNAL_NOT_FETCHED').length},qualification:'Local publication pins are recomputed from exact bytes. External URLs are validated by the descriptor parser but are not fetched by this offline checker.'};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const dir=process.argv[2];if(!dir){console.error('Usage: node tools/sutra-knowledge-publisher/check.mjs STATIC_SITE_DIRECTORY');process.exitCode=2;}
 else try{console.log(JSON.stringify(await checkKnowledgePublication(dir),null,2));}catch(e){console.error(e.message);process.exitCode=1;}
}
