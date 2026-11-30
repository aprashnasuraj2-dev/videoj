// Canonical graph projection, not a new truth or invalidation authority.
import {investigationGraph,traceDependencies} from '../investigation-graph.js';
import {projectInvestigationObjectGraph,compareInvestigationVersions} from '../../../../packages/sutra-knowledge/investigation-revision.js';
import {incrementalKnowledgeInvalidation} from '../../../../packages/sutra-knowledge/knowledge-object-graph.js';
const names=Object.freeze({question:'Question',declared_lineage:'Declared lineage',source:'Source',evidence:'Evidence',observation:'Reviewed observation',reviewed_quantity:'Reviewed quantity',quantity:'Reviewed quantity',derived_value:'Conditional derived value',contradiction:'Conditional contradiction',definition:'Definition',candidate_interpretation:'Interpretation',assumption:'Assumption',hypothesis:'Hypothesis',plan:'Plan',computation:'Computation',receipt:'Replay receipt',proof:'Conditional proof',claim:'Conditional claim',decision:'Non-authoritative decision',revision:'Revision'});
export function knowledgeProjection(workspace){
 if(!workspace)return null;
 const graph=investigationGraph(workspace);
 const sources=new Map(workspace.sources.map(s=>['source:'+s.id,s]));
 const bindings=new Map(workspace.bindings.map(b=>['binding:'+b.id,b]));
 const candidates=new Map((workspace.current?.report.investigation.candidates??[]).map(c=>['candidate:'+c.id,c]));
 const nodes=graph.nodes.map(n=>{
  const source=sources.get(n.id),binding=bindings.get(n.id),candidate=candidates.get(n.id);
  const text=binding?(sources.get('source:'+binding.sourceId)?.text??(binding.sourceId==='question'?workspace.question:undefined)):undefined;
  return {key:n.id,kind:n.kind,label:n.kind==='question'?'Original question':n.id.slice(n.id.indexOf(':')+1),description:names[n.kind]??n.kind,
   status:candidate?.computation?.status??(candidate?'REFUSED':workspace.current?'recorded':'draft'),identity:n.identity,
   ...(source?{source:{id:source.id,lineage:source.lineage,text:source.text}}:{}),
   ...(binding?{binding:{id:binding.id,sourceId:binding.sourceId,start:binding.start,end:binding.end,quote:typeof text==='string'?text.slice(binding.start,binding.end):null,type:binding.type}}:{}),
   ...(candidate?{candidate:{meaning:candidate.meaning,admission:candidate.admission,status:candidate.computation?.status??candidate.reason??'REFUSED',coverage:candidate.questionCoverage,meaningStatus:candidate.meaningStatus}}:{})};
 });
 return {nodes,edges:graph.edges.map(e=>({from:e.dependency,to:e.dependent,kind:e.relation,authority:e.authority})),graph,question:workspace.question??'',version:workspace.current?.digest??null,baseline:workspace.baseline?.digest??null,triage:workspace.current?.report.investigation.triage.state??null,qualification:graph.qualification??'Recorded dependency graph; not empirical proof.'};
}

