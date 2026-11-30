// A view over the canonical v2 capsule implementation; no parallel proof engine.
import {createComputationalCapsule,verifyComputationalCapsule,createComputationalRevisionHost} from '../../../../packages/sutra-knowledge/proof-capsule.js';
const E=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
function button(text,fn){const e=E('button',text);e.type='button';e.onclick=fn;return e;}
function field(text,control){const l=E('label',text);l.className='eh-field';l.append(control);return l;}
function save(name,text){const url=URL.createObjectURL(new Blob([text],{type:'text/plain'}));const a=E('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function mountCapsuleView(parent,{snapshot,stage}){
 const section=E('details');section.className='eh-timeline';section.id='eh-computational-capsule';
 section.append(E('summary','Computational capsule · exact replay and revision'),E('p','Capsules contain caller-supplied graph or reviewed source bytes. This workbench edits exact graphs; reviewed history forks and corrections use the SDK and existing reviewed workspace. Review disclosure before sharing. Keep the digest independently; a digest provided by the sender is not authenticity.'));
 const pin=E('input');pin.type='text';pin.maxLength=71;
 const file=E('input');file.type='file';file.accept='.json,application/json';
 const status=E('p','No capsule retained.');status.id='eh-capsule-status';status.setAttribute('role','status');
 const details=E('div');details.id='eh-capsule-summary';
 const confirm=E('input');confirm.type='checkbox';
 const disclosure=E('input');disclosure.type='checkbox';
 let retained=null,verified=null,pending=null,busy=false,previewRevision=null;
 const host=createComputationalRevisionHost({currentPin:()=>retained?.expectedDigest??null,decide:()=>confirm.checked?'allow':'deny'});
 const render=()=>{
  details.replaceChildren();
  if(verified){details.append(E('h4',verified.state.kind+' · verified replay'),E('p','Digest: '+verified.capsuleDigest),E('p','Parent: '+(verified.parentDigest??'root')),E('p',verified.state.evidencePins.length+' evidence pins · '+verified.state.operations.length+' operations · '+verified.state.obligations.length+' unresolved obligations · '+verified.changes.length+' transitions'));}
  if(pending){const a=E('p','Preview only · '+(pending.impact.affected?.length??0)+' affected · '+(pending.impact.unaffected?.length??0)+' unaffected');details.append(a);const d=E('details');d.append(E('summary','Exact before and after results'),E('pre',JSON.stringify({before:pending.before,after:pending.after},null,2)));d.querySelector('pre').className='eh-quote';details.append(d);}
  sync();
 };
 function sync(){const current=snapshot();for(const e of [create,inspect,file,pin])e.disabled=busy;
  create.disabled=busy||current.busy||!current.current;fork.disabled=busy||!retained||verified?.state.kind!=='exact_graph';correct.disabled=busy||!retained||verified?.state.kind!=='exact_graph'||!current.current||current.busy;approve.disabled=busy||!pending||!confirm.checked;discard.disabled=busy||!pending;download.disabled=busy||!retained||!disclosure.checked;downloadPin.disabled=busy||!retained;use.disabled=busy||current.busy||!verified||verified.state.kind!=='exact_graph';confirm.disabled=busy||!pending;disclosure.disabled=busy||!retained;
 }
 function invalidate(){host.revoke();pending=null;previewRevision=null;confirm.checked=false;}
 async function work(fn){if(busy)return;busy=true;sync();try{await fn();}catch{status.textContent='Capsule operation refused. Retained parent unchanged.';}finally{busy=false;render();}}
 async function adopt(c){const r=await verifyComputationalCapsule(c.capsuleText,c.expectedDigest);if(r.status!=='VERIFIED')throw Error('CAPSULE_REPLAY');retained=c;verified=r;invalidate();disclosure.checked=false;}
 const create=button('Create from evaluated graph',()=>work(async()=>{const captured=snapshot().current;if(!captured)throw Error();const c=await createComputationalCapsule(JSON.stringify({kind:'exact_graph',graphText:captured.graphText}));if(snapshot().current!==captured)throw Error();await adopt(c);status.textContent='Root capsule created and replayed.';}));
 const inspect=button('Inspect and replay capsule file',()=>work(async()=>{const chosen=file.files?.[0],expected=pin.value.trim();if(!chosen||chosen.size<1||chosen.size>262144)throw Error();const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await chosen.arrayBuffer());const r=await verifyComputationalCapsule(text,expected);if(r.status!=='VERIFIED'){status.textContent='Import refused: '+r.reason;return;}await adopt({capsuleText:text,expectedDigest:expected,payloadDigest:r.payloadDigest});status.textContent='Imported capsule verified. Current proof draft unchanged.';}));
 const fork=button('Preview capsule fork',()=>work(async()=>{invalidate();pending=await host.preview(retained.capsuleText,retained.expectedDigest,JSON.stringify({kind:'fork'}));previewRevision=null;status.textContent='Fork preview ready. Parent unchanged.';}));
 const correct=button('Preview correction from evaluated graph',()=>work(async()=>{invalidate();const captured=snapshot().current;if(!captured)throw Error();pending=await host.preview(retained.capsuleText,retained.expectedDigest,JSON.stringify({kind:'correct',graphText:captured.graphText}));previewRevision=captured;if(snapshot().current!==captured){invalidate();throw Error();}status.textContent='Correction preview ready. Parent unchanged.';}));
 const approve=button('Approve and retain child capsule',()=>work(async()=>{if(!confirm.checked||!pending||(previewRevision&&snapshot().current!==previewRevision)){invalidate();throw Error();}const token=await host.approve(pending);if(!token)throw Error();await adopt(host.apply(token));status.textContent='Child retained after explicit approval. Original bytes remain verifiable.';}));
 const discard=button('Discard preview',()=>{invalidate();status.textContent='Preview discarded; parent unchanged.';render();});
 const download=button('Download capsule bytes',()=>{if(retained&&disclosure.checked)save('sutra-computational-capsule.json',retained.capsuleText);});
 const downloadPin=button('Download independent digest',()=>{if(retained)save('sutra-computational-capsule.sha256',retained.expectedDigest+'\n');});
 const use=button('Stage verified graph as draft',()=>{if(verified?.state.kind==='exact_graph'&&!busy){if(stage(verified.state.graphText)!==false)status.textContent='Verified declarations staged only; no permissions or current evaluation restored.';else status.textContent='Workbench busy; declarations unchanged.';}});
 confirm.onchange=sync;disclosure.onchange=sync;
 section.append(create,field('Capsule file',file),field('Independently retained digest',pin),inspect,details,fork,correct,field('I approve retaining the exact previewed child',confirm),approve,discard,field('I reviewed the exact retained capsule data and sharing rights',disclosure),download,downloadPin,use,status);parent.append(section);render();
 return Object.freeze({sync(){if(previewRevision&&snapshot().current!==previewRevision){invalidate();status.textContent='Proof changed; previous correction preview revoked.';render();}else sync();}});
}
