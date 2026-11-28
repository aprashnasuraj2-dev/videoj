// A separate local proof session; never edits the user's working graph.
// Explicit step transitions use the canonical exact verifier and archive parser.
import {createProofSession,exportProof,inspectProofArchive} from './proof-model.js';
const declaration=(id,value,basis)=>({id,kind:'input',value,dimension:[0,0,0],basis});
export function guidedGraph(){
 return [
 declaration('available','120','Synthetic baseline capacity'),
 declaration('required','100','Synthetic required capacity'),
 {id:'margin',kind:'derive',op:'sub',args:['available','required']},
 {id:'sufficient',kind:'constraint',op:'ge',args:['available','required']},
 declaration('independent','7','Unrelated synthetic control'),
 {id:'control','kind':'derive',op:'add',args:['independent','independent']}
 ];
}
export function createGuidedJourney(){
 const session=createProofSession(guidedGraph());let phase=0,busy=false,archive=null,verified=null;
 function snapshot(){const s=session.snapshot();return {phase,busy,current:s.current,baseline:s.baseline,diff:phase>=3?session.diff():null,verified,archiveReady:!!archive};}
 async function advance(){
  if(busy||phase>=4)throw Error('GUIDE_STATE');busy=true;
  try{
   if(phase===0){await session.evaluate();session.retain();phase=1;}
   else if(phase===1){session.edit({operation:'replace',id:'available',node:declaration('available','90','Synthetic corrected capacity')});phase=2;}
   else if(phase===2){await session.evaluate();phase=3;}
   else {const text=exportProof(session.snapshot().current);verified=await inspectProofArchive(text);archive=text;phase=4;}
   return snapshot();
  }finally{busy=false;}
 }
 return Object.freeze({snapshot,advance,exportArchive(){if(phase!==4||!archive)throw Error('GUIDE_NOT_REPLAYED');return archive;}});
}
const E=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const value=(record,id)=>record?.report.receipts.find(r=>r.id===id)?.outcome;
function show(v){return !v?'Not evaluated':v.value!==undefined?v.value.replace(/\/1$/,''):String(v.status).replaceAll('_',' ');}
export function mountGuidedJourney(root,{download}){
 const section=E('details',undefined,'eh-guided-journey');section.id='eh-guided-journey';section.append(E('summary','Guided example · follow a result as evidence changes'));
 const body=E('div',undefined,'eh-guided-body'),steps=E('ol',undefined,'eh-guide-steps'),content=E('div',undefined,'eh-guide-content'),status=E('p','','eh-state');status.setAttribute('role','status');
 const labels=['Review declared inputs','Evaluate and retain','Stage corrected observation','Recompute and inspect impact','Replay exported proof'];
 let guide=createGuidedJourney(),pending=false;
 const next=E('button');next.type='button';next.addEventListener('click',async()=>{if(pending)return;pending=true;render();try{await guide.advance();status.textContent='Step completed locally.';}catch{status.textContent='Step refused; no new result claimed.';}finally{pending=false;render();}});
 const reset=E('button','Restart guided example');reset.type='button';reset.addEventListener('click',()=>{if(pending)return;guide=createGuidedJourney();status.textContent='Separate example reset.';render();});
 const save=E('button','Download replayed proof');save.type='button';save.addEventListener('click',()=>{if(guide.snapshot().archiveReady)download('sutra-guided-proof.json',guide.exportArchive());});
 function render(){
  const s=guide.snapshot();steps.replaceChildren();for(const [i,label] of labels.entries()){const li=E('li',label);li.dataset.state=s.phase===4||i<s.phase?'complete':i===s.phase?'current':'pending';if(s.phase<4&&i===s.phase)li.setAttribute('aria-current','step');steps.append(li);}
  content.replaceChildren(E('h4','Can declared capacity meet the requirement?'),E('p','Synthetic example, not retrieved or verified real-world evidence. Requirement: 100. Initial capacity: 120. Corrected capacity: 90. Unrelated control: 7.','eh-copy'));
  const results=E('div',undefined,'eh-guide-results');
  for(const [label,r] of [['Retained baseline',s.baseline],['Current version',s.current]]){const card=E('article');card.append(E('small',label),E('strong',show(value(r,'margin'))),E('p','Margin · '+show(value(r,'sufficient')),'eh-copy'));if(r)card.append(E('small',r.report.graphDigest));results.append(card);}content.append(results);
  if(s.phase===2)content.append(E('p','Corrected input staged. The old outcome is not current; explicitly recompute.','eh-state'));
  if(s.diff)content.append(E('p',s.diff.closure.affected.length+' affected · '+s.diff.closure.unaffected.length+' unaffected declarations','eh-state'),E('p','Unchanged dependencies can retain receipts; the corrected outcome is conditional, not empirical certification.','eh-copy'));
  if(s.verified)content.append(E('p','Export bytes replayed through a fresh local verifier. This is not independent-language verification.','eh-state'));
  next.textContent=['Evaluate baseline','Stage corrected capacity','Recompute corrected graph','Replay proof archive','Guided example completed'][s.phase];next.disabled=pending||s.phase===4;reset.disabled=pending;save.disabled=pending||!s.archiveReady;
 }
 const actions=E('div',undefined,'eh-actions');actions.append(next,save,reset);body.append(steps,content,actions,status);section.append(body);root.append(section);render();return section;
}
