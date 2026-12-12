// Projection of observed runtime events; no model text, prompts, keys or private thoughts.
export const roles=Object.freeze({planner:'✳',analyst:'◇',specialist:'◇',critic:'◎',local:'⊞'});
const kinds=new Set(['agent','model_call','tool']);
const agentIdentity=e=>typeof e.agent!=='string'?null:typeof e.origin==='string'&&e.origin!=='sutra-local'?e.agent+' @ '+e.origin+(e.network?' / '+e.network:''):e.agent;
export function createActivity(){
 const spans=new Map(),nodes=new Map(),edges=new Map();let agents=0,models=0,tools=0;
 const ancestor=parent=>{const seen=new Set();while(parent&&!seen.has(parent)){seen.add(parent);const s=spans.get(parent);if(!s)return null;if(s.kind==='agent'&&s.identity)return s;parent=s.parent;}return null;};
 const refresh=identity=>{
  if(!identity)return;
  const matching=[...spans.values()].filter(s=>s.kind==='agent'&&s.identity===identity);
  const state=['running','error','cancelled','ok'].find(k=>matching.some(s=>s.state===k))??'idle';nodes.set(identity,state);
 };
 return {
  accept(e){
   if(!e||!kinds.has(e.kind)||!['start','end','update'].includes(e.phase)||typeof e.id!=='string')return null;
   if(e.phase==='update'){
    const s=spans.get(e.id);
    if(!s||s.kind!=='model_call'||s.state!=='running'||!Number.isSafeInteger(e.streamEvents)||e.streamEvents<1||e.streamEvents>131072||!Number.isSafeInteger(e.contentChars)||e.contentChars<0||e.contentChars>16000||!Number.isSafeInteger(e.toolFragments)||e.toolFragments<0||e.toolFragments>262144||s.progress&&(e.streamEvents<s.progress.events||e.contentChars<s.progress.contentChars||e.toolFragments<s.progress.toolFragments))return null;
    s.progress={events:e.streamEvents,contentChars:e.contentChars,toolFragments:e.toolFragments};return {kind:'model_call',phase:'update',state:'running'};
   }
   if(e.phase==='start'){
    if(spans.has(e.id))return null;
    const identity=e.kind==='agent'?agentIdentity(e):null,s={kind:e.kind,identity,parent:e.parent,state:'running'};
    spans.set(e.id,s);
    if(e.kind==='agent'){
     agents++;refresh(identity);
     const from=ancestor(s.parent)?.identity;
     if(from&&identity){const key=JSON.stringify([from,identity]),edge=edges.get(key)??{from,to:identity,invocations:0};edge.invocations++;edges.set(key,edge);}
    }else if(e.kind==='model_call')models++;else tools++;
   }else{
    const s=spans.get(e.id);if(!s||s.kind!==e.kind||s.state!=='running')return null;
    s.state=e.status==='ok'?'ok':e.status==='cancelled'?'cancelled':'error';refresh(s.identity);
   }
   const s=spans.get(e.id),parent=ancestor(s.parent),who=s.identity??parent?.identity??(e.kind==='model_call'?'Model':'Runtime'),subject=e.kind==='agent'?'Agent':e.kind==='model_call'?'Model call':'Tool';
   return {who,kind:e.kind,phase:e.phase,state:s.state,label:subject+(e.phase==='start'?' started':' '+(s.state==='ok'?'completed':s.state)),parent:parent?.identity??null};
  },
  snapshot(){
   const stream=[...spans.values()].reduce((total,s)=>{if(s.progress){total.events+=s.progress.events;total.contentChars+=s.progress.contentChars;total.toolFragments+=s.progress.toolFragments;}return total;},{events:0,contentChars:0,toolFragments:0});
   return {agents,models,tools,nodes:[...nodes.entries()],edges:[...edges.values()].map(e=>({...e})),stream};
  },
  finish(state){for(const s of spans.values())if(s.state==='running')s.state=state;for(const identity of nodes.keys())refresh(identity);}
 };
}
