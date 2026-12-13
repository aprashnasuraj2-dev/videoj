import {failureExplanation} from './failure-explanation.mjs';
import {createByokAccounts,providers} from '../../../../packages/sutra-inference/byok-accounts.js';
import {beginAccountConnection,finishAccountConnection} from '../../../../packages/sutra-inference/account-connect.js';
import {catalogView,catalogModelLabel} from './catalog-view.mjs';
export function mountConnections({onConnected,onBusy=()=>false,requestApproval}={}){
 const $=id=>document.getElementById(id),accounts=createByokAccounts();
 let busy=false;
 const report=t=>$('account-status').textContent=t;
 const options=(el,rows,empty)=>{el.replaceChildren(new Option(empty,''),...rows.map(([v,t])=>new Option(t,v)));};
 const active=()=>accounts.list().find(a=>a.id===$('account-select').value);
 const error=e=>{const failure=failureExplanation(e,'byok');report('Connection action stopped: '+failure.code+'. '+failure.message);};
 const guard=async fn=>{if(busy||onBusy())return;busy=true;try{await fn();}catch(e){error(e);}finally{busy=false;}};
 const renderCatalog=()=>{
  const a=active(),el=$('discovered-model'),prior=el.value,view=catalogView(a?.catalog,{query:$('catalog-search').value,filter:$('catalog-filter').value});
  options(el,view.rows.map(m=>[m.id,catalogModelLabel(m,{fresh:view.fresh})]),'Choose a model');if(view.rows.some(m=>m.id===prior))el.value=prior;
  $('catalog-summary').textContent=view.summary;
  $('catalog-selection').textContent=catalogModelLabel(view.rows.find(m=>m.id===el.value),{fresh:view.fresh});
 };
 const render=(id=$('account-select').value)=>{
  const rows=accounts.list();options($('account-select'),rows.map(a=>[a.id,a.label+' · '+a.id]),'No account');if(rows.some(a=>a.id===id))$('account-select').value=id;
  const a=active();$('account-model').value=a?.model??'';$('local-rpm').value=String(a?.localQuota.requestsPerMinute??60);$('local-output-minute').value=String(a?.localQuota.outputTokensPerMinute??32768);$('set-local-rpm').disabled=!a;
  for(const role of ['analyst','critic']){const el=$(role+'-route'),prior=el.value;const choices=rows.flatMap(a=>a.approvedModels.map(m=>[JSON.stringify({id:a.id,model:m}),a.label+' / '+m]));options(el,choices,'Use default route');if(choices.some(([v])=>v===prior))el.value=prior;}
  renderCatalog();
  $('model-pool').replaceChildren(...(a?.catalog?.models??[]).map(m=>new Option(m.id,m.id,false,a.approvedModels.includes(m.id))));$('approve-model-pool').disabled=!a?.catalog;$('suggest-model-pool').disabled=!a?.catalog;$('quality-preference').value=String(a?.quality??.5);$('set-quality').disabled=!a?.model;$('probe-model').disabled=!a?.model;
  $('discover-models').disabled=!a||a.provider==='custom';$('disconnect-account').disabled=!a;$('select-account-model').disabled=!a;
  $('revoke-hosted').hidden=!a?.canRevokeHosted;$('revoke-hosted').disabled=!a?.canRevokeHosted;
  $('manage-account').hidden=!a?.manage;if(a?.manage)$('manage-account').href=a.manage;else $('manage-account').removeAttribute('href');
  $('account-usage').dataset.observation=a?JSON.stringify({profile:'sutra-account-observation/v1',provider:a.provider,model:a.model,reportedModel:a.reportedModel,toolEvidence:a.toolEvidence,usage:a.accountUsage}):'';
  $('account-usage').textContent=a?'Health: '+a.health+' · model reservations '+a.attempts+' · transport attempts '+a.dispatched+' · completed '+a.successes+' · failed '+a.failures+' · cancelled '+a.cancelledAfterDispatch+(a.latencyMs===null?'':' · last latency '+a.latencyMs+' ms')+(a.usage?' · last reported tokens '+a.usage.totalTokens:' · usage not reported')+(a.reportedModel?' · reported model '+a.reportedModel:'')+' · local rolling-minute reservations '+a.localQuota.reservedRequests+'/'+a.localQuota.requestsPerMinute+' · local output reservations '+a.localQuota.reservedOutputTokens+'/'+a.localQuota.outputTokensPerMinute+' per minute · account transport attempts '+a.accountUsage.dispatched+' · reported tokens '+a.accountUsage.totalTokens+' across '+a.accountUsage.reportedCalls+' calls · missing usage '+a.accountUsage.missingUsage+' · unresolved outcomes '+a.accountUsage.unknownOutcome+' · recent route samples '+a.recentSamples+' (15 min) · approved pool '+a.approvedModels.length+' · native tool probe '+(a.toolEvidence==='stale'?'stale (historical only)':a.toolEvidence==='passed'?'passed':a.toolEvidence==='failed'?'not passed':'not run')+(a.toolProbeAt!==null?' at '+new Date(a.toolProbeAt).toISOString():'')+(a.toolResponseObservedAt!==null?' · tool-call response observed':'')+(a.lastCompletedAt!==null?' · last completed at '+new Date(a.lastCompletedAt).toISOString():''):'';
 };
 for(const [id,p] of Object.entries(providers))$('provider').append(new Option(p.label,id));$('provider').value='custom';
 const providerChanged=()=>{const p=providers[$('provider').value];$('base').value=p.base??'';$('base').readOnly=!!p.base;$('key').value='';};
 $('provider').addEventListener('change',providerChanged);
 $('account-select').addEventListener('change',()=>render());
 $('catalog-search').addEventListener('input',renderCatalog);$('catalog-filter').addEventListener('change',renderCatalog);
 $('discovered-model').addEventListener('change',()=>{if($('discovered-model').value)$('account-model').value=$('discovered-model').value;renderCatalog();});
 $('add-account').addEventListener('click',()=>guard(async()=>{
  const key=$('key').value;$('key').value='';
  const a=accounts.add({provider:$('provider').value,baseUrl:$('base').value.trim(),model:$('model').value.trim(),apiKey:key,approved:true,stream:$('account-stream').checked});render(a.id);report('Account added locally. Discover models or enter an exact model ID. Inference access is not yet verified.');
 }));
 $('discover-models').addEventListener('click',()=>guard(async()=>{
  const a=active();if(!a)return;report('Discovering account model metadata…');let r;try{r=await accounts.discover(a.id);}finally{render(a.id);}report(r.catalog.models.length+' models listed'+(r.catalog.complete?'':' (partial catalog)')+' · '+r.catalog.pages+' page(s) · '+(r.catalog.scope==='account-filtered'?'account-filtered':'provider listing')+'. Listing is not proof of inference access or free pricing.');
 }));
 $('select-account-model').addEventListener('click',()=>guard(async()=>{const a=active();if(!a)return;accounts.select(a.id,$('account-model').value.trim());render(a.id);report('Model selected; successful inference has not yet been verified.');}));
 $('suggest-model-pool').addEventListener('click',()=>guard(async()=>{const a=active();if(!a)return;const models=accounts.suggestPool(a.id,{allowPaid:$('allow-paid').checked,maxOutputTokens:Number($('run-max-output').value)});if(!models.length){report('No compatible candidates under the current price and output limits. Refresh the catalog or review the account settings.');return;}for(const option of $('model-pool').options)option.selected=models.includes(option.value);report('Suggested '+models.length+' models: '+models.join(', ')+'. Review the selection and approve the pool. No inference or new authorization yet.');}));
 $('approve-model-pool').addEventListener('click',()=>guard(async()=>{const a=active();if(!a)return;accounts.approvePool(a.id,[...$('model-pool').selectedOptions].map(x=>x.value));render(a.id);report('Approved model pool saved. Automatic routing chooses within this pool; explicit local role routes and optional initial fallback are selected before each run.');}));
 $('set-local-rpm').addEventListener('click',()=>guard(async()=>{const a=active();if(!a)return;accounts.setLocalQuota(a.id,Number($('local-rpm').value),Number($('local-output-minute').value));render(a.id);report('Local request limit saved. It applies to this in-memory account, including capability tests. Provider quotas may differ.');}));
 $('set-quality').addEventListener('click',()=>guard(async()=>{const a=active();if(!a)return;accounts.setQuality(a.id,a.model,Number($('quality-preference').value));render(a.id);report('User preference saved. No benchmark claim.');}));
 $('probe-model').addEventListener('click',()=>guard(async()=>{const a=active();if(!a)return;if(!confirm('Run one synthetic native-tool capability test on '+a.label+' / '+a.model+'? Your provider may charge for this request.'))return;report('Testing selected model…');const result=await accounts.probe(a.id,{approved:true,allowPaid:$('allow-paid').checked});render(a.id);report(result.probe==='tool-call-verified'?'Native tool call verified by this test.':'Model answered but did not pass the native-tool test.');}));
 $('disconnect-account').addEventListener('click',()=>{if(onBusy())return;const a=active();if(!a)return;accounts.disconnect(a.id);render('');report('Disconnected locally. Revoke the issued key at the provider if required.');});
 $('revoke-hosted').addEventListener('click',()=>guard(async()=>{const a=active();if(!a?.canRevokeHosted)return;if(!confirm('Revoke this issued Otari key at the provider and disconnect it locally? This affects only the selected issued key.'))return;
  try{await accounts.revokeHosted(a.id,{approved:true});render('');report('Otari acknowledged revocation; disconnected locally.');}catch{render('');report('Provider revocation unconfirmed; disconnected locally. Verify in your Otari key dashboard.');}
 }));
 for(const provider of ['otari','openrouter'])$('connect-'+provider).addEventListener('click',()=>guard(async()=>{
  if(!isSecureContext||top!==self)throw Error('CONNECT_SECURE_CONTEXT');
  if(accounts.list().length&&!confirm('Provider sign-in reloads this tab and clears existing in-memory accounts. Continue?'))return;
  const url=await beginAccountConnection({provider,href:location.href,storage:sessionStorage});location.assign(url);
 }));
 render();
 const finish=()=>guard(async()=>{
  const r=await finishAccountConnection({href:location.href,storage:sessionStorage,restore:path=>history.replaceState(null,'',path)});
  if(!r)return;const a=accounts.add({...r,approved:true,stream:true});onConnected?.();render(a.id);report('Provider connection authorized. Discover models to select an available model; no inference has run.');
 });
 return Object.freeze({finish,refresh:()=>render(),preview(){const a=active();return {account:a?{provider:a.provider,model:a.model}:null,strategy:$('route-strategy').value,roleOverrides:['analyst','critic'].filter(role=>$(role+'-route').value).map(role=>({role,label:$(role+'-route').selectedOptions[0]?.textContent??'Configured'})),fallback:$('allow-fallback').checked,allowPaid:$('allow-paid').checked,maxCalls:Number($('run-max-calls').value),maxOutput:Number($('run-max-output').value),busy};},comparisonRoute(){if(busy)throw Error('CONNECTION_BUSY');const a=active();if(!a)throw Error('KEY_REQUIRED');const overrides=['analyst','critic'].filter(role=>$(role+'-route').value);if($('route-strategy').value!=='manual'||overrides.length||$('allow-fallback').checked)throw Error('COMPARISON_ROUTE_NOT_FIXED');if(typeof a.model!=='string'||!a.model)throw Error('MODEL_REQUIRED');return Object.freeze({routeRef:'byok:'+a.id+':'+a.provider+':'+a.model,provider:a.provider,model:a.model,accountId:a.id});},async adapterForRun({onAttempt,signal,localComposition=null,composedPeer=null}={}){
  if(busy)throw Error('CONNECTION_BUSY');
  const a=active();if(!a)throw Error('KEY_REQUIRED');
  const roleRoutes={};for(const role of ['analyst','critic']){const value=$(role+'-route').value;if(value)roleRoutes[role]=JSON.parse(value);}
  const strategy=$('route-strategy').value;
  if(localComposition&&(strategy!=='manual'||Object.keys(roleRoutes).length||$('allow-fallback').checked))throw Error('STUDIO_ROUTE_COMBINATION');
  const adapter=accounts.createRunAdapter({strategy,id:a.id,allowPaid:$('allow-paid').checked,allowFallback:$('allow-fallback').checked,roleRoutes,maxCalls:Number($('run-max-calls').value),maxOutputTokens:Number($('run-max-output').value),onAttempt});
  const p=adapter.routePlan;const describe=r=>r.provider+' / '+r.model+' ('+r.id+')\nDestination: '+r.endpoint;
  const additional=Object.entries(p.roles).map(([role,r])=>role+': '+describe(r));if(p.fallback)additional.push('Initial quota fallback: '+describe(p.fallback));if(p.modelFallback)additional.push('Initial unavailable model fallback: '+describe(p.modelFallback));
  try{
   if(signal?.aborted)throw Error('CANCELLED');
   if(localComposition||additional.length||strategy!=='manual'||p.primary.provider==='custom'){
    if(typeof requestApproval!=='function'||await requestApproval({title:'Approve model routes for this task',lines:[...(localComposition?['Local unpublished '+localComposition.source+' network: '+localComposition.name+' · roles '+localComposition.roles.join(', ')+'\nExact graph SHA-256: '+localComposition.digests.definition+'\nReviewed agent instructions and task content will be sent to this provider. '+(composedPeer?'Selected external leaf: '+composedPeer.front+' @ '+composedPeer.origin+' / '+composedPeer.name+'\nPeer graph SHA-256: '+composedPeer.digests.definition+'\nSeparate contact approvals still required; external public instructions and delegated task text will reach this same provider. No site or MCP tools.':'No external tools.')]:[]),'Default: '+describe(p.primary),...additional,'Task context may reach each listed provider. Charges may apply. Maximum attempted calls: '+$('run-max-calls').value+'; output token ceiling per request: '+$('run-max-output').value+'. Not a currency spending guarantee.'],signal})!=='allow')throw Error('ROUTE_APPROVAL_DENIED');
   }
   if(signal?.aborted)throw Error('CANCELLED');const fixed=adapter.routingMode===undefined?Object.freeze({...adapter,routeRef:'byok:'+p.primary.id+':'+p.primary.provider+':'+p.primary.model}):adapter;return fixed;
  }catch(e){adapter.revoke();throw e;}
 }});
}
