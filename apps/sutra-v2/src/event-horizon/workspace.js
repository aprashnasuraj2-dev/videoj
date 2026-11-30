import {emptyGraph,projectTaskRun,createResearchProjection,localToolGraph,observedOperations,relatedEvent} from './projection.js';
import {identityStyle,incrementalLayout,layouts} from './layout.js';
import './workspace.css';
import {mountKnowledgeView,mountComputationView} from './explorers.js';
import {mountCompositionView} from './composition-view.js';
import {mountAtlasView} from './atlas-view.js';
import {fitViewport,zoomViewport,panViewport,centerViewport,viewBox,entityPage,projectGraphFilter} from './navigation.js';
import {replayJournalPrefix} from './replay.js';
import {mountBatchWorkshop} from './batch-workshop.js';
import {mountProofView} from './proof-view.js';
import {mountNetworkDesigner} from './network-designer-view.js';
import {mountNotebook} from './notebook-view.js';
import {createLazyViews,createCoalescedRefresh} from './view-lifecycle.js';
import {mountScenarioView} from './scenario-view.js';
import {mountRunArchive} from './run-archive-view.js';
import {mountWorkspaceNavigation} from './workspace-navigation.js';
import {mountMissionDock} from './mission-dock.js';
import {publishTaskExecution} from '../execution-channel.js';
const E=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const S=(tag,attrs={})=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e;};
const label=s=>String(s??'Unknown').replaceAll('_',' ');
function button(text,fn){const b=E('button',text);b.type='button';b.addEventListener('click',fn);return b;}
function field(name,control){const l=E('label',name,'eh-field');l.append(control);return l;}
function metric(name){const wrap=E('div',undefined,'eh-metric'),value=E('strong','—');wrap.append(E('small',name),value);return {wrap,value};}
function glyph(n,p){
 const {color,shape}=identityStyle(n),g=S('g',{transform:'translate('+p.x+' '+p.y+')'});
 const border=S('circle',{r:29,fill:'none',stroke:color,'stroke-opacity':'.25','stroke-dasharray':'2 5'});
 g.append(border);
 const attrs={fill:'#13252D',stroke:color,'stroke-width':2};
 if(shape==='circle')g.append(S('circle',{r:20,...attrs}));
 else if(shape==='square')g.append(S('rect',{x:-19,y:-19,width:38,height:38,rx:5,...attrs}));
 else if(shape==='diamond')g.append(S('path',{d:'M0 -23 L23 0 L0 23 L-23 0 Z',...attrs}));
 else if(shape==='document')g.append(S('path',{d:'M-16 -21 H8 L17 -12 V21 H-16 Z M8 -21 V-12 H17',...attrs}));
 else g.append(S('path',{d:'M-20 0 L-10 -18 H10 L20 0 L10 18 H-10 Z',...attrs}));
 if(n.status==='executing'||n.status==='validating')g.append(S('circle',{r:34,fill:'none',stroke:color,'stroke-width':2,'stroke-dasharray':'5 4'}));
 g.append(S('circle',{r:4,fill:color}));
 const name=S('text',{y:43,'text-anchor':'middle',fill:'#E6EFEF','font-size':12});
 const displayName=n.recordedPeer?'Peer · '+n.label:n.label;
 name.textContent=displayName.length>22?displayName.slice(0,20)+'…':displayName;
 const status=S('text',{y:58,'text-anchor':'middle',fill:'#B2C7CC','font-size':10});status.textContent=label(n.status);
 g.append(name,status);return g;
}
export function mountAdaptiveWorkspace(root,{feed,openTool,openWorkflow}){
 const section=E('section',undefined,'eh-shell');section.id='eh-workspace';section.dataset.palette='observatory';section.setAttribute('aria-labelledby','eh-title');
 const head=E('div',undefined,'eh-head'),heading=E('h2','Intelligence takes the shape of the problem.');heading.id='eh-title';
 const lead=E('div');lead.append(E('p','EVENT HORIZON / ADAPTIVE WORKSPACE','eh-kicker'),heading,E('p','Start with a question, inspect the actual execution, and revise what the evidence supports.','eh-copy'));
 const mark=E('span','No activity is simulated','eh-mark');head.append(lead,mark);
 const controls=E('div',undefined,'eh-controls'),runSelect=E('select'),layoutSelect=E('select'),filter=E('input'),kindFilter=E('select'),relationFilter=E('select');
 filter.type='search';filter.placeholder='Filter names and types';filter.maxLength=100;
 for(const mode of layouts){const o=E('option',mode==='auto'?'Adaptive layout':label(mode));o.value=mode;layoutSelect.append(o);}
 for(const [id,name] of [['all','All entities'],['participants','Agents and invocations'],['operations','Tasks and tools'],['evidence','Evidence']]){const o=E('option',name);o.value=id;kindFilter.append(o);}
 for(const [id,name] of [['all','All relationships'],['assignment','Assignments'],['dependency','Dependencies'],['invocation ancestry','Observed ancestry']]){const o=E('option',name);o.value=id;relationFilter.append(o);}
 controls.append(field('Run',runSelect),field('Layout',layoutSelect),field('Filter entities',filter),field('Entity type',kindFilter),field('Relationship type',relationFilter));
 const counters=E('div',undefined,'eh-metrics'),agents=metric('Agent / task-owner instances'),invocations=metric('Retained invocations'),entities=metric('Entities'),links=metric('Recorded relations');
 counters.append(agents.wrap,invocations.wrap,entities.wrap,links.wrap);
 const status=E('p','No recorded execution.','eh-status');status.id='eh-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.setAttribute('aria-atomic','true');
 const qualification=E('p',undefined,'eh-copy');
 const observation=E('p','','eh-observation');observation.id='eh-observation-summary';
 const trail=E('nav',undefined,'eh-trail');trail.setAttribute('aria-label','Runtime inspection path');
 const eventInspector=E('div',undefined,'eh-event-inspector');eventInspector.hidden=true;
 const split=E('div',undefined,'eh-split'),left=E('div',undefined,'eh-left'),right=E('aside',undefined,'eh-right');right.setAttribute('aria-label','Selected entity details');
 const canvas=E('div',undefined,'eh-canvas');canvas.setAttribute('role','region');canvas.setAttribute('aria-label','Visual topology; equivalent interactive list below');
 const roster=E('div',undefined,'eh-roster');roster.setAttribute('role','group');roster.setAttribute('aria-label','Runtime entities');
 const rosterTitle=E('h3','Participants and operations');
 const viewportControls=E('div',undefined,'eh-viewport-controls'),zoomText=E('small','100%');
 const pageControls=E('div',undefined,'eh-page-controls'),pageText=E('small');
 left.append(viewportControls,canvas,rosterTitle,pageControls,roster);split.append(left,right);
 const timeline=E('details',undefined,'eh-timeline');timeline.append(E('summary','Recorded event timeline'));const eventList=E('ol'),replayControls=E('div',undefined,'eh-replay-controls'),replayInput=E('input'),replayText=E('p',undefined,'eh-state');replayInput.type='range';replayInput.min='0';replayInput.step='1';replayInput.id='eh-replay-sequence';replayControls.append(field('Recorded event sequence',replayInput),replayText);timeline.append(replayControls,eventList);
 const footer=E('p','Visualization does not execute agents, grant consent, or verify factual truth. Use the existing research, review and proof controls to perform operations.','eh-copy');
 const objectiveSlot=E('div',undefined,'eh-objective-slot');objectiveSlot.id='eh-objective-slot';objectiveSlot.hidden=true;
 const navSlot=E('div',undefined,'eh-navigation-slot');
 const runtime=E('div');runtime.id='eh-runtime';runtime.setAttribute('role','region');runtime.setAttribute('aria-label','Observed runtime');const runtimeOptions=E('details',undefined,'eh-runtime-options');runtimeOptions.append(E('summary','Run selection, layout and filters'),controls);
 runtime.append(status,counters,observation,trail,split,runtimeOptions,qualification,timeline,eventInspector,footer);
 section.append(head,objectiveSlot,navSlot,runtime);root.prepend(section);
 let selection=null,selectedRun='empty',latestObservedId=null,autoFollow=true,graph=emptyGraph(),destroyed=false,active=true,viewMode='runtime',localSequence=0;
 const localRuns=new Map(),designedRuns=new Map(),placements=[];
 let designedSequence=0;
 let layoutMemory=null,layoutContext=null,selectionNotice='',inspectionTrail=[],trailRun=null;
 const seenMotion=new Map();
 let pageIndex=0,viewport=null,currentSvg=null,viewportKey=null,currentPositions=new Map(),drag=null,replaySequence=null,replayEvents=[],liveGraph=emptyGraph();
 const research=createResearchProjection();
 const snapshots=()=>{const list=feed.runs().map(r=>projectTaskRun(r,feed.events(r.runId))).filter(Boolean);const trace=research.snapshot();if(trace)list.push(trace);list.push(...localRuns.values(),...[...designedRuns.values()].map(r=>r.snapshot()));return list;};
 function visibleGraph(){return projectGraphFilter(graph,{query:filter.value,kind:kindFilter.value,relation:relationFilter.value});}
 function applyViewport(){if(!viewport||!currentSvg)return;currentSvg.setAttribute('viewBox',viewBox(viewport));zoomText.textContent=Math.round(viewport.zoom*100)+'%';}
 function fit(){if(!viewport)return;viewport=fitViewport(viewport.extentWidth,viewport.extentHeight);applyViewport();}
 function zoom(factor){if(!viewport)return;viewport=zoomViewport(viewport,factor);applyViewport();}
 function pan(dx,dy){if(!viewport)return;viewport=panViewport(viewport,dx*viewport.width,dy*viewport.height);applyViewport();}
 const reorganize=button('Reorganize graph',()=>{layoutMemory=null;viewportKey=null;render();});
 const viewportButtons=[reorganize,button('Zoom in',()=>zoom(1.35)),button('Zoom out',()=>zoom(1/1.35)),button('Fit graph',fit),button('Pan left',()=>pan(-.2,0)),button('Pan right',()=>pan(.2,0)),button('Pan up',()=>pan(0,-.2)),button('Pan down',()=>pan(0,.2))];
 viewportControls.append(...viewportButtons,zoomText);
 const prevPage=button('Previous entities',()=>{pageIndex--;render();}),nextPage=button('Next entities',()=>{pageIndex++;render();});pageControls.append(prevPage,pageText,nextPage);
 const goLive=button('Return to current run state',()=>{replaySequence=null;refresh();});replayControls.append(goLive);
 replayInput.addEventListener('input',()=>{if(!replayEvents.length)return;autoFollow=false;replaySequence=Number(replayInput.value);selection=null;pageIndex=0;refresh();});
 function inspect(){
  renderTrail();
  const n=graph.nodes.find(n=>n.key===selection);right.replaceChildren(E('p','ENTITY INSPECTOR','eh-kicker'));
  if(!n){right.append(E('h3','Select an entity'),E('p',selectionNotice||'Inspect a recorded agent, invocation, task, tool or evidence node. No activity is inferred from the visual layout.','eh-copy'));return;}
  right.append(E('h3',n.label),E('p',label(n.kind)+' · '+label(n.status),'eh-state'));
  const dl=E('dl',undefined,'eh-details');
  const pairs=[['Identifier',n.id],['Run',graph.runId??'Unknown'],['Version',graph.version??'Not supplied'],['Outcome state',label(n.outcomeState)],['Task kind',n.taskKind],['Assigned agent',n.agentId],['Active tasks',n.activeCount],['Assigned tasks',n.taskCount],['Waiting for',n.waitingFor?.join(', ')],['Reported host role (not instance)',n.reportedRole],['Recorded parent span',n.parentId],['Recorded invocation origin',n.recordedOrigin],['Cross-origin invocation',n.recordedPeer?'Observed relative to recorded root origin':undefined],['Admitted passages',n.passages],['Start receipt',n.startUnknown?'Unknown':undefined]];
  for(const [k,v] of pairs)if(v!==undefined&&v!==null&&v!==''){dl.append(E('dt',k),E('dd',String(v)));}
  right.append(dl);
  const observed=graph.events.filter(e=>e.entityKey===n.key);if(observed.length)right.append(button('Inspect latest recorded event #'+observed.at(-1).sequence,()=>showEvent(observed.at(-1).sequence)));
  else right.append(E('p','No linked retained event or proof artifact is available for this entity.','eh-copy'));
  if(n.routeAttempts?.length||n.consultationSlots?.length){right.append(E('h4','Recorded transport phases'));for(const a of n.routeAttempts??[])right.append(E('p',a.routeId+' · '+a.phase,'eh-copy'));for(const a of n.consultationSlots??[])right.append(E('p',a.slotId+' · '+a.phase,'eh-copy'));right.append(E('p','Phase receipt is not billing or truth verification.','eh-copy'));}
  right.append(E('h4','Recorded relationships'));
  const rel=graph.edges.filter(e=>e.from===n.key||e.to===n.key);
  if(!rel.length)right.append(E('p','No recorded relationship.','eh-copy'));
  for(const e of rel){const other=graph.nodes.find(x=>x.key===(e.from===n.key?e.to:e.from));if(!other)continue;const b=button((e.from===n.key?'To ':'From ')+other.label,()=>choose(other.key,true));right.append(b,E('small',e.kind+' · '+e.authority,'eh-copy'));}
 }
 function renderTrail(){
  if(trailRun!==graph.id){inspectionTrail=[];trailRun=graph.id;}
  inspectionTrail=inspectionTrail.filter(id=>graph.nodes.some(n=>n.key===id));
  trail.replaceChildren();
  const rootButton=button(graph.runId?'Run '+graph.runId:'Runtime',()=>{selection=null;inspectionTrail=[];render();});
  trail.append(rootButton);
  for(const [i,id] of inspectionTrail.entries()){const node=graph.nodes.find(n=>n.key===id);if(node){const crumb=button(node.label,()=>{inspectionTrail=inspectionTrail.slice(0,i+1);choose(id,true,false);});if(id===selection)crumb.setAttribute('aria-current','location');trail.append(crumb);}}
  if(inspectionTrail.length>1)trail.append(button('Back',()=>{inspectionTrail.pop();choose(inspectionTrail.at(-1),true,false);}));
 }
 function showEvent(sequence){
  const event=relatedEvent(graph,sequence);if(!event)return;
  timeline.open=true;eventInspector.hidden=false;eventInspector.replaceChildren(E('h4','Recorded event #'+event.sequence),E('p',event.label+' · '+event.detail,'eh-copy'));
  if(event.entityKey&&graph.nodes.some(n=>n.key===event.entityKey))eventInspector.append(button('Inspect recorded entity',()=>choose(event.entityKey,true)));
  else eventInspector.append(E('p','No retained entity link for this event.','eh-copy'));
  eventInspector.append(button('Close event detail',()=>{eventInspector.hidden=true;}));
 }
 function choose(id,focus=false,record=true){
  if(!graph.nodes.some(n=>n.key===id))return;selection=id;selectionNotice='';
  if(trailRun!==graph.id){inspectionTrail=[];trailRun=graph.id;}
  if(record&&inspectionTrail.at(-1)!==id)inspectionTrail=[...inspectionTrail,id].slice(-8);
  let view=visibleGraph(),index=view.nodes.findIndex(n=>n.key===id);
  if(index<0&&focus){filter.value='';kindFilter.value='all';relationFilter.value='all';view=visibleGraph();index=view.nodes.findIndex(n=>n.key===id);pageIndex=Math.floor(index/32);render();}
  if(index>=0&&Math.floor(index/32)!==pageIndex){pageIndex=Math.floor(index/32);render();}
  if(focus&&viewport&&currentPositions.has(id)&&viewport.zoom>1){const p=currentPositions.get(id);viewport=centerViewport(viewport,p.x,p.y);applyViewport();}
  for(const b of roster.querySelectorAll('button[data-entity]'))b.setAttribute('aria-pressed',String(b.dataset.entity===id));
  for(const g of canvas.querySelectorAll('[data-entity]'))g.setAttribute('data-selected',String(g.dataset.entity===id));
  inspect();
  if(focus)[...roster.querySelectorAll('button[data-entity]')].find(b=>b.dataset.entity===id)?.focus({preventScroll:true});
 }
 function draw(view){
  canvas.replaceChildren();currentSvg=null;drag=null;currentPositions=new Map();
  const context=JSON.stringify([graph.id,replaySequence,layoutSelect.value,filter.value,kindFilter.value,relationFilter.value]);
  if(context!==layoutContext){layoutMemory=null;layoutContext=context;}
  const layout=incrementalLayout(view,layoutSelect.value,layoutMemory);layoutMemory=layout;
  viewportControls.hidden=layout.mode==='list'||!view.nodes.length;
  if(!view.nodes.length){
   const empty=E('div',undefined,'eh-empty');empty.append(E('span','◌','eh-empty-glyph'),E('h3',graph.nodes.length?'No matching entities':'A universe begins with an objective.'),E('p',graph.nodes.length?'Change or clear the filter.':'Choose a domain or try a guided local example. Real activity appears here only after execution.','eh-copy'));
   if(!graph.nodes.length){const actions=E('div',undefined,'eh-empty-actions');actions.append(button('Choose an investigation lens',()=>switchView('composition')),button('Try a guided proof',()=>{switchView('proof');const guide=section.querySelector('#eh-guided-journey');if(guide){guide.open=true;guide.querySelector('summary')?.focus({preventScroll:true});}}));empty.append(actions);}
   canvas.append(empty);return;
  }
  if(layout.mode==='list'){canvas.append(E('p','List projection selected. Every retained entity remains inspectable below.','eh-copy'));return;}
  const signature=graph.id+'|'+layout.mode+'|'+layout.width+'|'+layout.height;
  if(!viewport||viewportKey!==signature){viewport=fitViewport(layout.width,layout.height);viewportKey=signature;}
  const svg=S('svg',{viewBox:viewBox(viewport),role:'img','aria-label':view.nodes.length+' entities; '+view.edges.length+' recorded relationships'});currentSvg=svg;
  const pos=new Map(layout.positions.map(p=>[p.key,p]));currentPositions=pos;
  svg.addEventListener('pointerdown',e=>{if(e.button!==0||e.pointerType==='touch'||e.target.closest?.('[data-entity]')||viewport.zoom<=1)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};svg.setPointerCapture?.(e.pointerId);});
  svg.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const box=svg.getBoundingClientRect();if(!box.width||!box.height)return;viewport=panViewport(viewport,(drag.x-e.clientX)*viewport.width/box.width,(drag.y-e.clientY)*viewport.height/box.height);drag.x=e.clientX;drag.y=e.clientY;applyViewport();});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(type,()=>{drag=null;});
  for(const e of view.edges){const a=pos.get(e.from),b=pos.get(e.to);if(!a||!b)continue;const line=S('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke:e.kind==='assignment'?'#59727E':'#A5C5BD','stroke-width':1.2,'stroke-dasharray':e.kind==='assignment'?'2 5':'none'});const title=S('title');title.textContent=e.kind+' · '+e.authority;line.append(title);svg.append(line);}
  for(const n of view.nodes){const p=pos.get(n.key);if(!p)continue;const g=glyph(n,p);g.dataset.entity=n.key;g.dataset.status=n.status;g.setAttribute('data-selected',String(selection===n.key));g.addEventListener('click',()=>choose(n.key,true));svg.append(g);}
  canvas.append(svg);applyViewport();
  const latest=graph.events.at(-1);const prior=seenMotion.get(graph.id)??0;
  if(latest&&latest.sequence>prior&&replaySequence===null){seenMotion.set(graph.id,latest.sequence);if(seenMotion.size>32)seenMotion.delete(seenMotion.keys().next().value);if(latest.motion&&!document.hidden&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const target=[...svg.querySelectorAll('[data-entity]')].find(x=>x.dataset.entity===latest.entityKey);if(target)target.dataset.pulse='true';}}
 }
 function render(){
  if(destroyed||!active||viewMode!=='runtime')return;
  const view=visibleGraph(),focused=document.activeElement?.dataset?.entity;
  runtime.dataset.empty=String(graph.id==='empty');
  agents.value.textContent=graph.agentCount===null?'Unknown':String(graph.agentCount);
  invocations.value.textContent=graph.invocationCount===null?'Unknown':String(graph.invocationCount);
  entities.value.textContent=String(graph.nodes.length);links.value.textContent=String(graph.edges.length);
  const summary=graph.label+' · '+label(graph.status)+(graph.outcomeState?' · '+label(graph.outcomeState):'');
  if(status.textContent!==summary)status.textContent=summary;
  qualification.textContent=graph.qualification;
  const counts=observedOperations(graph);observation.textContent=counts.model+' model operations · '+counts.tools+' tools · '+counts.search+' search · '+counts.documents+' document · '+counts.peerConsent+' peer consent events (retained only)';observation.title=counts.qualification;
  if(selection&&!graph.nodes.some(n=>n.key===selection)){selection=null;selectionNotice='The selected entity is no longer retained in this run or replay. Select another recorded entity.';}
  draw(view);roster.replaceChildren();
  const page=entityPage(view.nodes,pageIndex);pageIndex=page.index;pageControls.hidden=page.pages<=1;prevPage.disabled=page.index===0;nextPage.disabled=page.index===page.pages-1;pageText.textContent=page.total?(page.start+1)+'–'+page.end+' of '+page.total:'0 entities';
  for(const n of page.nodes){
   const b=button('',()=>choose(n.key));b.className='eh-entity';b.dataset.entity=n.key;b.setAttribute('aria-pressed',String(n.key===selection));
   b.append(E('strong',n.recordedPeer?'Peer · '+n.label:n.label),E('small',label(n.kind)+' · '+label(n.status)+(n.recordedOrigin?' · '+n.recordedOrigin:'')));roster.append(b);
  }
  if(!view.nodes.length)roster.append(E('p','No entities to inspect.','eh-copy'));
  inspect();eventList.replaceChildren();
  replayControls.hidden=!replayEvents.length;replayInput.max=String(replayEvents.length);replayInput.value=String(replaySequence??replayEvents.length);replayText.textContent=replaySequence===null?'Current retained state · '+replayEvents.length+' events':'Historical prefix · '+replaySequence+' / '+replayEvents.length+' events · no execution';goLive.disabled=replaySequence===null;
  for(const e of [...graph.events].reverse()){const li=E('li');li.append(button('#'+e.sequence+' '+e.label,()=>showEvent(e.sequence)),E('span',e.detail));eventList.append(li);}
  if(!graph.events.length)eventList.append(E('li','No retained events.'));
  if(focused)[...roster.querySelectorAll('button[data-entity]')].find(b=>b.dataset.entity===focused)?.focus({preventScroll:true});
 }
 function refresh(preferred){
  if(preferred)latestObservedId=preferred;
  eventInspector.hidden=true;
  if(autoFollow&&preferred){if(selectedRun!==preferred){selection=null;selectionNotice='';pageIndex=0;replaySequence=null;}selectedRun=preferred;}
  if(!active)return;
  const all=snapshots(),options=[emptyGraph(),...all];
  if(!options.some(g=>g.id===selectedRun)){selectedRun=all.at(-1)?.id??'empty';selection=null;pageIndex=0;replaySequence=null;}
  liveGraph=options.find(g=>g.id===selectedRun)??options[0];graph=liveGraph;
  replayEvents=liveGraph.journalBacked?feed.events(liveGraph.runId):[];
  if(replaySequence!==null){try{graph=replayJournalPrefix(replayEvents,replaySequence);}catch{graph={...emptyGraph(),id:'refused-replay',label:'Recorded replay refused',status:'refused',qualification:'The selected historical event prefix could not be reconstructed. No current execution or result is claimed.'};}}
  const signature=options.map(g=>g.id+' '+g.label).join('|');
  if(runSelect.dataset.signature!==signature){runSelect.replaceChildren();for(const g of options){const o=E('option',g.label+(g.runId?' · '+g.runId:''));o.value=g.id;runSelect.append(o);}runSelect.dataset.signature=signature;}
  runSelect.value=selectedRun;render();
 }
 runSelect.addEventListener('change',()=>{autoFollow=false;selectedRun=runSelect.value;selection=null;selectionNotice='';pageIndex=0;replaySequence=null;refresh();});
 layoutSelect.addEventListener('change',()=>{layoutMemory=null;viewportKey=null;render();});filter.addEventListener('input',()=>{pageIndex=0;render();});for(const select of [kindFilter,relationFilter])select.addEventListener('change',()=>{pageIndex=0;viewportKey=null;render();});
 const follow=button('Follow latest activity',()=>{autoFollow=true;selection=null;pageIndex=0;replaySequence=null;const list=snapshots();selectedRun=list.some(g=>g.id===latestObservedId)?latestObservedId:list.at(-1)?.id??'empty';refresh();});controls.append(follow);
 let latestKnowledge=null;
 const viewDefinitions=[
  {id:'runtime',name:'Runtime',panelId:'eh-runtime',mount:()=>runtime},
  {id:'composition',name:'Compose',panelId:'eh-compose',mount:()=>mountCompositionView(section,{readObjective:()=>objectiveSlot.querySelector('#orb-autonomous-objective')?.value??'',onConversion(input){const computation=registry.ensure('computation');if(computation?.stage(input))switchView('computation');},onStageDesign(definition,maxCalls){const designer=registry.ensure('designer');if(designer?.stage(definition,maxCalls))switchView('designer');},openWorkflow(id){if(id==='direct_compute')switchView('computation');else openWorkflow(id);}})},
  {id:'knowledge',name:'Knowledge',panelId:'eh-knowledge',mount:()=>{const instance=mountKnowledgeView(section,{openTool});if(latestKnowledge)instance.update(latestKnowledge);return instance;}},
  {id:'computation',name:'Direct compute',panelId:'eh-compute',mount:()=>mountComputationView(section,{onStart(label){const id='local_'+(++localSequence);const g=localToolGraph({id,label,status:'executing'});localRuns.set(g.id,g);if(localRuns.size>8)localRuns.delete(localRuns.keys().next().value);refresh(g.id);return {id,label};},onEnd(operation,status){if(!operation)return;const g=localToolGraph({...operation,status});if(g&&localRuns.has(g.id)){localRuns.set(g.id,g);refresh(g.id);}}})},
  {id:'atlas',name:'Agent Atlas',panelId:'eh-atlas',mount:()=>mountAtlasView(section)},
  {id:'batch',name:'Task workshop',panelId:'eh-batch',mount:()=>mountBatchWorkshop(section,{publish:publishTaskExecution,onObserve(runId){autoFollow=false;selectedRun='task/'+encodeURIComponent(runId);selection=null;pageIndex=0;replaySequence=null;switchView('runtime');}})},
  {id:'proof',name:'Proof workbench',panelId:'eh-proof',mount:()=>mountProofView(section,{onScenario(nodes){const v=registry.ensure('scenarios');if(v?.stage(nodes,'Current proof workbench declarations'))switchView('scenarios');}})},
  {id:'designer',name:'Network designer',panelId:'eh-network-designer',mount:()=>mountNetworkDesigner(section,{
   onStart(){const id='designed_'+(++designedSequence),p=createResearchProjection();p.begin();const record={projection:p,snapshot(){const g=p.snapshot();const remap=k=>id+'/'+k;return {...g,id,runId:id,label:'Designed network trace',nodes:g.nodes.map(n=>({...n,key:remap(n.key)})),edges:g.edges.map(e=>({...e,key:remap(e.key),from:remap(e.from),to:remap(e.to)})),events:g.events.map(e=>({...e,entityKey:e.entityKey?remap(e.entityKey):null}))};}};designedRuns.set(id,record);if(designedRuns.size>8)designedRuns.delete(designedRuns.keys().next().value);refresh(id);return id;},
   onEvent(id,e){const p=designedRuns.get(id)?.projection;if(p?.accept({...e,kind:'browser.'+e.kind,operation:e.phase},'browser_runtime'))refresh(id);},
   onEnd(id,status){const p=designedRuns.get(id)?.projection;if(p){p.end(status);refresh(id);}},
   onObserve:observeDesigned,onState:state=>missionDock.update(state)
  })},
  {id:'scenarios',name:'Scenario matrix',panelId:'eh-scenarios',mount:()=>mountScenarioView(section)},
  {id:'archive',name:'Run archive',panelId:'eh-run-archive',mount:()=>mountRunArchive(section,{feed})},
  {id:'notebook',name:'Notebook',panelId:'eh-notebook',mount:()=>{const instance=mountNotebook(section);if(latestKnowledge)instance.update(latestKnowledge);return instance;}}
 ];
 const navigation=mountWorkspaceNavigation(navSlot,viewDefinitions,{onSelect:switchView});
 const interpret=button('Interpret objective locally',()=>{
  const text=objectiveSlot.querySelector('#orb-autonomous-objective')?.value??'';
  switchView('composition');registry.instance('composition')?.stageObjective(text);
 });interpret.id='eh-interpret-objective';
 navigation.nav.querySelector('.eh-nav-control').append(interpret);
 const palette=E('select');palette.id='eh-palette';
 for(const [id,name] of [['observatory','Dark observatory'],['paper','Scientific paper'],['retro','Phosphor / retro']]){const option=E('option',name);option.value=id;palette.append(option);}
 palette.addEventListener('change',()=>{if(['observatory','paper','retro'].includes(palette.value))section.dataset.palette=palette.value;});
 navigation.nav.querySelector('.eh-nav-directory').append(field('Workspace appearance',palette));
 const missionDock=mountMissionDock(navSlot,{onOpen:()=>switchView('designer'),onObserve:observeDesigned,onCancel:()=>registry.instance('designer')?.cancel()});
 const viewError=E('p','','eh-state');viewError.hidden=true;viewError.setAttribute('role','status');navSlot.after(viewError);
 const registry=createLazyViews(viewDefinitions,{
  makePlaceholder(entry){
   const placeholder=E('div');placeholder.id=entry.panelId;placeholder.hidden=true;placeholder.dataset.lazyView='pending';
   if(entry.id==='runtime'){runtime.before(placeholder);placeholder.removeAttribute('id');}
   else section.append(placeholder);
   return placeholder;
  },
  removePlaceholder(element){element.remove();},
  onFailure(entry){viewError.textContent='Could not open '+entry.name+'. Existing views remain available.';viewError.hidden=false;}
 });
 function observeDesigned(id){autoFollow=false;selectedRun=id;selection=null;pageIndex=0;replaySequence=null;switchView('runtime');}
 function switchView(next){
  const instance=registry.show(next);
  if(!instance)return;
  viewMode=next;viewError.hidden=true;
  navigation.select(next);
  if(!active)registry.suspend();
  if(next==='runtime')refresh();
 }
 function setActive(value){
  active=!!value;
  for(const {node,marker} of placements){if(active)objectiveSlot.append(node);else marker.after(node);}
  objectiveSlot.hidden=!active||!placements.length;
  if(active){registry.resume();refresh();}
  else registry.suspend();
 }
 function attachObjective(elements){for(const node of elements){if(!node||placements.some(p=>p.node===node))continue;const marker=document.createComment('Original objective control position');node.before(marker);placements.push({node,marker});}setActive(active);}
 const coalesced=createCoalescedRefresh(preferred=>refresh(preferred));
 const unsubscribe=feed.subscribe((event,snapshot)=>{if(snapshot?.runId)coalesced.request('task/'+encodeURIComponent(snapshot.runId));});
 switchView('runtime');
 return Object.freeze({
  startResearch(){research.begin();refresh(research.snapshot().id);},
  observeResearch(e,mode){if(research.accept(e,mode))refresh(research.snapshot().id);},
  endResearch(status){research.end(status);refresh(research.snapshot()?.id);},
  setActive,attachObjective,updateKnowledge(state){latestKnowledge=state;registry.instance('knowledge')?.update(state);registry.instance('notebook')?.update(state);},
  destroy(){destroyed=true;coalesced.destroy();registry.destroy();navigation.destroy();missionDock.destroy();unsubscribe();section.remove();}
 });
}
