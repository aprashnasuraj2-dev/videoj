// Bounded, duplicate-free JSON for local research checkpoints, which can be
// larger than the portable consent parser's intentionally small 256 KiB cap.
import {createHash} from 'node:crypto';
export const MAX_CHECKPOINT_BYTES=32*1024*1024;
const PIN=/^sha256:[0-9a-f]{64}$/;
const fail=code=>{throw Object.assign(Error('CHECKPOINT_'+code),{code:'CHECKPOINT_'+code});};
const digest=s=>'sha256:'+createHash('sha256').update(s).digest('hex');
export function parseCheckpointJson(text){
 if(typeof text!=='string'||text.length>MAX_CHECKPOINT_BYTES||Buffer.byteLength(text)>MAX_CHECKPOINT_BYTES||/[\ud800-\udfff]/u.test(text))fail('SIZE');
 let i=0,nodes=0;const white=()=>{while(i<text.length&&' \t\r\n'.includes(text[i]))i++;};
 const token=decode=>{
  if(text[i]!=='"')fail('JSON');const start=i++;
  while(i<text.length){const c=text[i++];if(c==='"'){if(!decode)return;try{return JSON.parse(text.slice(start,i));}catch{fail('JSON');}}if(c==='\\')i++;}
  fail('JSON');
 };
 const primitive=/(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/y;
 function value(depth){
  if(depth>40||++nodes>250000)fail('COMPLEXITY');white();const c=text[i];
  if(c==='{'){
   i++;white();const seen=new Set();if(text[i]==='}'){i++;return;}
   for(;;){white();const k=token(true);if(seen.has(k)||['__proto__','prototype','constructor'].includes(k))fail('KEY');seen.add(k);
    white();if(text[i++]!==':')fail('JSON');value(depth+1);white();const e=text[i++];if(e==='}')return;if(e!==',')fail('JSON');}
  }
  if(c==='['){i++;white();if(text[i]===']'){i++;return;}for(;;){value(depth+1);white();const e=text[i++];if(e===']')return;if(e!==',')fail('JSON');}}
  if(c==='"'){token(false);return;}
  primitive.lastIndex=i;const m=primitive.exec(text);if(!m||!Number.isFinite(Number(m[0]))&&!['true','false','null'].includes(m[0]))fail('JSON');i=primitive.lastIndex;
 }
 value(0);white();if(i!==text.length)fail('JSON');
 try{return JSON.parse(text);}catch{fail('JSON');}
}
export function decodeCheckpointEnvelope(text,expected){
 if(typeof expected!=='string'||!PIN.test(expected))fail('DIGEST');
 const e=parseCheckpointJson(text);
 if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).length!==3||!['schema','digest','payload'].every(k=>Object.hasOwn(e,k))||e.schema!=='sutra-checkpoint-envelope/v1'||e.digest!==expected||typeof e.payload!=='string'||digest(e.payload)!==expected)fail('DIGEST');
 const p=parseCheckpointJson(e.payload);
 if(!p||typeof p!=='object'||Array.isArray(p)||p.schema!=='sutra-autonomous-research-checkpoint/v1'||p.authority!=='NONE')fail('STATE');
 return p;
}
