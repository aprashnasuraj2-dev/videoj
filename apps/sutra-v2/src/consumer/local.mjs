// Consumer grammar and display only; the canonical exact kernel evaluates expressions.
import {createVerifier} from '../../../../packages/sutra-knowledge/index.js';

export const display=v=>{const sign=v<0n?'-':'';const n=v<0n?-v:v;return sign+(n/100n)+'.'+String(n%100n).padStart(2,'0');};
const literal=v=>{const [whole,frac='']=v.split('.');return (BigInt(whole)*100n+BigInt(frac.padEnd(2,'0'))).toString()+'/100';};
const operators=Object.freeze({'+':'add','-':'sub','*':'mul','/':'div'});
export async function arithmetic(q){
 const m=/^\s*(\d{1,10}(?:\.\d{1,2})?)\s*([+*\-\/])\s*(\d{1,10}(?:\.\d{1,2})?)\s*$/.exec(q);
 if(!m)return null;
 const graph=JSON.stringify({schemaVersion:1,nodes:[
  {id:'left',kind:'input',value:literal(m[1]),dimension:[0,0,0],basis:'Caller-declared left operand'},
  {id:'right',kind:'input',value:literal(m[3]),dimension:[0,0,0],basis:'Caller-declared right operand'},
  {id:'result',kind:'derive',op:operators[m[2]],args:['left','right']}
 ]});
 const {report}=await createVerifier().evaluate(graph);
 const outcome=report.receipts.find(r=>r.id==='result')?.outcome;
 if(outcome?.reason==='DIVISION_BY_ZERO')throw Error('Division by zero is undefined.');
 if(outcome?.status!=='computed')throw Error('CORE_RESULT_INVALID');
 const [n,d]=outcome.value.split('/').map(BigInt);
 if(m[2]==='/')return d===1n?String(n):String(n)+' / '+String(d)+' (exact ratio)';
 if(n*100n%d===0n)return display(n*100n/d);
 return String(n)+' / '+String(d)+' (exact ratio)';
}
