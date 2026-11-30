// Local developer console; reuse the canonical Core, existing examples and graph compiler.
import {coreContract,executeCore} from '../../../packages/sutra-knowledge/public-core.js';
import {conversionGraph} from './event-horizon/local-computation.js';
import {supportFrontier} from './pivot-journey.js';
const request=(operation,input)=>JSON.stringify({profile:coreContract.profile,operation,input});
const educationGraph=()=>conversionGraph({kind:'length',value:'1500',from:'mm',to:'m'});
const artifact=(v,change)=>({profile:'sutra-portable-investigation/v2',domain:'engineering',title:'US battery additions research fixture',versionText:v.versionText,versionDigest:v.digest,qualification:'Bundled historical numerical transcription; not live acquisition or independent verification.',...(change?{change}:{})});
export async function buildCoreSample(operation){
 if(!Object.hasOwn(coreContract.operations,operation))throw Error('CORE_SAMPLE_OPERATION');
 if(operation==='evaluate_graph')return request(operation,{graphText:educationGraph()});
 if(operation==='plan_observations')return request(operation,{frontierText:supportFrontier(50)});
 if(operation==='replay_graph'){
  const graphText=educationGraph(),r=await executeCore(request('evaluate_graph',{graphText}));
  if(r.status!=='completed')throw Error('CORE_SAMPLE_COMPUTE');
  return request(operation,{graphText,reportText:r.result.reportText});
 }
 const extension=await import('../../../packages/sutra-knowledge/examples/core-extended-samples.mjs');
 if(extension.extendedOperations.includes(operation))return request(operation,await extension.extendedSample(operation));
 const {publicResearchVersion}=await import('../../../packages/sutra-knowledge/examples/public-research-journeys.mjs');
 const v=await publicResearchVersion('engineering',false),a=artifact(v);
 if(operation==='triage_reviewed'){
  const wire=JSON.parse(v.versionText);
  return request(operation,{contractText:wire.contractText,contractPin:wire.contractPin,batchText:wire.batchText});
 }
 if(operation==='preview_revision')return request(operation,{parent:a,child:artifact(await publicResearchVersion('engineering',true,v.digest),'Replace planning proxy with later reported additions.')});
 return request(operation,operation==='challenge_claim'?{artifact:a,maxScenarios:4}:{artifact:a});
}
const E=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
export function mountCoreExplorer(parent){
 const section=E('details');section.id='pivot-core-explorer';section.className='pivot-core-explorer';
 const select=E('select');select.id='pivot-core-operation';
 for(const [name,op] of Object.entries(coreContract.operations)){const option=E('option',op.family+' · '+name);option.value=name;select.append(option);}
 select.value='evaluate_graph';
 const label=(text,id)=>{const el=E('label',text);el.htmlFor=id;return el;};
 const scope=E('p'),schema=E('details'),schemaText=E('pre');schema.append(E('summary','Input and output schema'),schemaText);
 const input=E('textarea');input.id='pivot-core-request';input.rows=7;input.maxLength=coreContract.request.maxBytes;input.spellcheck=false;
 const output=E('textarea');output.id='pivot-core-response';output.rows=7;output.readOnly=true;output.spellcheck=false;
 const status=E('p','Choose an operation, load a sample or enter JSON, then explicitly execute.');status.id='pivot-core-status';status.setAttribute('role','status');
 const actions=E('div');actions.className='pivot-dev-links';
 const button=(id,text,fn)=>{const b=E('button',text);b.id=id;b.type='button';b.addEventListener('click',fn);actions.append(b);return b;};
 let busy=false;
 const sync=()=>{education.disabled=research.disabled=busy;select.disabled=busy;input.disabled=busy;load.disabled=busy;run.disabled=busy||!input.value;copy.disabled=busy||!output.value;};
 const clear=()=>{output.value='';sync();};
 const showContract=()=>{const op=coreContract.operations[select.value];scope.textContent=op.scope+' Execution: '+op.execution+'. Authority: '+op.authority+'.';schemaText.textContent=JSON.stringify({input:op.input,output:op.outputSchema},null,2);};
 const load=button('pivot-core-load','Load example',async()=>{busy=true;sync();clear();status.textContent='Preparing local example…';try{input.value=await buildCoreSample(select.value);status.textContent='Example request ready. Execute explicitly to obtain its result.';}catch{input.value='';status.textContent='Example preparation refused.';}finally{busy=false;sync();}});
 const run=button('pivot-core-run','Execute request',async()=>{busy=true;sync();clear();status.textContent='Executing local Core request…';try{
  const r=await executeCore(input.value),wire=JSON.stringify(r,null,2);
  if(new TextEncoder().encode(wire).length>262144){status.textContent='Core returned a result exceeding the console display limit. Use the SDK to consume it.';return;}
  output.value=wire;status.textContent=r.status==='completed'?'Completed '+r.operation+' · authority NONE. Completion does not establish source truth.':'Refused · '+r.code+' · authority NONE.';
 }catch{status.textContent='Console execution failed; no result asserted.';}finally{busy=false;sync();}});
 const referenceStatus=E('p','Choose a reference example to run the same Core locally.');referenceStatus.id='pivot-reference-result';referenceStatus.setAttribute('role','status');
 async function reference(kind){
  if(busy)return;busy=true;sync();clear();referenceStatus.textContent='Computing pinned reference…';
  try{
   if(kind==='education'){
    select.value='evaluate_graph';showContract();input.value=await buildCoreSample(select.value);const r=await executeCore(input.value);if(r.status!=='completed')throw Error('REFUSED');const value=r.result.report.receipts.find(x=>x.id==='converted_value').outcome.value;
    const replay=await executeCore(request('replay_graph',{graphText:educationGraph(),reportText:r.result.reportText}));if(replay.result!==true)throw Error('REPLAY');
    output.value=JSON.stringify(r,null,2);referenceStatus.textContent='Education · 1500 mm = '+value+' m (1.5 m). Exact replay matched. Synthetic unit example.';
   }else{
    select.value='preview_revision';showContract();input.value=await buildCoreSample(select.value);const r=await executeCore(input.value);if(r.status!=='completed')throw Error('REFUSED');
    const p=JSON.parse(input.value).input,old=await executeCore(request('replay_investigation',{artifact:p.parent})),next=await executeCore(request('replay_investigation',{artifact:p.child}));if(old.status!=='completed'||next.status!=='completed')throw Error('REPLAY');
    output.value=JSON.stringify({revision:r,original:old,revised:next},null,2);referenceStatus.textContent='Research · 15 GW planning proxy versus 10.4 GW reported additions, hypothetical 12 GW threshold. '+old.result.triage.state+' → '+next.result.triage.state+'. Both pinned versions replayed. Bundled historical transcription; not live research.';
   }
   status.textContent='Completed reference example · authority NONE.';
  }catch{referenceStatus.textContent='Reference refused; no result asserted.';output.value='';}finally{busy=false;sync();}
 }
 const education=button('pivot-reference-education','Run education example',()=>reference('education'));
 const research=button('pivot-reference-research','Run research example',()=>reference('research'));
 const copy=button('pivot-core-copy','Copy response',async()=>{try{await navigator.clipboard.writeText(output.value);status.textContent='Response copied.';}catch{output.focus();output.select();status.textContent='Response selected; copy manually.';}});
 select.addEventListener('change',()=>{input.value='';clear();showContract();status.textContent='Operation selected. Load a sample or enter JSON.';});
 input.addEventListener('input',()=>{clear();status.textContent='Request edited; execute explicitly.';});
 section.append(E('summary','Developer Studio · try the Core contract'),E('p','Execute bounded deterministic requests on this device. Examples are synthetic or bundled historical transcriptions, never live evidence. No model, credential, external action or workspace mutation is authorized.'),label('Operation','pivot-core-operation'),select,scope,schema,label('Request JSON','pivot-core-request'),input,actions,referenceStatus,label('Actual response JSON','pivot-core-response'),output,status);
 showContract();sync();parent.append(section);return section;
}
