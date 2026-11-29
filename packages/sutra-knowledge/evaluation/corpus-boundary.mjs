// Partition audit independent of labels. Exact and normalized text, declared
// lineage and scenario groups cannot span splits. Unknown ancestry is not clean.
import {createHash} from 'node:crypto';
const hash=s=>'sha256:'+createHash('sha256').update(s).digest('hex');
const pin=s=>typeof s==='string'&&/^sha256:[0-9a-f]{64}$/.test(s);
const bounded=s=>typeof s==='string'&&s.trim()&&s.length<=8192;
const kinds=new Set(['synthetic','public','expert']);
const splits=new Set(['development','validation','held_out']);
export function auditCorpusBoundary(rows){
 if(!Array.isArray(rows)||!rows.length||rows.length>20000)throw RangeError('CORPUS_BOUNDARY_INPUT');
 const ids=new Set(),maps={exact:new Map(),normalized:new Map(),source:new Map(),scenario:new Map()},unknown=[],bad=[],counts={};
 for(const r of rows){
  if(!bounded(r.id)||ids.has(r.id)||!kinds.has(r.kind)||!splits.has(r.split)||!bounded(r.question)||!pin(r.questionDigest)||hash(r.question)!==r.questionDigest||!Array.isArray(r.sourceDigests)||r.sourceDigests.length>32||r.sourceDigests.some(x=>!pin(x))||new Set(r.sourceDigests).size!==r.sourceDigests.length||!bounded(r.scenarioGroup)||!['independent_human','published_human','project_authored','unknown'].includes(r.annotation))throw TypeError('CORPUS_BOUNDARY_ROW');
  ids.add(r.id);const key=r.kind+':'+r.split;counts[key]=(counts[key]??0)+1;
  if(!r.sourceDigests.length)unknown.push(r.id);
  if(r.split==='held_out'&&(r.kind==='synthetic'||!['independent_human','published_human'].includes(r.annotation)||!pin(r.annotationDigest)))bad.push(r.id);
  const normalized=r.question.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  for(const [name,key] of [['exact',r.questionDigest],['normalized',hash(normalized)],['scenario',r.scenarioGroup],...r.sourceDigests.map(s=>['source',s])]){
   const m=maps[name],g=m.get(key)??new Map(),a=g.get(r.split)??[];a.push(r.id);g.set(r.split,a);m.set(key,g);
  }
 }
 const collisions=[];for(const [kind,m] of Object.entries(maps))for(const [key,g] of m)if(g.size>1)collisions.push({kind,key,splits:Object.fromEntries(g)});
 return {schema:'sutra-corpus-boundary/v1',cases:rows.length,counts,collisions,unknownAncestryIds:unknown,invalidHeldOutIds:bad,status:collisions.length||bad.length?'REFUSED':unknown.length?'UNKNOWN_ANCESTRY':'NO_DECLARED_COLLISION',decisionAuthority:'NONE',qualification:'Audit sees only supplied content, lineage and scenario identifiers; no proof of independent annotation, hidden paraphrases or pretraining absence.'};
}
export {hash as corpusTextDigest};
