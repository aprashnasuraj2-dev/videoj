// Host-owned domain presentation. These cards describe supported existing paths,
// never dispatch a model, grant permissions, or interpret domain text as code.
import {capabilityCatalog} from './capabilities.js';
const spec=[
 ['math','Mathematics','Exact calculation and conditional proof','Which assumptions and units determine the result?',['exact_quantity','proof_replay'],['Declare quantities','Check dimensions','Replay computation'],'Symbolic algebra beyond the supported exact kernel is unavailable.'],
 ['engineering','Engineering','Capacity, requirements and uncertainty','What measured conditions and limits apply?',['semantic_intake','exact_quantity','revision','proof_replay'],['Review measurements','Evaluate constraints','Revise an assumption'],'Not engineering certification or a substitute for site-specific design review.'],
 ['finance','Finance','Compare reported values and assumptions','Which period, currency, denominator and source support each figure?',['semantic_intake','exact_quantity','revision','proof_replay'],['Pin reported figures','Compare definitions','Challenge sensitivity'],'Not investment advice; currency and accounting semantics need explicit review.'],
 ['academic','Academic research','Build an evidence-led literature investigation','What claim is supported, disputed or still unobserved?',['public_sources','semantic_intake','challenge','revision','proof_replay'],['Inspect sources','Compare interpretations','Record limitations'],'No automatic systematic-review completeness or independent peer review.'],
 ['history','Historical research','Reconcile conflicting accounts','What dates, provenance and perspective distinguish the sources?',['public_sources','semantic_intake','challenge','revision'],['Compare primary records','Separate reported accounts','Retain disagreement'],'No invented chronology; corroboration and source independence require review.'],
 ['software','Software engineering','Investigate a bug or architecture decision','What reproduction, constraints and tests support the hypothesis?',['candidate_plan','challenge','semantic_intake','revision'],['Document reproduction','Compare hypotheses','Record verification evidence'],'No arbitrary code execution, repository writes or deployment.'],
 ['medical','Medical literature','Compare published research findings','Which population, intervention, comparison and outcomes were studied?',['public_sources','semantic_intake','challenge','revision'],['Review study population','Compare reported findings','Record limitations'],'Literature research only; no diagnosis, treatment or clinical recommendation.'],
 ['general','General investigation','Investigate a question and revise its answer','What is known, inferred or still missing?',['semantic_intake','public_sources','revision','proof_replay'],['Frame the question','Review evidence','Revisit conclusions'],'Unsupported acquisition or analysis remains explicitly unavailable.']
];
export const domainProfiles=Object.freeze(spec.map(([id,label,title,prompt,requirements,steps,limit])=>Object.freeze({id,label,title,prompt,requirements:Object.freeze(requirements),steps:Object.freeze(steps),limit})));
const known=new Set(capabilityCatalog.map(c=>c.id));
export function domainProfile(id){
 if(typeof id!=='string'||!domainProfiles.some(p=>p.id===id))return null;
 const p=domainProfiles.find(p=>p.id===id);
 if(p.requirements.some(x=>!known.has(x)))throw Error('DOMAIN_CAPABILITY');
 return p;
}
export function domainCommand(input){
 if(!input||Object.getPrototypeOf(input)!==Object.prototype||Object.keys(input).length!==2||!Object.hasOwn(input,'type')||!Object.hasOwn(input,'id')||input.type!=='stage-domain')return null;
 const p=domainProfile(input.id);
 return p?Object.freeze({type:'select-requirements',ids:p.requirements}):null;
}
const E=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
export function mountDomainLaunchpad(root,{onRequirements}){
 const section=E('section',undefined,'eh-domain-launchpad');section.id='eh-domain-launchpad';
 section.append(E('p','OBJECTIVE / DOMAIN LENSES','eh-kicker'),E('h3','Start with the kind of question you have'),E('p','Choose a lens to see useful evidence, limitations and suggested capabilities. No network or model is contacted.','eh-copy'));
 const tabs=E('div',undefined,'eh-domain-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Investigation domain');
 const detail=E('div',undefined,'eh-domain-detail'),buttons=new Map();
 let selected='general';
 for(const p of domainProfiles){const b=E('button',p.label);b.type='button';b.dataset.domain=p.id;b.addEventListener('click',()=>show(p.id));buttons.set(p.id,b);tabs.append(b);}
 function show(id){
  const p=domainProfile(id);if(!p){detail.replaceChildren(E('p','Unsupported lens. Choose an available investigation domain.','eh-copy'));return;}
  selected=p.id;for(const [key,b] of buttons)b.setAttribute('aria-pressed',String(key===selected));
  detail.replaceChildren(E('h4',p.title),E('p',p.prompt,'eh-domain-question'));
  const steps=E('ol',undefined,'eh-domain-steps');for(const s of p.steps)steps.append(E('li',s));detail.append(steps,E('p',p.limit,'eh-copy'));
  const stage=E('button','Compare suggested capabilities');stage.type='button';stage.addEventListener('click',()=>{const cmd=domainCommand({type:'stage-domain',id:selected});if(cmd)onRequirements([...cmd.ids]);});detail.append(stage);
 }
 section.append(tabs,detail);root.append(section);show(selected);return section;
}
