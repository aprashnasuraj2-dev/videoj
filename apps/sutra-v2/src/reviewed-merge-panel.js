// Browser-owned portable merge overlay. Ordinary single-parent history and
// durable host storage are deliberately not mutated or silently downgraded.
import {createReviewedMergeHistory,openReviewedMergeHistory,REVIEW} from '../../../packages/sutra-knowledge/reviewed-merge-history.js';
import {sealInvestigationVersion} from '../../../packages/sutra-knowledge/investigation-revision.js';
import {casePin} from '../../../packages/sutra-knowledge/pinned-investigation.js';
const MAX=262144;
const fail=c=>{throw Error('MERGE_HISTORY_'+c);};
export function installReviewedMergePanel({parent,getState,work,status,download}){
 const node=(tag,id,txt)=>{const e=document.createElement(tag);if(id)e.id='review-merge-'+id;if(txt)e.textContent=txt;return e;};
 const panel=node('details','panel'),summary=node('summary',null,'Reviewed two-parent merge · portable history');
 const intro=node('p',null,'Use the exact currently reviewed investigation as the proposed new child of the selected target branch. Inspect both retained parents, then explicitly select each required object identity and provide a reason. This is a separate portable merge history; ordinary history, its host store and the current draft are not changed.');
 panel.append(summary,intro);
 function field(tag,id,label){const e=node(tag,id),l=node('label',null,label);l.htmlFor=e.id;panel.append(l,e);return e;}
 function button(id,label){const e=node('button',id,label);e.type='button';panel.append(e);return e;}
 const target=field('select','target','Target branch (primary parent)'),source=field('select','source','Source branch (secondary parent)');
 const prepare=button('prepare','Prepare exact merge preview');
 const report=node('pre','preview');report.setAttribute('aria-live','polite');panel.append(report);
 const choices=node('div','choices');panel.append(choices);
 const apply=button('apply','Commit explicitly reviewed portable merge');
 const result=node('pre','result');result.setAttribute('role','status');panel.append(result);
 const exportFile=button('export','Export two-parent history'),exportPin=button('export-pin','Export separate digest');
 const file=field('input','file','Saved reviewed merge history');file.type='file';file.accept='.json,application/json';
 const pin=field('input','pin','Separately retained merged history digest');pin.maxLength=71;pin.autocomplete='off';
 const load=button('import','Replay saved two-parent history'),clear=button('clear','Forget local merge overlay');
 panel.append(node('p',null,'Export or separately retain this overlay before forgetting it. Ordinary history exports do not include secondary parents.'));
 parent.append(panel);
 let overlay=null,preview=null,rows=[],branchKey='';
 function currentSource(){const {history}=getState();return overlay?{kind:'overlay',snapshot:overlay.snapshot(),branches:overlay.snapshot().view.primaryHistory.branches}:history?{kind:'primary',snapshot:history.snapshot(),branches:history.snapshot().view.branches}:null;}
 function selectedHead(s,name){return s?.branches.find(b=>b.name===name)?.head;}
 function samePreview(){const s=currentSource(),st=getState();return !!preview&&s?.kind===preview.kind&&s.snapshot.digest===preview.originPin&&st.current?.digest===preview.currentPin&&st.epoch===preview.epoch&&target.value===preview.args.targetBranch&&source.value===preview.args.sourceBranch;}
 function resetPreview(){preview=null;rows=[];choices.replaceChildren();report.textContent='';}
 function render(){
  const state=getState(),s=currentSource(),names=s?.branches.map(b=>b.name)??[];
  const key=JSON.stringify(s?.branches??[]);
  if(key!==branchKey){
   const priorTarget=target.value,priorSource=source.value;
   for(const e of [target,source]){e.replaceChildren();for(const name of names){const o=node('option',null,name);o.value=name;e.append(o);}}
   target.value=names.includes(priorTarget)?priorTarget:names.includes('main')?'main':names[0]??'';
   source.value=names.includes(priorSource)&&priorSource!==target.value?priorSource:names.find(n=>n!==target.value)??'';
   branchKey=key;
  }
  if(preview&&!samePreview())resetPreview();
  const ready=!!s&&!!state.current&&names.length>=2&&target.value!==source.value&&selectedHead(s,target.value)&&selectedHead(s,source.value);
  target.disabled=state.busy||!s;source.disabled=state.busy||!s;
  prepare.disabled=state.busy||!ready;
  for(const r of rows){r.choice.disabled=state.busy;r.reason.disabled=state.busy;}
  apply.disabled=state.busy||!samePreview()||rows.some(r=>!r.choice.value||!r.reason.value.trim());
  exportFile.disabled=state.busy||!overlay;exportPin.disabled=state.busy||!overlay;
  clear.disabled=state.busy||!overlay;file.disabled=state.busy||!!overlay;pin.disabled=state.busy||!!overlay;
  load.disabled=state.busy||!!overlay||!file.files?.length||!pin.value.trim();
  if(overlay){const v=overlay.snapshot();result.textContent=[v.view.primaryHistory.versions.length+' exact versions · '+v.view.merges.length+' reviewed merge(s)',...v.view.merges.map(m=>'Child '+m.childDigest+' | primary '+m.leftDigest+' | secondary '+m.rightDigest+' | '+m.conflicts.length+' conflicting object(s)'),v.view.qualification,'Overlay digest: '+v.digest].join('\n');}
  else result.textContent='No portable merge overlay retained.';
 }
 target.onchange=source.onchange=()=>{resetPreview();render();};file.onchange=pin.oninput=render;
 prepare.onclick=()=>work(async ticket=>{
  resetPreview();const s=currentSource(),st=getState();if(!s||!st.current)return;
  const targetBranch=target.value,sourceBranch=source.value,expectedTargetHead=selectedHead(s,targetBranch),expectedSourceHead=selectedHead(s,sourceBranch);
  if(!expectedTargetHead||!expectedSourceHead||targetBranch===sourceBranch)fail('BRANCH_HEAD');
  const h=overlay??await createReviewedMergeHistory(s.snapshot.historyText,s.snapshot.digest);
  // New primary-parent linkage is explicit in the preview; exact source,
  // proposals and annotations are retained from the current reviewed version.
  const raw=JSON.parse(st.current.versionText);
  const child=await sealInvestigationVersion({...raw,previousDigest:expectedTargetHead});
  const args={expectedHistoryPin:h.snapshot().digest,targetBranch,sourceBranch,expectedTargetHead,expectedSourceHead,versionText:child.versionText,versionPin:child.digest};
  const plan=await h.prepareMerge(args);
  if(getState().epoch!==ticket||getState().current?.digest!==st.current.digest||currentSource()?.snapshot.digest!==s.snapshot.digest||target.value!==targetBranch||source.value!==sourceBranch)return;
  preview={h,args,plan,originPin:s.snapshot.digest,kind:s.kind,currentPin:st.current.digest,epoch:ticket};
  report.textContent=['Common ancestor: '+plan.baseDigest,'Primary parent: '+plan.leftDigest,'Secondary parent: '+plan.rightDigest,'Proposed child: '+plan.childDigest,...plan.rows.map(r=>r.kind+' / '+r.id+' · '+r.classification+(r.requiresReview?' · explicit review required':'')),'No automatic selection or semantic adoption.'].join('\n');
  for(const [i,r] of plan.reviewRequired.entries()){
   const article=node('fieldset',null);const legend=node('legend',null,r.kind+' / '+r.id);article.append(legend);
   const details=node('pre',null,['Base: '+(r.baseIdentity??'absent'),'Primary: '+(r.leftIdentity??'absent'),'Secondary: '+(r.rightIdentity??'absent'),'Child: '+(r.childIdentity??'absent')].join('\n'));article.append(details);
   const choice=node('select','choice-'+i),label=node('label',null,'Select the exact child object identity');label.htmlFor=choice.id;
   const blank=node('option',null,'Choose explicitly');blank.value='';choice.append(blank);
   const available=[['BASE',r.baseIdentity],['LEFT',r.leftIdentity],['RIGHT',r.rightIdentity]].filter(([,identity])=>identity===r.childIdentity).map(([name])=>name);
   for(const name of available.length?available:['AUTHORED']){const o=node('option',null,name);o.value=name;choice.append(o);}
   const reason=node('textarea','reason-'+i),why=node('label',null,'Reason for retaining this child object');why.htmlFor=reason.id;reason.rows=2;reason.maxLength=512;
   article.append(label,choice,why,reason);choices.append(article);rows.push({r,choice,reason});choice.onchange=reason.oninput=render;
  }
  status('merge_preview_ready','Exact parent and child identities replayed. Explicitly review required selections before committing.');render();
 });
 apply.onclick=()=>work(async ticket=>{
  const p=preview;if(!p||!samePreview()||rows.some(x=>!x.choice.value||!x.reason.value.trim()))return;
  const selections=rows.map(({r,choice,reason})=>({kind:r.kind,id:r.id,choice:choice.value,childIdentity:r.childIdentity,reason:reason.value.trim()}));
  const {baseDigest,leftDigest,rightDigest,childDigest}=p.plan,reviewText=JSON.stringify({schema:REVIEW,baseDigest,leftDigest,rightDigest,childDigest,choices:selections}),reviewPin=await casePin(reviewText);
  if(!samePreview()||getState().epoch!==ticket)return;
  // Work on a fresh exact overlay so a late completion cannot mutate the
  // retained local overlay before the UI's epoch/identity fence is checked.
  const before=p.h.snapshot(),candidate=await openReviewedMergeHistory(before.historyText,before.digest);
  await candidate.appendReviewedMerge({...p.args,reviewText,reviewPin});
  if(!samePreview()||getState().epoch!==ticket)return;
  overlay=candidate;resetPreview();render();
  status('merge_ready','Explicitly reviewed two-parent history retained. Original ordinary history and draft unchanged; export the overlay and separate digest.');
 });
 exportFile.onclick=()=>{if(overlay&&!getState().busy)download(overlay.snapshot().historyText,'sutra-reviewed-merge-history.json','application/json');};
 exportPin.onclick=()=>{if(overlay&&!getState().busy)download(overlay.snapshot().digest+'\n','sutra-reviewed-merge-history.sha256','text/plain');};
 load.onclick=()=>work(async ticket=>{
  const f=file.files?.[0],expected=pin.value.trim();if(overlay||!f||f.size<1||f.size>MAX)fail('FILE_SIZE');
  const bytes=new Uint8Array(await f.arrayBuffer());if(bytes.length!==f.size)fail('FILE_SIZE');
  const h=await openReviewedMergeHistory(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes),expected);
  if(getState().epoch!==ticket||overlay||file.files?.[0]!==f||pin.value.trim()!==expected)return;
  overlay=h;file.value='';pin.value='';resetPreview();render();status('merge_ready','Exact portable two-parent history independently replayed locally; no draft or authority adopted.');
 });
 clear.onclick=()=>{if(!getState().busy){overlay=null;resetPreview();render();status('merge_cleared','Local merge overlay forgotten. Ordinary history, downloaded files and current draft unchanged.');}};
 render();return render;
}
