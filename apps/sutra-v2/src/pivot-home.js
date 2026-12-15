// SUTRA pivot homepage. Navigation only: all computation, permission and
// inference remain in the existing Event Horizon/reviewed-workspace controllers.
import './pivot-home.css';
import {mountPivotJourney} from './pivot-journey.js';
import {mountCoreExplorer} from './pivot-core-explorer.js';
const items=[
 {id:'understand',name:'Understand',detail:'Turn an objective into explicit questions and assumptions.',view:'composition',target:'eh-compose',x:180,y:40,color:'#7dd3fc'},
 {id:'challenge',name:'Challenge',detail:'Test competing interpretations and alternative assumptions.',view:'scenarios',target:'eh-scenarios',x:300,y:105,color:'#fca5a5'},
 {id:'acquire',name:'Acquire',detail:'Find relevant published agents and plan approved observations.',view:'atlas',target:'eh-atlas',x:300,y:235,color:'#c4b5fd'},
 {id:'compute',name:'Compute',detail:'Evaluate supported quantities using the local engine.',view:'computation',target:'eh-compute',x:180,y:300,color:'#67e8f9'},
 {id:'revise',name:'Revise',detail:'Inspect evidence and the existing revision tools.',view:'knowledge',target:'eh-knowledge',x:60,y:235,color:'#86efac'},
 {id:'replay',name:'Replay',detail:'Inspect and reproduce supported proofs.',view:'proof',target:'eh-proof',x:60,y:105,color:'#fcd34d'}
];
const E=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const S=(tag,attrs)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
function text(svg,x,y,content,attrs={}){const n=S('text',{x,y,'text-anchor':'middle',...attrs});n.textContent=content;svg.append(n);}
function diagram(){
 const wrap=E('figure',undefined,'pivot-orbit-map'),svg=S('svg',{viewBox:'0 0 360 340','aria-hidden':'true',focusable:'false'});
 for(const r of [58,100,140])svg.append(S('circle',{cx:180,cy:170,r,fill:'none',stroke:'#35506c','stroke-width':1,'stroke-dasharray':'3 6'}));
 for(const i of items){
  svg.append(S('path',{d:'M180 170 L'+i.x+' '+i.y,stroke:i.color,'stroke-opacity':.55,'stroke-width':1.2}),S('circle',{cx:i.x,cy:i.y,r:17,fill:'#12263b',stroke:i.color,'stroke-width':1.2}),S('circle',{cx:i.x,cy:i.y,r:4,fill:i.color}));
  text(svg,i.x,i.y+29,i.name,{'font-size':11,fill:i.color,'font-weight':600});
 }
 svg.append(S('circle',{cx:180,cy:170,r:53,fill:'#132e49',stroke:'#93c5fd','stroke-width':1.5}),S('circle',{cx:180,cy:170,r:44,fill:'none',stroke:'#93c5fd','stroke-opacity':.3}));
 text(svg,180,166,'SUTRA',{'font-size':17,fill:'#f1f5f9','font-weight':700,'letter-spacing':2});
 text(svg,180,183,'ONE OPEN CORE',{'font-size':8.5,fill:'#b8cfe5','letter-spacing':1});
 wrap.append(svg,E('figcaption','Capability map · not a live execution trace'));
 return wrap;
}
function focusTarget(target){
 if(!target)return;
 for(let n=target;n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true;
 if(!target.matches('input,textarea,button,a,select,summary,[tabindex]'))target.tabIndex=-1;
 target.focus({preventScroll:true});target.scrollIntoView({block:'start'});
}
function openView(root,view,target){
 const mode=root.querySelector('[data-orb-mode="universe"]');
 if(!mode)return false;
 if(root.dataset.mode!=='universe')mode.click();
 const nav=root.querySelector('[data-view="'+view+'"]');
 if(!nav||nav.disabled)return false;
 // Opening a workspace view does not authorize a model or external action.
 nav.click();const panel=document.getElementById(target);
 if(panel&&!panel.hidden)focusTarget(panel);else focusTarget(nav);
 return true;
}
export function mountPivotHome(root){
 if(!root||root.hidden||root.querySelector('#pivot-capabilities'))return false;
 const mast=root.querySelector('.orb-mast'),copy=mast?.firstElementChild,title=root.querySelector('#orb-title'),lede=root.querySelector('.orb-lede'),kicker=mast?.querySelector('.orb-kicker');
 if(!mast||!copy||!title||!lede||!kicker)return false;
 mast.classList.add('pivot-mast');
 kicker.textContent='SUTRA / OPEN COMPUTATIONAL INFRASTRUCTURE';
 title.replaceChildren(document.createTextNode('Explore, challenge and solve what matters'),E('span','.'));
 lede.textContent='Bring an objective. Explore evidence, test assumptions and use supported computational capabilities from the open web. Your model, your choices, your investigation.';
 const identity=E('p','Intelligence belongs to everyone. Capabilities belong to the open web.','pivot-identity');
 lede.after(identity);
 // The real objective remains above the fold; the capability map belongs to the directory.
 const section=E('section',undefined,'pivot-capabilities');section.id='pivot-capabilities';section.setAttribute('aria-labelledby','pivot-capability-title');
 const heading=E('h2','One computational foundation. Six ways to explore.');heading.id='pivot-capability-title';
 section.append(E('p','SUTRA CORE / WORKSPACE PATHWAYS','pivot-kicker'),heading,E('p','Open a real workspace tool below. Specialized computations and live connections depend on the supported model, data and permissions.','pivot-lead'));
 const grid=E('div',undefined,'pivot-capability-grid');
 const status=E('p','','pivot-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 for(const i of items){
  const button=E('button',undefined,'pivot-capability');button.type='button';button.dataset.pivotCapability=i.id;
  button.append(E('strong',i.name),E('span',i.detail),E('small','Open workspace →'));
  button.addEventListener('click',()=>{if(!openView(root,i.view,i.target))status.textContent=i.name+' workspace is not available in this build.';else status.textContent=i.name+' workspace opened. No action authorized.';});
  grid.append(button);
 }
 const developer=E('aside',undefined,'pivot-developer');
 const devCopy=E('div');devCopy.append(E('p','FOR DEVELOPERS','pivot-kicker'),E('h3','Build on the open web'),E('p','Inspect the published agent network and existing runtime. The candidate local Core contract exposes bounded deterministic operations. Current release boundaries are documented in the engineering status.'));
 const links=E('div',undefined,'pivot-dev-links');
 for(const [label,href] of [['Agent manifest','./agents/agent-manifest.json'],['Browser runtime','./runtime.js'],['Core contract','./sutra-core-contract.json'],['TypeScript SDK declarations','./knowledge-runtime.d.ts'],['Engineering status','https://github.com/aprashnasuraj2-dev/videoj/blob/main/docs/engineering/ENGINEERING-STATUS.md']]){
  const a=E('a',label);a.href=href;links.append(a);
 }
 const atlas=E('button','Open Agent Atlas','pivot-dev-button');atlas.type='button';atlas.addEventListener('click',()=>{if(!openView(root,'atlas','eh-atlas'))status.textContent='Agent Atlas is not available in this build.';});
 links.append(atlas);developer.append(devCopy,links);
 // Keep the real objective and primary actions ahead of the capability directory.
 // The directory remains available in every workspace mode.
 section.append(diagram(),grid);const journey=mountPivotJourney(section);section.append(developer);const studio=mountCoreExplorer(section);section.append(status);root.append(section);
 // Existing workspace directory's seventh product area is this same console.
 const nav=root.querySelector('.eh-nav-directory');
 if(nav){
  const library=[...nav.querySelectorAll('.eh-nav-group')].find(g=>g.querySelector('.eh-nav-label')?.textContent==='Library');
  if(library){const b=E('button','Workspace checkpoints & local slots');b.type='button';b.id='pivot-library-route';b.addEventListener('click',()=>{const target=document.getElementById('review-library-panel');if(!target){status.textContent='Checkpoint library unavailable.';return;}const mode=root.querySelector('[data-orb-mode="investigation"]');if(mode&&root.dataset.mode!=='investigation')mode.click();focusTarget(target);});library.append(b);}
  const group=E('div',undefined,'eh-nav-group');group.append(E('span','Developer Studio','eh-nav-label'));
  const button=E('button','Open Core console');button.type='button';button.id='pivot-developer-route';button.addEventListener('click',()=>focusTarget(studio));
  group.append(button);nav.querySelector('.eh-nav-groups')?.append(group);
 }
 const shortcut=E('a','Capabilities & developers','pivot-directory-link');shortcut.href='#pivot-capabilities';
 shortcut.addEventListener('click',event=>{event.preventDefault();focusTarget(section);});
 root.querySelector('.orb-entry-actions')?.append(shortcut);
 const guided=E('a','Try the guided investigation','pivot-directory-link pivot-guided-link');guided.href='#pivot-journey';guided.addEventListener('click',event=>{event.preventDefault();focusTarget(journey);});root.querySelector('.orb-entry-actions')?.append(guided);
 return true;
}
