// Private bearer stays in localStorage. No question, provider key, or answer is stored here.
const storageKey='sutra-background-review/v1';
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const terminal=new Set(['completed','incomplete']);
const labels={analyst:'Analyst',critic:'Critic',synthesis:'Final answer'};
const waits={PACE:'Waiting for the next work slot.',CAPACITY:'Waiting for available capacity.',PROVIDER:'Provider is cooling down.',DAILY:'Waiting for the daily allowance to reset.',CORRECTION:'The answer is being checked and corrected.'};
const fmt=n=>new Date(n).toLocaleString(undefined,{dateStyle:'short',timeStyle:'short'});
const errText={REVIEW_DISABLED:'Background review is not available on this deployment.',REVIEW_EXISTS:'A review already exists for this connection. Open it in the browser that started it or wait for it to expire.',REVIEW_DAILY_LIMIT:'This connection has used its background-review slots today.',REVIEW_INPUT:'Use a qualitative recommendation question (10–1,000 characters). Do not include secrets.',REVIEW_NOT_FOUND:'This review has expired or was deleted.'};
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
export function mountDurableReview(document,fetchImpl=fetch,storage=localStorage){
 const by=id=>document.getElementById(id);
 const panel=by('background-review'),start=by('background-review-start'),drop=by('background-review-delete'),status=by('background-review-status'),result=by('background-review-result'),steps=by('background-review-steps');
 if(!panel||!start||!drop||!status||!result||!steps)return;
 let timer=null,busy=false,state=null;
 try{const raw=JSON.parse(storage.getItem(storageKey)??'null');if(hex(raw?.token)&&(!raw.handle||hex(raw.handle)))state=raw;}catch{}
 const save=s=>{if(s)storage.setItem(storageKey,JSON.stringify(s));else storage.removeItem(storageKey);state=s;};
 const show=(message)=>{status.textContent=message;};
 const render=r=>{
  steps.replaceChildren(...['analyst','critic','synthesis'].map(role=>{const li=document.createElement('li');li.textContent=labels[role]+': '+(r.completed?.includes(role)?'complete':r.stage===role?r.state==='working'?'working':r.state==='queued'?'queued':'incomplete':'waiting');return li;}));
  result.textContent=r.state==='completed'?r.answer:'';
  if(r.state==='completed')show('Completed with both reviews. No external sources verified.');
  else if(r.state==='incomplete')show('The review could not be verified before its limits were reached. No partial answer was shown.');
  else show((r.state==='working'?'Review in progress.':'Review saved. '+(waits[r.reason]??'The next step will start automatically.'))+(r.nextAt>Date.now()&&r.state==='queued'?' Next check: '+fmt(r.nextAt)+'.':'')+' You can close this tab.');
  drop.disabled=false;
 };
 const send=async(action,body)=>{
  const r=await fetchImpl('/api/reviews/'+action,{method:'POST',cache:'no-store',redirect:'error',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
  let b;try{b=await r.json();}catch{b={};}
  if(!r.ok)throw Object.assign(Error('BACKGROUND_REVIEW'),{code:r.status===404?'REVIEW_NOT_FOUND':b.error?.code,status:r.status});
  return b;
 };
 const poll=async()=>{
  if(busy||!state?.handle||!panel.open||document.hidden)return;
  busy=true;
  try{
   const r=await send('status',state);render(r);
   if(!terminal.has(r.state))timer=setTimeout(poll,Math.min(45000,Math.max(7000,(r.nextAt??Date.now()+10000)-Date.now())));
  }catch(e){
   if(e.code==='REVIEW_NOT_FOUND'){try{save(null);}catch{}show(errText.REVIEW_NOT_FOUND);drop.disabled=true;start.disabled=false;result.textContent='';}
   else{show('Could not refresh right now. The saved review was not restarted.');timer=setTimeout(poll,45000);}
  }finally{busy=false;}
 };
 const wake=()=>{clearTimeout(timer);if(panel.open&&!document.hidden)void poll();};
 panel.addEventListener('toggle',wake);document.addEventListener('visibilitychange',wake);
 start.disabled=!!state?.handle;drop.disabled=!state?.handle;
 start.addEventListener('click',async()=>{
  if(busy||state?.handle)return;
  const q=by('question').value.trim();
  if(q.length<10){show('Enter your question in the main box first.');return;}
  if(!by('background-review-consent').checked){show('Confirm that you want the task and its reviews saved temporarily.');return;}
  busy=true;start.disabled=true;
  try{
   if(!state)save({token:token()});
   const pending=state;
   show('Starting the background review…');
   const r=await send('start',{question:q,token:pending.token});
   save({token:pending.token,handle:r.handle});render(r);
   if(!terminal.has(r.state))timer=setTimeout(poll,7000);
  }catch(e){show(errText[e.code]??'Could not confirm the start. Retry with the same question; it will not start two jobs.');start.disabled=false;}
  finally{busy=false;}
 });
 drop.addEventListener('click',async()=>{
  if(busy||!state?.handle)return;
  busy=true;clearTimeout(timer);
  try{await send('delete',state);save(null);steps.replaceChildren();result.textContent='';show('Review deleted. No further steps will run.');drop.disabled=true;start.disabled=false;}
  catch(e){if(e.code==='REVIEW_NOT_FOUND'){try{save(null);}catch{}start.disabled=false;drop.disabled=true;steps.replaceChildren();result.textContent='';show(errText.REVIEW_NOT_FOUND);}else show('Could not confirm deletion. Try again.');}
  finally{busy=false;}
 });
 if(state?.handle){panel.open=true;wake();}
}
