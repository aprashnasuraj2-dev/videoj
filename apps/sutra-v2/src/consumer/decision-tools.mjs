// Read-only browser capability, isolated from credentials and arbitrary page state.
import {createLocalActionRegistry} from '../../../../packages/sutra-actions/index.js';
import {createDecisionWorkspace,planGraph} from './decision.mjs';
import {display} from './local.mjs';

const name='website_read_workspace'; // Existing portable runtime site-tool namespace.
const schema={type:'object',properties:{},required:[],additionalProperties:false};
const description='Read the exact comparison inputs explicitly approved by the visitor for this run and calculate both plan totals using the local SUTRA Core. No external retrieval, writes, other workspace state or credentials.';
const empty=args=>args!==null&&typeof args==='object'&&!Array.isArray(args)&&Reflect.ownKeys(args).length===0;
const check=signal=>{if(signal?.aborted)throw Error('CANCELLED');};
export function createDecisionSiteTools({approvedInputs,signal}={}){
 // Caller approval is a host responsibility. The model cannot supply or alter inputs.
 const keys=['months','a','setup','b','intro','renewal'];
 if(!approvedInputs||keys.some(k=>!Object.hasOwn(approvedInputs,k)))throw Error('DECISION_APPROVAL_REQUIRED');
 const inputs=Object.freeze(Object.fromEntries(keys.map(k=>[k,approvedInputs[k]])));
 planGraph(inputs); // fail before any inference if inputs are not admitted
 const workspace=createDecisionWorkspace();
 let observed=null,record=null,called=false;
 const registry=createLocalActionRegistry([{
  name,effect:'read_local',destination:'Approved consumer comparison in this tab',description,
  validate:empty,
  execute:async()=>{
   check(signal);
   const r=await workspace.compare(inputs);
   check(signal);
   record=r.record;
   return Object.freeze({profile:'sutra-grounded-decision/v1',inputs,planA:display(r.a),planB:display(r.b),winner:r.winner,savings:display(r.savings),graphDigest:r.record.graphDigest,authority:'NONE',qualification:'Exact totals over caller-declared inputs; no independent tariff verification. Same currency, no Plan B setup or additional charges.'});
  }
 }]);
 const siteTools=Object.freeze({
  async listTools(){check(signal);return [{name,description,inputSchema:structuredClone(schema)}];},
  async callTool(tool,args){
   check(signal);
   if(tool!==name||!empty(args))throw Error('DECISION_TOOL_REFUSED');
   if(called)throw Error('DECISION_ALREADY_READ');
   called=true;
   const proposal=registry.prepare(name,args);
   const result=await registry.execute(proposal.id);
   check(signal);
   observed=result;
   return JSON.stringify(result);
  }
 });
 return Object.freeze({siteTools,getResult:()=>observed,getRecord:()=>observed?record:null});
}
