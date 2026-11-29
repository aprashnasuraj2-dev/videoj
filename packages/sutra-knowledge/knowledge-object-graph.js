// Typed extension contract for the existing investigation node/edge graph.
// It is data-only: no inference, execution, evidence truth or permission authority.
export const KNOWLEDGE_OBJECT_KINDS=Object.freeze([
 'claim','evidence','source','assumption','hypothesis','definition','observation',
 'quantity','derived_value','computation','candidate_interpretation','contradiction',
 'question','decision','plan','proof','receipt','revision'
]);
export const KNOWLEDGE_RELATIONS=Object.freeze([
 'supports','contradicts','defines','observes','derives_from','assumes',
 'answers','decides','plans_for','proves','computes','interprets','records','revises','refines','provenance'
]);
const kinds=new Set(KNOWLEDGE_OBJECT_KINDS),relations=new Set(KNOWLEDGE_RELATIONS);
const PIN=/^sha256:[a-f0-9]{64}$/,ID=/^[A-Za-z][A-Za-z0-9_.:-]{0,159}$/;
const fail=x=>{throw TypeError('KNOWLEDGE_GRAPH_'+x);};
const exact=(x,ks)=>x!==null&&typeof x==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(x))&&Reflect.ownKeys(x).length===ks.length&&ks.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value');});
const dense=(a,max)=>Array.isArray(a)&&Object.getPrototypeOf(a)===Array.prototype&&a.length<=max&&Reflect.ownKeys(a).length===a.length+1&&Array.from({length:a.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(a,String(i));return d?.enumerable&&Object.hasOwn(d,'value');}).every(Boolean);
const admitted=new WeakSet();
const pin=x=>typeof x==='string'&&PIN.test(x);
const text=(x,n)=>typeof x==='string'&&x.length>0&&x.length<=n&&!/[\u0000-\u001f\u007f]/.test(x)&&!/[\ud800-\udfff]/u.test(x);
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const pairRules=Object.freeze({
 supports:[new Set(['claim','hypothesis','candidate_interpretation','decision','proof','revision']),new Set(['source','evidence','observation','quantity','derived_value','computation','claim','proof','receipt'])],
 contradicts:[new Set(['claim','hypothesis','candidate_interpretation','observation','quantity','derived_value']),new Set(['claim','hypothesis','candidate_interpretation','observation','quantity','derived_value'])],
 defines:[new Set(['claim','hypothesis','question','candidate_interpretation','decision','plan','quantity','derived_value','computation']),new Set(['definition'])],
 observes:[new Set(['claim','hypothesis','quantity','derived_value','candidate_interpretation']),new Set(['observation'])],
 derives_from:[new Set(['evidence','observation','question','candidate_interpretation','hypothesis','quantity','derived_value','computation','receipt','proof','claim','contradiction','decision','plan','revision']),new Set(['source','evidence','observation','question','candidate_interpretation','hypothesis','quantity','derived_value','computation','assumption','definition','claim','contradiction','decision','plan','proof','receipt','revision'])],
 assumes:[new Set(['claim','hypothesis','candidate_interpretation','decision','plan','proof','quantity','derived_value','computation','revision']),new Set(['assumption'])],
 answers:[new Set(['claim','candidate_interpretation','decision']),new Set(['question'])],
 decides:[new Set(['decision']),new Set(['claim','hypothesis','candidate_interpretation','contradiction','question','quantity','derived_value','computation'])],
 plans_for:[new Set(['plan']),new Set(['decision','question','claim','hypothesis'])],
 proves:[new Set(['proof']),new Set(['claim','quantity','derived_value','computation'])],
 computes:[new Set(['computation','quantity','derived_value']),new Set(['quantity','observation','evidence','assumption','definition','computation'])],
 interprets:[new Set(['candidate_interpretation']),new Set(['question','source','evidence','observation','definition'])],
 records:[new Set(['receipt']),new Set(['proof','computation','decision','plan','revision'])],
 revises:[new Set(['revision']),new Set(['claim','hypothesis','candidate_interpretation','decision','plan','computation','proof','revision'])],
 refines:[new Set(KNOWLEDGE_OBJECT_KINDS),new Set(KNOWLEDGE_OBJECT_KINDS)],
 provenance:[new Set(KNOWLEDGE_OBJECT_KINDS),new Set(['source','evidence','observation','proof','receipt','revision'])]
});
function validPair(edge,nodeIndex){
 const [dependentKinds,dependencyKinds]=pairRules[edge.relation];
 return dependentKinds.has(nodeIndex.get(edge.dependent).kind)&&dependencyKinds.has(nodeIndex.get(edge.dependency).kind);
}
function executableCycle(nodes,edges){
 const degree=new Map([...nodes].map(([id])=>[id,0])),children=new Map([...nodes].map(([id])=>[id,[]]));
 for(const e of edges)if(e.executable){degree.set(e.dependent,degree.get(e.dependent)+1);children.get(e.dependency).push(e.dependent);}
 const ready=[...degree].filter(([,d])=>d===0).map(([id])=>id),seen=[];
 for(let i=0;i<ready.length;i++){const id=ready[i];seen.push(id);for(const child of children.get(id)){const n=degree.get(child)-1;degree.set(child,n);if(n===0)ready.push(child);}}
 return seen.length!==nodes.size;
}
export function createKnowledgeObjectGraph(input={}){
 if(!exact(input,['versionDigest','objects','edges']))fail('SHAPE');
 const {versionDigest,objects,edges}=input;
 if(!pin(versionDigest)||!dense(objects,4096)||!dense(edges,16384))fail('SHAPE');
 const nodeIndex=new Map(),outNodes=[];
 for(const o of objects){
  if(!exact(o,['id','kind','contentDigest','provenance','state'])||typeof o.id!=='string'||!ID.test(o.id)||nodeIndex.has(o.id)||!kinds.has(o.kind)||!pin(o.contentDigest)||!text(o.state,64))fail('OBJECT');
  if(!exact(o.provenance,['authority','sourceIds'])||!text(o.provenance.authority,96)||!dense(o.provenance.sourceIds,32)||!o.provenance.sourceIds.every(x=>typeof x==='string'&&ID.test(x))||new Set(o.provenance.sourceIds).size!==o.provenance.sourceIds.length)fail('PROVENANCE');
  const n=freeze({...o,provenance:{authority:o.provenance.authority,sourceIds:[...o.provenance.sourceIds]},versionDigest});nodeIndex.set(n.id,n);outNodes.push(n);
 }
 const seen=new Set(),outEdges=[];
 for(const e of edges){
  if(!exact(e,['dependent','dependency','relation','executable','authority'])||typeof e.dependent!=='string'||typeof e.dependency!=='string'||!nodeIndex.has(e.dependent)||!nodeIndex.has(e.dependency)||e.dependent===e.dependency||!relations.has(e.relation)||typeof e.executable!=='boolean'||!text(e.authority,96)||!validPair(e,nodeIndex))fail('EDGE');
  // Only relations with deterministic dependency semantics can execute;
  // review/support/provenance relationships remain informational only.
  if(e.executable&&!['derives_from','assumes','proves','computes','revises'].includes(e.relation))fail('EXECUTABLE_RELATION');
  const key=[e.dependent,e.dependency,e.relation,e.executable,e.authority].join('\0');if(seen.has(key))fail('DUPLICATE_EDGE');seen.add(key);outEdges.push(freeze({...e}));
 }
 if(executableCycle(nodeIndex,outEdges))fail('EXECUTABLE_CYCLE');
 const graph=freeze({schema:'sutra-investigation-graph-extension/v1',versionDigest,nodes:outNodes,edges:outEdges,
  qualification:'Typed, version-bound provenance graph over caller/admitted records. Source/evidence, interpretation, computation, receipt and revision nodes remain data objects; graph structure does not establish truth, independence or permission. Informational cycles may represent mutual support or contradiction; executable dependency cycles are refused.'});
 admitted.add(graph);return graph;
}
// Portable graphs require the same structural admission as newly constructed graphs.
// This is not authentication; retain the graph/version pin independently.
export function openKnowledgeObjectGraph(graph){
 if(admitted.has(graph))return graph;
 if(!exact(graph,['schema','versionDigest','nodes','edges','qualification'])||graph.schema!=='sutra-investigation-graph-extension/v1'||!pin(graph.versionDigest)||!dense(graph.nodes,4096)||!dense(graph.edges,16384))fail('SHAPE');
 const objects=graph.nodes.map(n=>{if(!exact(n,['id','kind','contentDigest','provenance','state','versionDigest'])||n.versionDigest!==graph.versionDigest)fail('OBJECT');const {versionDigest,...object}=n;return object;});
 const rebuilt=createKnowledgeObjectGraph({versionDigest:graph.versionDigest,objects,edges:graph.edges});if(graph.qualification!==rebuilt.qualification)fail('SHAPE');return rebuilt;
}
function rootSet(graph,changedIds){
 if(!dense(changedIds,4096)||!changedIds.length)fail('INVALIDATION_INPUT');
 const ids=new Set(graph.nodes.map(n=>n.id)),roots=new Set(changedIds);if(roots.size!==changedIds.length||changedIds.some(id=>typeof id!=='string'||!ids.has(id)))fail('INVALIDATION_INPUT');return roots;
}
export function incrementalKnowledgeInvalidation(graph,changedIds){
 graph=openKnowledgeObjectGraph(graph);const affected=rootSet(graph,changedIds),children=new Map();
 for(const e of graph.edges)if(e.executable){if(!children.has(e.dependency))children.set(e.dependency,[]);children.get(e.dependency).push(e.dependent);}
 const queue=[...affected];let traversedEdges=0;
 for(let i=0;i<queue.length;i++)for(const child of children.get(queue[i])??[]){traversedEdges++;if(!affected.has(child)){affected.add(child);queue.push(child);}}
 return freeze({affected:[...affected].sort(),traversedEdges});
}
// Independent deliberately-simple fixed-point oracle for tests/diagnostics.
export function fullKnowledgeInvalidation(graph,changedIds){
 graph=openKnowledgeObjectGraph(graph);const affected=rootSet(graph,changedIds);let changed=true,passes=0;
 while(changed){changed=false;passes++;for(const e of graph.edges)if(e.executable&&affected.has(e.dependency)&&!affected.has(e.dependent)){affected.add(e.dependent);changed=true;}}
 return freeze({affected:[...affected].sort(),passes});
}
