import './style.css';
import {arithmetic,comparePlans,display} from './local.mjs';
import {prepareBrowserInvestigation} from '../browser-investigation.js';
import {createBrowserByokAdapter} from '../../../../packages/sutra-inference/browser-byok.js';
const el=id=>document.getElementById(id);let active=null,seq=0;
const mode=()=>document.querySelector('input[name=mode]:checked').value;
const status=s=>{el('status').textContent=s;};const answer=s=>{el('answer').textContent=s;};
function setMode(){if(active)active.abort();el('key').value='';el('byok').hidden=mode()!=='byok';el('mode-note').textContent=mode()==='local'?'No inference or provider calls. Use arithmetic or the comparison form.':mode()==='byok'?'Your key is used only for the selected direct provider request.':'Uses the configured publisher route, if available; free capacity is limited.';}
el('modes').addEventListener('change',setMode);setMode();
function calculate(){try{const data=Object.fromEntries(new FormData(el('plans')));const r=comparePlans(data);el('comparison').textContent='A total: '+display(r.a)+'\nB total: '+display(r.b)+'\n'+(r.winner==='Tie'?'Equal cost.':'Plan '+r.winner+' saves '+display(r.savings))+'.';}catch(e){el('comparison').textContent=e.message;}}
el('plans').addEventListener('submit',e=>{e.preventDefault();calculate();});
el('example').addEventListener('click',()=>{document.querySelector('input[value=local]').checked=true;setMode();el('question').value='Compare two internet plans';calculate();el('compare').scrollIntoView({block:'start'});});
el('cancel').addEventListener('click',()=>active?.abort());
el('ask').addEventListener('submit',async e=>{e.preventDefault();if(active)return;const question=el('question').value.trim();if(!question){status('Enter a question.');return;}const selected=mode(),id=++seq,controller=new AbortController();active=controller;let adapter;let agents=0,tools=0;el('events').replaceChildren();el('counters').textContent='Agent starts: 0 · Tool starts: 0';el('submit').disabled=true;el('cancel').disabled=false;answer('');status('Request received.');try{
 if(selected==='local'){const value=arithmetic(question);if(value!==null){answer(value);status('Completed locally · 0 model calls');}else if(/\b(compare|plan|cost)\b/i.test(question)){calculate();answer('Use the editable comparison below.');status('Local comparison ready.');}else{answer('No-provider mode supports two-number arithmetic and structured plan comparisons. For open questions choose Public AI or BYOK.');status('Unsupported local question.');}return;}
 if(selected==='byok'){const baseUrl=el('base').value.trim(),model=el('model').value.trim(),apiKey=el('key').value;el('key').value='';if(!apiKey)throw Error('KEY_REQUIRED');adapter=createBrowserByokAdapter({baseUrl,model,apiKey,maxCalls:4});}
 status('Preparing the published planner and critic network…');const prepared=await prepareBrowserInvestigation({origin:location.origin,objective:question,signal:controller.signal,...(adapter?{modelAdapter:adapter}:{})});
 if(controller.signal.aborted)return;status('Running candidate investigation · '+prepared.preview.model);
 const result=await prepared.run({signal:controller.signal,onEvent:event=>{if(id!==seq||controller.signal.aborted)return;if(event.kind==='agent'&&event.phase==='start')agents++;if(event.kind==='tool'&&event.phase==='start')tools++;el('counters').textContent='Agent starts: '+agents+' · Tool starts: '+tools;if(el('events').children.length<100){const li=document.createElement('li');li.textContent=[event.phase,event.kind,event.agent,event.tool,event.status].filter(Boolean).join(' · ');el('events').append(li);}}});
 if(!controller.signal.aborted){answer(result.text??result.result?.text??'Run returned without a recognized answer. Inspect the runtime contract.');status('Run returned · candidate plan, not verified facts.');}
 }catch(err){if(!controller.signal.aborted){const code=typeof err?.code==='string'?err.code:typeof err?.message==='string'&&/^[A-Z_]{1,80}$/.test(err.message)?err.message:'RUN_FAILED';status('Unable to complete: '+code);answer('Try again after checking the selected provider, or explicitly choose No provider for local tools. No simulated answer was generated.');}}
 finally{adapter?.revoke();if(id===seq){if(controller.signal.aborted)status('Cancelled.');active=null;el('submit').disabled=false;el('cancel').disabled=true;}}});
calculate();