function typedProjection(workspace,graph,qualification){
 const sources=new Map(workspace.sources.map(s=>[s.id,s])),bindings=new Map(workspace.bindings.map(b=>[b.id,b]));
 const candidates=new Map((workspace.current?.report.investigation.candidates??[]).map(c=>[c.id,c]));
 const suffix=id=>id.slice(id.indexOf(':')+1);
 const nodes=graph.nodes.map(n=>{
  const id=suffix(n.id),source=['source','evidence'].includes(n.kind)?sources.get(id):null,binding=['observation','quantity'].includes(n.kind)?bindings.get(id):null,candidate=n.kind==='candidate_interpretation'?candidates.get(id):null;
  const text=binding?(sources.get(binding.sourceId)?.text??(binding.sourceId==='question'?workspace.question:undefined)):undefined;
  return {key:n.id,kind:n.kind,label:n.kind==='question'?'Original question':id,description:names[n.kind]??n.kind,status:n.state,identity:n.contentDigest,provenance:n.provenance,
   ...(source?{source:{id:source.id,lineage:source.lineage,text:source.text}}:{}),
   ...(binding?{binding:{id:binding.id,sourceId:binding.sourceId,start:binding.start,end:binding.end,quote:typeof text==='string'?text.slice(binding.start,binding.end):null,type:binding.type}}:{}),
   ...(candidate?{candidate:{meaning:candidate.meaning,admission:candidate.admission,status:candidate.computation?.status??candidate.reason??'REFUSED',coverage:candidate.questionCoverage,meaningStatus:candidate.meaningStatus}}:{})};
 });
 return {nodes,edges:graph.edges.map(e=>({from:e.dependency,to:e.dependent,kind:e.relation,authority:e.authority,executable:e.executable})),graph,question:workspace.question??'',version:graph.versionDigest,baseline:workspace.baseline?.digest??null,triage:workspace.current?.report.investigation.triage.state??null,qualification};
}
export async function replayedKnowledgeProjection(workspace){
 if(!workspace?.current?.versionText||!workspace.current.digest)return knowledgeProjection(workspace);
 const replay=await projectInvestigationObjectGraph(workspace.current.versionText,workspace.current.digest);
 const model=typedProjection(workspace,replay.graph,replay.qualification);
 // A parent reference alone is not a replayed revision comparison.
 if(workspace.baseline?.versionText&&workspace.baseline.digest&&workspace.baseline.digest!==workspace.current.digest&&replay.report.previousDigest===workspace.baseline.digest){
  const impact=await compareInvestigationVersions(workspace.baseline.versionText,workspace.baseline.digest,workspace.current.versionText,workspace.current.digest);
  const parent=await projectInvestigationObjectGraph(workspace.baseline.versionText,workspace.baseline.digest);
  const before=new Map(parent.graph.nodes.map(n=>[n.id,n])),after=new Map(replay.graph.nodes.map(n=>[n.id,n]));
  // Every canonical node carries its enclosing versionDigest. That context
  // changes on every revision but does not change the node's content identity.
  const intrinsic=n=>{if(!n)return null;const {versionDigest,...object}=n;return object;};
  const roots=new Set([...new Set([...before.keys(),...after.keys()])].filter(id=>JSON.stringify(intrinsic(before.get(id)))!==JSON.stringify(intrinsic(after.get(id)))));
  const edgeKey=e=>JSON.stringify([e.dependency,e.dependent,e.relation,e.executable,e.authority]);
  const oldEdges=new Set(parent.graph.edges.map(edgeKey)),newEdges=new Set(replay.graph.edges.map(edgeKey));
  for(const e of parent.graph.edges)if(e.executable&&!newEdges.has(edgeKey(e)))roots.add(e.dependent);
  for(const e of replay.graph.edges)if(e.executable&&!oldEdges.has(edgeKey(e)))roots.add(e.dependent);
  const invalidation=(graph,ids)=>ids.length?incrementalKnowledgeInvalidation(graph,ids):{affected:[]};
  const left=invalidation(parent.graph,[...roots].filter(id=>before.has(id))),right=invalidation(replay.graph,[...roots].filter(id=>after.has(id)));
  model.revisionImpact={parentDigest:workspace.baseline.digest,childDigest:workspace.current.digest,affected:[...new Set([...left.affected,...right.affected])].sort(),semanticAffected:impact.affectedDependencyNodes,qualification:'Typed graph structural invalidation from exact parent and child; '+impact.qualification};
 }
 return model;
}
export function knowledgeRelations(model,id){
 if(!model?.nodes.some(n=>n.key===id))return {upstream:new Set(),downstream:new Set(),direct:[]};
 return {upstream:traceDependencies(model.graph,id,false),downstream:traceDependencies(model.graph,id,true),direct:model.edges.filter(e=>e.from===id||e.to===id)};
}
export function declaredLineageGroups(model){
 const map=new Map(),seen=new Set();for(const n of model?.nodes??[]){if(!n.source||seen.has(n.source.id))continue;seen.add(n.source.id);const name=n.source.lineage;if(!map.has(name))map.set(name,[]);map.get(name).push(n.source.id);}
 return [...map].map(([lineage,sources])=>({lineage,sources}));
}

// Compare retained candidates using only recorded dependency links. A missing
// source link is unknown, not negative evidence. No vote or consensus score.
export function competingCandidates(model){
 return (model?.nodes??[]).filter(n=>n.candidate).map(n=>{
  const r=knowledgeRelations(model,n.key);
  const dependencies=model.nodes.filter(x=>r.upstream.has(x.key)&&['source','evidence','observation','quantity','definition','reviewed_quantity','declared_lineage'].includes(x.kind));
  return {key:n.key,label:n.label,...n.candidate,dependencies:dependencies.map(x=>({key:x.key,label:x.label,kind:x.kind})),qualification:'Recorded dependencies only; supporting or contradicting direction is unavailable unless separately reviewed.'};
 });
}

// Presentation-only orbit. Every displayed node and edge is from the replayed
// canonical graph. Trace outward from an actual claim, never an invented hub.
export function evidenceOrbit(model,nucleus){
 const nodes=model?.nodes??[],edges=model?.edges??[],byId=new Map(nodes.map(n=>[n.key,n]));
 if(!byId.has(nucleus))return {nodes:[],edges:[],positions:[],overflow:false};
 const adjacency=new Map(nodes.map(n=>[n.key,new Set()]));
 for(const e of edges)if(byId.has(e.from)&&byId.has(e.to)){adjacency.get(e.from).add(e.to);adjacency.get(e.to).add(e.from);}
 const distance=new Map([[nucleus,0]]),queue=[nucleus];
 for(let i=0;i<queue.length;i++)for(const next of adjacency.get(queue[i]))if(!distance.has(next)){distance.set(next,distance.get(queue[i])+1);queue.push(next);}
 const included=queue.slice(0,40),ids=new Set(included),rings=new Map();
 for(const id of included){const d=Math.min(distance.get(id),4);if(!rings.has(d))rings.set(d,[]);rings.get(d).push(id);}
 const positions=[];
 for(const [d,ring] of rings){ring.forEach((key,i)=>{const a=-Math.PI/2+i*2*Math.PI/ring.length,r=d*88;positions.push({key,x:450+r*Math.cos(a),y:380+r*Math.sin(a),ring:d});});}
 return {nodes:included.map(id=>byId.get(id)),edges:edges.filter(e=>ids.has(e.from)&&ids.has(e.to)),positions,overflow:queue.length>included.length,connected:queue.length,total:nodes.length};
}
