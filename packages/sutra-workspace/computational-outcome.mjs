// Bounded, model-independent integer DAG. No network or executable expressions.
import {parseUniqueJson} from '../sutra-runtime/strict-json.js';
const fail=()=>{throw Error('COMPUTATIONAL_OUTCOME_INVALID')};
const exact=(o,ks)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const key=k=>typeof k==='string'&&/^[a-z][a-z0-9_]{0,39}$/.test(k)&&!['constructor','prototype','__proto__'].includes(k);
const integer=n=>Number.isSafeInteger(n)&&n>=0&&n<=1_000_000_000_000;
const operations={"product":[2,8],"sum":[2,8],"min":[2,8],"max":[2,8],"gap":[2,2],"floor_div":[2,2],"ceil_div":[2,2]};
function validateSpec(s){
 if(!exact(s,['title','inputs','nodes'])||typeof s.title!=='string'||!s.title.trim()||s.title.length>160||!Array.isArray(s.inputs)||!s.inputs.length||s.inputs.length>16||!Array.isArray(s.nodes)||!s.nodes.length||s.nodes.length>48)fail();
 const known=new Set(), inputs=[],nodes=[];
 for(const x of s.inputs){if(!exact(x,['id','label','min','max'])||!key(x.id)||known.has(x.id)||typeof x.label!=='string'||!x.label.trim()||x.label.length>120||!integer(x.min)||!integer(x.max)||x.min>x.max)fail();known.add(x.id);inputs.push({...x});}
 for(const x of s.nodes){if(!exact(x,['id','label','op','deps'])||!key(x.id)||known.has(x.id)||typeof x.label!=='string'||!x.label.trim()||x.label.length>120||typeof x.op!=='string'||!Object.hasOwn(operations,x.op)||!Array.isArray(x.deps)||x.deps.length<operations[x.op][0]||x.deps.length>operations[x.op][1]||x.deps.some(d=>!known.has(d)))fail();known.add(x.id);nodes.push({...x,deps:[...x.deps]});}
 return {title:s.title,inputs,nodes};
}
function validateInputs(spec,values){
 if(!exact(values,spec.inputs.map(x=>x.id)))fail();
 return Object.fromEntries(spec.inputs.map(x=>{const v=values[x.id];if(!integer(v)||v<x.min||v>x.max)fail();return [x.id,v]}));
}
function calculate(op,args){
 const a=args.map(BigInt);let n;
 switch(op){case 'product':n=a.reduce((x,y)=>x*y,1n);break;case 'sum':n=a.reduce((x,y)=>x+y,0n);break;case 'min':n=a.reduce((x,y)=>x<y?x:y);break;case 'max':n=a.reduce((x,y)=>x>y?x:y);break;case 'gap':n=a[0]>a[1]?a[0]-a[1]:0n;break;case 'floor_div':case 'ceil_div':if(a[1]===0n)fail();n=(a[0]+(op==='ceil_div'?a[1]-1n:0n))/a[1];break;default:fail();}
 const v=Number(n);if(!integer(v))fail();return v;
}
function evaluate(spec,inputs,previous=null){
 const values={...inputs}, changed=new Set(spec.inputs.filter(x=>!previous||previous.inputs[x.id]!==inputs[x.id]).map(x=>x.id)), recomputed=[],reused=[];
 for(const node of spec.nodes){if(previous&&!node.deps.some(d=>changed.has(d))){values[node.id]=previous.values[node.id];reused.push(node.id);}else{values[node.id]=calculate(node.op,node.deps.map(d=>values[d]));recomputed.push(node.id);if(!previous||values[node.id]!==previous.values[node.id])changed.add(node.id);}}
 return {values,changed:[...changed],recomputed,reused};
}
// Only immutable documents created or fully validated by this module are eligible
// for incremental reuse. Foreign objects always undergo full replay.
const validated=new WeakSet();
function freezeTree(value){if(value&&typeof value==='object'){for(const child of Object.values(value))freezeTree(child);Object.freeze(value);}return value;}
function remember(doc){freezeTree(doc);validated.add(doc);return doc;}
function createComputationalOutcome(spec,inputValues){
 const definition=validateSpec(spec),inputs=validateInputs(definition,inputValues),result=evaluate(definition,inputs);
 return remember({profile:'sutra-computational-outcome/v1',revision:1,definition,inputs,values:result.values});
}
function validateOutcome(doc){
 if(!exact(doc,['profile','revision','definition','inputs','values'])||doc.profile!=='sutra-computational-outcome/v1'||!Number.isSafeInteger(doc.revision)||doc.revision<1||doc.revision>1000)fail();
 const normalized=createComputationalOutcome(doc.definition,doc.inputs);
 if(!exact(doc.values,Object.keys(normalized.values))||Object.keys(normalized.values).some(k=>doc.values[k]!==normalized.values[k]))fail();
 return remember({...normalized,revision:doc.revision});
}
function reviseComputationalOutcome(previous,inputValues){
 const replayed=!validated.has(previous),p=replayed?validateOutcome(previous):previous,inputs=validateInputs(p.definition,inputValues);
 if(!p.definition.inputs.some(x=>inputs[x.id]!==p.inputs[x.id]))return {document:p,changed:[],recomputed:[],reused:p.definition.nodes.map(n=>n.id),validationRecomputed:replayed?p.definition.nodes.length:0};
 if(p.revision===1000)fail();
 const result=evaluate(p.definition,inputs,p);
 return {document:remember({...p,revision:p.revision+1,inputs,values:result.values}),changed:result.changed,recomputed:result.recomputed,reused:result.reused,validationRecomputed:replayed?p.definition.nodes.length:0};
}
function libraryDefinition(){
 const field=(id,label,min,max)=>({id,label,min,max});
 const node=(id,label,op,...deps)=>({id,label,op,deps});
 return {title:'Community digital education',inputs:[field('volunteers','Available volunteers',0,10000),field('slots','Learner places per volunteer per week',1,1000),field('weeks','Training weeks',1,52),field('demand','Target distinct learners',1,1000000),field('budget','Available budget (currency units)',0,1000000000),field('cost','Variable cost per learner (same currency)',1,1000000000),field('room','Total venue learner places',0,1000000)],nodes:[node('per_volunteer','Learner places per volunteer','product','slots','weeks'),node('staff_capacity','Volunteer capacity','product','volunteers','per_volunteer'),node('budget_capacity','Budget capacity','floor_div','budget','cost'),node('capacity','Feasible learner places','min','staff_capacity','budget_capacity','room'),node('served','Learners served','min','demand','capacity'),node('unserved','Unserved learners','gap','demand','served'),node('required_volunteers','Volunteers required for target','ceil_div','demand','per_volunteer'),node('volunteer_gap','Additional volunteers required','gap','required_volunteers','volunteers'),node('required_budget','Variable cost for target','product','demand','cost'),node('budget_gap','Additional budget required','gap','required_budget','budget'),node('room_gap','Additional venue places required','gap','demand','room')]};
}
export {createComputationalOutcome,reviseComputationalOutcome,libraryDefinition};
export const libraryDefaults=Object.freeze({"volunteers":8,"slots":5,"weeks":4,"demand":100,"budget":1000,"cost":5,"room":200});
export function parseComputationalOutcome(raw){if(typeof raw!=='string'||new TextEncoder().encode(raw).length>65536)fail();return validateOutcome(parseUniqueJson(raw,{maxChars:65536,maxDepth:16}));}
