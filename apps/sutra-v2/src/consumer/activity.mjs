// Projection of observed runtime events; no model text, prompts, keys or private thoughts.
export const roles=Object.freeze({planner:'✳',analyst:'◇',critic:'◎',local:'⊞'});
const kinds=new Set(['agent','model_call','tool']);
export function createActivity(){const spans=new Map(),nodes=new Map();let agents=0,models=0,tools=0;
 return {accept(e){if(!e||!kinds.has(e.kind)||!['start','end'].includes(e.phase)||typeof e.id!=='string')return null;
 if(e.phase==='start'){if(spans.has(e.id))return null;spans.set(e.id,{kind:e.kind,agent:e.agent,parent:e.parent,state:'running'});if(e.kind==='agent'){agents++;if(typeof e.agent==='string')nodes.set(e.agent,'running');}else if(e.kind==='model_call')models++;else tools++;}
 else{const s=spans.get(e.id);if(!s||s.kind!==e.kind||s.state!=='running')return null;s.state=e.status==='ok'?'ok':e.status==='cancelled'?'cancelled':'error';if(s.kind==='agent'&&typeof s.agent==='string')nodes.set(s.agent,s.state);}
 const s=spans.get(e.id),parent=spans.get(s.parent);let who=s.agent??parent?.agent??(e.kind==='model_call'?'Model':'Runtime');const subject=e.kind==='agent'?'Agent':e.kind==='model_call'?'Model call':'Tool';return {who,kind:e.kind,phase:e.phase,state:s.state,label:subject+(e.phase==='start'?' started':' '+(s.state==='ok'?'completed':s.state)),parent:parent?.agent??null};},
 snapshot(){return {agents,models,tools,nodes:[...nodes.entries()]}},
 finish(state){for(const [id,s] of spans){if(s.state==='running'){s.state=state;if(s.kind==='agent'&&s.agent)nodes.set(s.agent,state);}}}
 };}
