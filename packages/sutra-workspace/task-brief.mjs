// Caller-authored task organization. No network, inference, storage or claims
// of factual verification. Export deliberately contains only the four fields.
import {parseUniqueJson} from '../sutra-runtime/strict-json.js';
const profile='sutra-task-brief/v1';
const fields=Object.freeze({goal:300,facts:150,constraints:220,outcome:220});
const fail=()=>{throw Error('TASK_BRIEF_INPUT');};
export function createTaskBrief(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==4||Object.keys(fields).some(k=>!Object.hasOwn(input,k)))fail();
 const values={};
 for(const [k,max] of Object.entries(fields)){const v=input[k];if(typeof v!=='string'||v.length>max||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v))fail();values[k]=v.trim();}
 if(!values.goal||!values.outcome)fail();
 return Object.freeze({profile,...values});
}
export function formatTaskBrief(input){
 const {profile:p,...fields}=input??{};if(p!==profile)fail();const b=createTaskBrief(fields);
 const text=['Goal: '+b.goal,b.facts&&'Caller-provided facts / assumptions: '+b.facts,b.constraints&&'Constraints: '+b.constraints,'Desired outcome: '+b.outcome].filter(Boolean).join('\n\n');
 if(text.length>1000)fail();return text;
}
export function parseTaskBrief(text){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>16384)fail();
 const v=parseUniqueJson(text,{maxChars:16384,maxDepth:4});if(!v||typeof v!=='object'||Array.isArray(v))fail();
 const {profile:p,...fields}=v;if(p!==profile)fail();return createTaskBrief(fields);
}
