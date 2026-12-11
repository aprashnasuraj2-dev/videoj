// Consumer-specific graph construction; arithmetic and receipts belong to the canonical Core.
import {createVerifier,replayReport,revisionDependencyClosure} from '../../../../packages/sutra-knowledge/index.js';

const fields=['months','a','setup','b','intro','renewal'];
const amount=v=>{
 if(typeof v!=='string'||!/^\d{1,10}(?:\.\d{1,2})?$/.test(v.trim()))throw Error('Enter a nonnegative amount with at most two decimal places.');
 const [whole,frac='']=v.trim().split('.');
 return (BigInt(whole)*100n+BigInt(frac.padEnd(2,'0'))).toString();
};
const months=(v,min)=>{
 if(typeof v!=='string'||!/^\d{1,3}$/.test(v.trim())||Number(v)<min||Number(v)>120)throw Error('Enter a whole month count between '+min+' and 120.');
 return Number(v);
};
const input=(id,value,basis)=>({id,kind:'input',value:String(value),dimension:[0,0,0],basis});
const derive=(id,op,...args)=>({id,kind:'derive',op,args});
const exact=(report,id)=>{
 const o=report.receipts.find(r=>r.id===id)?.outcome;
 if(o?.status!=='computed'||!/^(-?\d+)\/1$/.test(o.value))throw Error('CORE_RESULT_INVALID');
 return BigInt(o.value.split('/')[0]);
};
export function planGraph(p){
 if(!p||typeof p!=='object'||fields.some(k=>!Object.hasOwn(p,k)))throw Error('All comparison fields are required.');
 const horizon=months(p.months,1),intro=months(p.intro,0);
 const initialSource=horizon<=intro?'horizon':'introMonths';
 return JSON.stringify({schemaVersion:1,nodes:[
  input('horizon',horizon,'Caller-declared total months'),
  input('introMonths',intro,'Caller-declared promotional months'),
  input('zero',0,'Exact zero used for the selected period'),
  derive('initialMonths','add',initialSource,'zero'),
  {id:'promoBranch',kind:'constraint',op:horizon<=intro?'le':'gt',args:['horizon','introMonths']},
  input('aRate',amount(p.a),'Caller-declared Plan A monthly minor units'),
  input('aSetup',amount(p.setup),'Caller-declared Plan A setup minor units'),
  input('bRate',amount(p.b),'Caller-declared Plan B introductory monthly minor units'),
  input('bRenewal',amount(p.renewal),'Caller-declared Plan B renewal monthly minor units'),
  derive('renewalMonths','sub','horizon','initialMonths'),
  derive('aRecurring','mul','horizon','aRate'),
  derive('aTotal','add','aRecurring','aSetup'),
  derive('bInitial','mul','initialMonths','bRate'),
  derive('bLater','mul','renewalMonths','bRenewal'),
  derive('bTotal','add','bInitial','bLater'),
  derive('difference','sub','aTotal','bTotal')
 ]});
}
// One instance per consumer workspace. No imported receipt is ever trusted.
export function createDecisionWorkspace(){
 const verifier=createVerifier();
 let previous=null,busy=false;
 return Object.freeze({async compare(p){
  if(busy)throw Error('COMPARISON_BUSY');
  busy=true;
  try{
   const inputs=Object.freeze(Object.fromEntries(fields.map(k=>[k,p?.[k]])));
   const graphText=planGraph(inputs);
   const result=await verifier.evaluate(graphText);
   const a=exact(result.report,'aTotal'),b=exact(result.report,'bTotal'),difference=exact(result.report,'difference');
   if(result.report.receipts.find(r=>r.id==='promoBranch')?.outcome.status!=='constraint_satisfied')throw Error('CORE_BRANCH_INVALID');
   const record=Object.freeze({profile:'sutra-consumer-decision/v1',inputs,graphText,reportText:result.reportText,graphDigest:result.report.graphDigest,authority:'NONE'});
   const impact=previous?revisionDependencyClosure(previous.graphText,graphText):null;
   const parent=previous;
   previous=record;
   return Object.freeze({a,b,savings:difference<0n?-difference:difference,winner:difference===0n?'Tie':difference<0n?'A':'B',record,parent,impact,stats:result.stats});
  }finally{busy=false;}
 }});
}
// A neutral consumer can pass graphText and reportText to the public Core replay_graph operation.
// This convenience wrapper verifies the receipt and separately checks the displayed graph digest.
export async function replayDecision(record){
 if(!record||record.profile!=='sutra-consumer-decision/v1'||record.authority!=='NONE'||typeof record.graphText!=='string'||typeof record.reportText!=='string'||record.graphText.length>65536||record.reportText.length>262144)return false;
 try{
  if(planGraph(record.inputs)!==record.graphText)return false;
  if(!await replayReport(record.graphText,record.reportText))return false;
  return JSON.parse(record.reportText).graphDigest===record.graphDigest;
 }catch{return false;}
}
