// Bounded native tool compatibility challenge. No private workspace, peer or source contact.
// Uses the existing deterministic Core and browser-owned adapter, never a mock fallback.
import {coreContract,executeCore} from '../../../packages/sutra-knowledge/public-core.js';
import {parseUniqueJson} from '../../../packages/sutra-consent/strict-json.js';
const enc=new TextEncoder();
const hashText=async text=>'sha256:'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
const hash=value=>hashText(JSON.stringify(value));
const fail=code=>{const e=Error(code);e.code=code;throw e;};
const check=signal=>{if(signal?.aborted)fail('CANCELLED');};
const toolName='read_synthetic_core';
export const SYNTHETIC_QUALIFICATION_TOOLS=Object.freeze([{type:'function',function:{name:toolName,description:'Compute the exact sum of two fresh synthetic local inputs. Inputs are intentionally not in the prompt; call this tool to read the result.',parameters:{type:'object',properties:{fixture:{type:'string',enum:['capacity']}},required:['fixture'],additionalProperties:false}}}]);
export const SYNTHETIC_QUALIFICATION_PROMPT=Object.freeze({role:'user',content:'Call read_synthetic_core with fixture capacity exactly once. You must use the returned value; it is not in this prompt. Do not guess. After the tool result, reply with only its exact value string.'});
export const MODEL_TOOL_QUALIFICATION=Object.freeze({profile:'sutra-browser-model-tool-probe/v1',maxCalls:2,maxOutputTokens:128,maxInputBytes:8192,disclosure:'Synthetic prompt, fixed read-only tool schema, local random synthetic inputs, exact result and tool transcript only. No workspace, source documents or peer data. Two requests may be billed.'});
export async function qualifyBrowserModelTool(adapter,{signal}={}){
 if(adapter?.mode!=='provider'||typeof adapter.chat!=='function'||adapter.limits?.maxCalls!==2||adapter.limits?.maxOutputTokens!==128||adapter.limits?.maxInputBytes!==8192)fail('QUALIFICATION_ADAPTER');
 const trace=[],started=performance.now();let attempted=0,toolDigest=null,reportPin=null,expected=null,syntheticInputs=null,stage='proposal';
 const request=async(messages,tools=[])=>{check(signal);const t=performance.now(),sequence=++attempted;
  try{const result=await adapter.chat({messages,tools,signal});check(signal);trace.push({sequence,stage,status:'response_received',elapsedMs:Math.round(performance.now()-t),reportedModel:result.reportedModel??null,usage:result.usage??null});return result;}
  catch(e){trace.push({sequence,stage,status:signal?.aborted?'cancelled':'failed',elapsedMs:Math.round(performance.now()-t),reportedModel:null,usage:null});throw e;}
 };
 try{
  const first=await request([SYNTHETIC_QUALIFICATION_PROMPT],SYNTHETIC_QUALIFICATION_TOOLS);
  if(first.toolCalls.length!==1||first.toolCalls[0].function.name!==toolName||!first.toolCalls[0].id||first.content.trim())fail('QUALIFICATION_PROPOSAL');
  let args;try{args=parseUniqueJson(first.toolCalls[0].function.arguments,{maxChars:1024,maxDepth:4});}catch{fail('QUALIFICATION_ARGUMENTS');}
  if(!args||typeof args!=='object'||Array.isArray(args)||Object.keys(args).length!==1||args.fixture!=='capacity')fail('QUALIFICATION_ARGUMENTS');
  stage='local_compute';const raw=crypto.getRandomValues(new Uint32Array(2)),a=1000+raw[0]%8000,b=1000+raw[1]%8000;
  const graphText=JSON.stringify({schemaVersion:1,nodes:[{id:'a',kind:'input',value:String(a),dimension:[0,0,0],basis:'Synthetic qualification input'},{id:'b',kind:'input',value:String(b),dimension:[0,0,0],basis:'Synthetic qualification input'},{id:'sum',kind:'derive',op:'add',args:['a','b']}]});
  const computed=await executeCore(JSON.stringify({profile:coreContract.profile,operation:'evaluate_graph',input:{graphText}}));check(signal);
  if(computed.status!=='completed'||computed.authority!=='NONE')fail('QUALIFICATION_CORE');
  expected=computed.result.report.receipts.find(r=>r.id==='sum')?.outcome.value;
  if(expected!==String(a+b)+'/1')fail('QUALIFICATION_CORE');
  if(typeof computed.result.reportText!=='string')fail('QUALIFICATION_CORE');reportPin=await hashText(computed.result.reportText);syntheticInputs=[String(a),String(b)];const result={fixture:'capacity',inputs:syntheticInputs,value:expected,reportPin,authority:'NONE'};toolDigest=await hash(result);check(signal);
  stage='dependent_answer';
  const second=await request([SYNTHETIC_QUALIFICATION_PROMPT,{role:'assistant',content:null,tool_calls:[first.toolCalls[0]]},{role:'tool',tool_call_id:first.toolCalls[0].id,content:JSON.stringify(result)}],SYNTHETIC_QUALIFICATION_TOOLS);
  if(second.toolCalls.length||second.content.trim()!==expected)fail('QUALIFICATION_DEPENDENCY');
  return Object.freeze({schema:MODEL_TOOL_QUALIFICATION.profile,status:'completed',attemptedCalls:attempted,trace,elapsedMs:Math.round(performance.now()-started),toolName,toolDigest,reportPin,syntheticInputs,expectedValue:expected,authority:'NONE',qualification:'Browser-observed protocol completion with local deterministic computation. Test instrumentation can inject model responses; this receipt alone cannot attest live provider identity, billing or empirical truth.'});
 }catch(e){const code=signal?.aborted?'CANCELLED':typeof e?.code==='string'&&/^[A-Z_]{1,80}$/.test(e.code)?e.code:'QUALIFICATION_REFUSED';const err=Error(code);err.code=code;err.receipt={schema:MODEL_TOOL_QUALIFICATION.profile,status:'refused',stage,attemptedCalls:attempted,trace,elapsedMs:Math.round(performance.now()-started),code,authority:'NONE',qualification:'No completed qualification or billing guarantee.'};throw err;}
}
