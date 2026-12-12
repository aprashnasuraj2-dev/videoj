// Model-independent portable publication starter. It creates public data
// only. It does not publish, execute, load modules, make contacts or read
// accounts, task history or credentials.
import {compileNetwork} from '../sutra-runtime/index.js';
import {parseUniqueJson} from '../sutra-runtime/strict-json.js';
const reject=()=>{throw Error('STUDIO_INPUT');};
const roles=Object.freeze({
 explanation:'Provide a clear explanation with a useful analogy and explicitly identify uncertain assumptions.',
 planning:'Propose a practical sequence of steps and compare alternatives, dependencies and constraints.',
 review:'Identify gaps, counterexamples and tradeoffs; distinguish supplied facts from assumptions.'
});
const parameters=()=>({type:'object',properties:{request:{type:'string',minLength:1,maxLength:2000}},required:['request'],additionalProperties:false});
const agent=(name,description,instructions,tools=[])=>({name,function:{description,parameters:parameters()},instructions,tools});
const text=v=>JSON.stringify(v,null,2)+'\n';
const summarizeRoles=graph=>Object.freeze(graph.tools.map(a=>Object.freeze({name:a.name,description:a.function.description,instructions:a.instructions,delegates:Object.freeze([...a.tools])})));
const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,'0')).join('');
export async function createPortableStarter({name,scope,focus='planning',includeCritic=true,specialistBrief='',criticBrief=''}={}){
 if(typeof name!=='string'||!/^[A-Za-z][A-Za-z0-9_]{0,59}$/.test(name)||['constructor','prototype','__proto__'].includes(name)||typeof scope!=='string'||!scope.trim()||scope.length>600||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(scope)||!Object.hasOwn(roles,focus)||typeof includeCritic!=='boolean')reject();
 const validBrief=v=>typeof v==='string'&&v.length<=800&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v);
 if(!validBrief(specialistBrief)||!validBrief(criticBrief)||!includeCritic&&criticBrief.trim())reject();
 const cleanScope=scope.trim(),delegates=includeCritic?['specialist','critic']:['specialist'];
 const boundary=' Public declarative agent only. No external tools, web retrieval or site actions are available. Do not claim external evidence, execute code, request credentials or reveal private reasoning. Caller controls inference.';
 const definition={metadata:{description:cleanScope},max_steps:4,tools:[
  agent('planner','Coordinate the public task and synthesize specialist review.','Public scope: '+cleanScope+'. Respond to the visitor within that scope. Delegate a concise task to the specialist when helpful.'+(includeCritic?' Ask critic to check important assumptions before synthesis.':'')+' Return a useful answer and explicit limitations.'+boundary,delegates),
  agent('specialist','Provide bounded task-specific specialist advice.','Public scope: '+cleanScope+'. '+roles[focus]+(specialistBrief.trim()?' Additional public brief: '+specialistBrief.trim()+'.':'')+boundary),
  ...(includeCritic?[agent('critic','Review limitations and counterexamples.','Public scope: '+cleanScope+'. Identify assumptions, significant uncertainty and a relevant counterexample.'+(criticBrief.trim()?' Additional public brief: '+criticBrief.trim()+'.':'')+boundary)]:[])
 ]};
 compileNetwork(definition,{name,frontMan:'planner',limits:{maxDepth:2,maxSteps:4,maxAgents:3,maxModelCalls:8}});
 const manifest={networks:[{name,front_man:'planner',hocon:'./'+name+'.network.json',description:cleanScope}],llm_router:{available:false,mock:false,reason:'Caller-owned inference only; no publisher default route is supplied.'},allowed_peers:[],peer_policy:{mode:'closed',deny_origins:[],note:'No external capabilities or automatic peer bindings in this starter.',verification:'unverified'}};
 const values=[['agent-manifest.json',manifest],[name+'.network.json',definition],['links.json',{version:1,networks:{}}]];
 const files=await Promise.all(values.map(async ([filename,value])=>{const content=text(value);return Object.freeze({filename,content,sha256:await digest(content)});}));
 return Object.freeze({name,front:'planner',agents:Object.freeze(['planner',...delegates]),roles:summarizeRoles(definition),files:Object.freeze(files),qualification:'locally-compiled-data-only-starter'});
}
// Inspect the exact closed portable-starter profile from local bytes.
// This is not a general publisher validator, inference, or a file upload.
export async function inspectPortableStarter(files){
 if(!Array.isArray(files)||files.length!==3||new Set(files.map(f=>f?.filename)).size!==3)reject();
 const map=new Map();
 for(const f of files){
  if(typeof f?.filename!=='string'||! /^(?:agent-manifest\.json|links\.json|[A-Za-z][A-Za-z0-9_]{0,59}\.network\.json)$/.test(f.filename)||typeof f.content!=='string'||new TextEncoder().encode(f.content).length>65536)reject();
  map.set(f.filename,f.content);
 }
 const parse=name=>{if(!map.has(name))reject();return parseUniqueJson(map.get(name),{maxChars:65536,maxDepth:24});};
 const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
 const m=parse('agent-manifest.json'),links=parse('links.json');
 if(!exact(m,['networks','llm_router','allowed_peers','peer_policy'])||!Array.isArray(m.networks)||m.networks.length!==1||!exact(m.llm_router,['available','mock','reason'])||m.llm_router.available!==false||m.llm_router.mock!==false||!Array.isArray(m.allowed_peers)||m.allowed_peers.length||!exact(m.peer_policy,['mode','deny_origins','note','verification'])||m.peer_policy.mode!=='closed'||!Array.isArray(m.peer_policy.deny_origins)||m.peer_policy.deny_origins.length||m.peer_policy.verification!=='unverified'||!exact(links,['version','networks'])||links.version!==1||!exact(links.networks,[]))reject();
 const n=m.networks[0];
 if(!exact(n,['name','front_man','hocon','description'])||typeof n.name!=='string'||!/^[A-Za-z][A-Za-z0-9_]{0,59}$/.test(n.name)||['constructor','prototype','__proto__'].includes(n.name)||n.front_man!=='planner'||n.hocon!=='./'+n.name+'.network.json'||typeof n.description!=='string'||!n.description.trim()||n.description.length>600)reject();
 const graph=parse(n.name+'.network.json');
 if(!exact(graph,['metadata','max_steps','tools'])||!exact(graph.metadata,['description'])||graph.metadata.description!==n.description||!Array.isArray(graph.tools)||graph.tools.length<2||graph.tools.length>3||graph.max_steps!==4)reject();
 const expected=graph.tools.length===3?['planner','specialist','critic']:['planner','specialist'];
 for(const [i,a] of graph.tools.entries()){
  if(!exact(a,['name','function','instructions','tools'])||a.name!==expected[i]||!Array.isArray(a.tools)||JSON.stringify(a.tools)!==JSON.stringify(i===0?expected.slice(1):[])||typeof a.instructions!=='string'||!a.instructions.trim()||a.instructions.length>4000||!exact(a.function,['description','parameters'])||typeof a.function.description!=='string'||!a.function.description.trim()||a.function.description.length>600)reject();
  const p=a.function.parameters;
  if(!exact(p,['type','properties','required','additionalProperties'])||p.type!=='object'||p.additionalProperties!==false||!Array.isArray(p.required)||p.required.length!==1||p.required[0]!=='request'||!exact(p.properties,['request'])||!exact(p.properties.request,['type','minLength','maxLength'])||p.properties.request.type!=='string'||p.properties.request.minLength!==1||p.properties.request.maxLength!==2000)reject();
 }
 compileNetwork(graph,{name:n.name,frontMan:n.front_man,limits:{maxDepth:2,maxSteps:4,maxAgents:3,maxModelCalls:8}});
 return Object.freeze({name:n.name,front:n.front_man,agents:Object.freeze(expected),description:n.description,roles:summarizeRoles(graph),files:Object.freeze(await Promise.all(files.map(async f=>Object.freeze({filename:f.filename,sha256:await digest(f.content)})))),qualification:'local-closed-starter-inspection-only'});
}
// Re-admit reviewed bytes at the execution boundary. No network load.
export async function loadComposedStarter(selection){
 if(!selection||!['generated','imported'].includes(selection.source)||!Array.isArray(selection.files))reject();
 const files=selection.files.map(f=>({filename:f.filename,content:f.content}));
 const inspected=await inspectPortableStarter(files);
 const pins=Object.fromEntries(inspected.files.map(f=>[f.filename,f.sha256]));
 if(!selection.digests||selection.digests.manifest!==pins['agent-manifest.json']||selection.digests.definition!==pins[inspected.name+'.network.json']||selection.digests.links!==pins['links.json'])throw Error('STUDIO_SELECTION_STALE');
 const definition=parseUniqueJson(files.find(f=>f.filename===inspected.name+'.network.json').content,{maxChars:65536,maxDepth:24});
 return {name:inspected.name,frontMan:inspected.front,definition,identity:Object.freeze({name:inspected.name,front:inspected.front,source:selection.source,digests:Object.freeze({manifest:selection.digests.manifest,definition:selection.digests.definition,links:selection.digests.links}),roles:inspected.agents})};
}
