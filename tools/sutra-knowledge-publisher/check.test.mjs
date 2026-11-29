import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {createHash} from 'node:crypto';
import {checkKnowledgePublication} from './check.mjs';
const pin=s=>'sha256:'+createHash('sha256').update(s).digest('hex');
async function fixture(t){
 const root=await mkdtemp(join(tmpdir(),'sutra-knowledge-publisher-'));t.after(()=>rm(root,{recursive:true,force:true}));await mkdir(join(root,'.well-known'),{recursive:true});await mkdir(join(root,'knowledge'),{recursive:true});
 const source=JSON.stringify({profile:'source/v1',value:42}),investigation=JSON.stringify({profile:'investigation/v1',claim:'conditional'});
 await writeFile(join(root,'knowledge/source.json'),source);await writeFile(join(root,'knowledge/investigation.json'),investigation);
 const link={profile:'sutra-knowledge-link/v1',id:'example_claim',title:'Example challengeable claim',investigation:{url:'./investigation.json',digest:pin(investigation)},claim:{id:'claim',label:'Example conditional claim',status:'conditional'},dependsOn:[{id:'source',url:'./source.json',digest:pin(source),scope:'synthetic',meaning:'example value',lineage:'fixture'}],unresolved:[{id:'truth',label:'Synthetic value has no empirical authority.',kind:'evidence'}],operations:['fork']};
 await writeFile(join(root,'knowledge/example.knowledge.json'),JSON.stringify(link));await writeFile(join(root,'.well-known/sutra-knowledge.json'),JSON.stringify({profile:'sutra-knowledge-index/v1',links:[{id:link.id,title:link.title,href:'/knowledge/example.knowledge.json',domain:'example'}]}));return root;
}
test('offline publisher checker verifies exact local graph',async t=>{const root=await fixture(t),r=await checkKnowledgePublication(root);assert.equal(r.counts.links,1);assert.equal(r.counts.pinnedLocalResources,2);assert.equal(r.counts.externalResources,0);});
test('publisher checker refuses changed evidence bytes',async t=>{const root=await fixture(t);await writeFile(join(root,'knowledge/source.json'),'{}');await assert.rejects(checkKnowledgePublication(root),/KNOWLEDGE_PUBLICATION_EVIDENCE_source_PIN/);});
test('publisher checker refuses traversal and mismatched index identity',async t=>{const root=await fixture(t),p=join(root,'.well-known/sutra-knowledge.json');const i=JSON.parse(await (await import('node:fs/promises')).readFile(p,'utf8'));i.links[0].href='/knowledge/../escape.knowledge.json';await writeFile(p,JSON.stringify(i));await assert.rejects(checkKnowledgePublication(root),/KNOWLEDGE_PUBLICATION_INDEX_HREF/);});
