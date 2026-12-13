import {plain,InferenceError} from './protocol.js';
const fail=code=>{throw new InferenceError(code);};
const keys=['prompt_tokens','completion_tokens','total_tokens'];
const projectUsage=value=>{
 if(!plain(value)||keys.some(k=>!Number.isSafeInteger(value[k])||value[k]<0||value[k]>1000000)||value.prompt_tokens+value.completion_tokens!==value.total_tokens)fail('USAGE_INCONSISTENT');
 return Object.fromEntries(keys.map(k=>[k,value[k]]));
};
const sameUsage=(a,b)=>keys.every(k=>a?.[k]===b?.[k]);
// Groq can expose terminal usage both in x_groq.usage on the finish chunk and
// again in a final choices:[] usage chunk. Preserve the first observation and
// suppress only an identical, usage-only duplicate. Any conflicting counters
// or duplicate attached to model output remains a hard failure.
export function groqUsageChunk(raw,previousUsage=null){
 const native=raw?.x_groq?.usage,standard=raw?.usage;
 let usage=null;
 if(native!=null)usage=projectUsage(native);
 if(standard!=null){
  const projected=projectUsage(standard);
  if(usage&&!sameUsage(usage,projected))fail('USAGE_INCONSISTENT');
  usage??=projected;
 }
 if(previousUsage&&usage){
  if(!sameUsage(previousUsage,usage))fail('USAGE_INCONSISTENT');
  if(!Array.isArray(raw?.choices)||raw.choices.length!==0)fail('USAGE_INCONSISTENT');
  const {usage:_usage,...withoutUsage}=raw;
  return withoutUsage;
 }
 return usage?{...raw,usage}:raw;
}
