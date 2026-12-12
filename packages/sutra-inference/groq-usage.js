import {plain,InferenceError} from './protocol.js';
const fail=code=>{throw new InferenceError(code);};
// Groq's official streaming client exposes the terminal usage in
// x_groq.usage. Project only the three standard integer token counters.
// Never silently prefer one conflicting report over another.
export function groqUsageChunk(raw){
 const native=raw?.x_groq?.usage;if(native==null)return raw;
 const keys=['prompt_tokens','completion_tokens','total_tokens'];
 if(!plain(native)||keys.some(k=>!Number.isSafeInteger(native[k])||native[k]<0||native[k]>1000000)||native.prompt_tokens+native.completion_tokens!==native.total_tokens)fail('USAGE_INCONSISTENT');
 if(raw.usage!=null&&(!plain(raw.usage)||keys.some(k=>raw.usage[k]!==native[k])))fail('USAGE_INCONSISTENT');
 return {...raw,usage:Object.fromEntries(keys.map(k=>[k,native[k]]))};
}
