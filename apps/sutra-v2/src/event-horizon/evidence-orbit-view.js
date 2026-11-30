import {evidenceOrbit} from './knowledge-model.js';
const E=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
const S=(tag,attrs={})=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e;};
const human=x=>String(x??'unknown').replaceAll('_',' ');
export function mountEvidenceOrbit(parent,{select}){
 const section=E('details');section.className='eh-timeline';section.id='eh-evidence-orbit';
 section.append(E('summary','Evidence orbit · recorded dependencies'));
 const center=E('select'),label=E('label','Claim nucleus or recorded entity');label.className='eh-field';label.append(center);
 const caption=E('p');caption.setAttribute('role','status');
 const visual=E('div');visual.className='eh-evidence-visual';
 const list=E('div');list.className='eh-evidence-list';
 const impact=E('p');
 let model=null;
 function render(){
  visual.replaceChildren();list.replaceChildren();impact.textContent='';
  if(!model||!center.value){caption.textContent='No evaluated dependency graph yet. Review an investigation to populate the orbit.';return;}
  const r=evidenceOrbit(model,center.value);
  caption.textContent=r.nodes.length+' displayed / '+r.connected+' connected recorded entities · '+r.edges.length+' recorded relationships. '+(r.overflow?'Visual bounded to 40; full entity list remains below. ':'')+'No simulated execution.';
  if(model.revisionImpact)impact.textContent='Exact parent comparison · '+model.revisionImpact.affected.length+' affected dependency nodes · '+model.revisionImpact.parentDigest+' → '+model.revisionImpact.childDigest;
  else impact.textContent='No replayed baseline-to-current revision comparison retained.';
  const svg=S('svg',{viewBox:'0 0 900 760','aria-hidden':'true',focusable:'false'}),pos=new Map(r.positions.map(p=>[p.key,p]));
  for(let i=1;i<=4;i++)svg.append(S('circle',{cx:450,cy:380,r:i*88,fill:'none',stroke:'currentColor','stroke-opacity':.12}));
  const highlighted=new Set(model.revisionImpact?.affected??[]);
  for(const e of r.edges){const a=pos.get(e.from),b=pos.get(e.to);svg.append(S('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke:'currentColor','stroke-opacity':e.executable?.65:.25,'stroke-dasharray':e.executable?'none':'4 5'}));}
  for(const n of r.nodes){const p=pos.get(n.key),g=S('g',{transform:'translate('+p.x+' '+p.y+')','data-orbit-node':n.key});
   const unresolved=/unresolved|blocked|missing|refused|unknown|unverified|review_required/i.test(n.status),color=n.key===center.value?'#67e8f9':n.kind==='contradiction'?'#fca5a5':unresolved?'#fcd34d':'#93c5fd';
   g.append(S('circle',{r:n.key===center.value?20:8,fill:color,stroke:highlighted.has(n.key)?'#fb923c':'currentColor','stroke-width':highlighted.has(n.key)?4:1}));const t=S('title');t.textContent=n.label+' · '+human(n.status);g.append(t);svg.append(g);
  }
  visual.append(svg);
  // Equivalent keyboard-operable list covers every visual entity; the full
  // workspace list also retains entities outside this selected component.
  for(const n of r.nodes){const b=E('button',n.label+' · '+human(n.kind)+' · '+human(n.status));b.type='button';b.dataset.orbitKey=n.key;if(highlighted.has(n.key)){b.dataset.affected='true';b.append(document.createTextNode(' · affected by revision'));}b.onclick=()=>select(n.key,true);list.append(b);}
 }
 center.onchange=render;section.append(label,caption,visual,list,impact);parent.append(section);
 return Object.freeze({update(next){model=next;const prior=center.value;center.replaceChildren();const nodes=next?.nodes??[];for(const n of nodes){const o=E('option',n.label+' · '+human(n.kind));o.value=n.key;center.append(o);}center.value=nodes.some(n=>n.key===prior)?prior:(nodes.find(n=>n.kind==='claim')??nodes.find(n=>n.kind==='question')??nodes[0])?.key??'';render();}});
}
