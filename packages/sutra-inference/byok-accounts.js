// In-memory visitor account registry. The publisher admission policy is deliberately
// not imported. Metadata is never proof of successful inference or zero pricing.
import {discoverProviderCatalog} from './provider-catalog.js';
import {createBrowserByokAdapter,inspectBrowserModelConfig} from './browser-byok.js';
import {createAnthropicByokAdapter} from './anthropic-byok.js';
import {revokeHostedOtariKey} from './account-connect.js';
import {createVisitorQuota} from './visitor-quota.js';
import {createVisitorUsage} from './visitor-usage.js';
export const providers=Object.freeze({
 otari:Object.freeze({label:'Otari',base:'https://api.otari.ai/api/v1',manage:'https://otari.ai/dashboard#/keys'}),
 otari_eu:Object.freeze({label:'Otari EU',base:'https://eu.api.otari.ai/api/v1',manage:'https://otari.ai/dashboard#/keys'}),
 openrouter:Object.freeze({label:'OpenRouter',base:'https://openrouter.ai/api/v1',manage:'https://openrouter.ai/keys'}),
 openai:Object.freeze({label:'OpenAI',base:'https://api.openai.com/v1'}),
 anthropic:Object.freeze({label:'Anthropic Claude (native JSON/SSE)',base:'https://api.anthropic.com/v1'}),
 gemini:Object.freeze({label:'Gemini',base:'https://generativelanguage.googleapis.com/v1beta/openai'}),
 groq:Object.freeze({label:'Groq',base:'https://api.groq.com/openai/v1'}),
 nvidia:Object.freeze({label:'NVIDIA',base:'https://integrate.api.nvidia.com/v1'}),
 cerebras:Object.freeze({label:'Cerebras',base:'https://api.cerebras.ai/v1'}),
 custom:Object.freeze({label:'Custom OpenAI-compatible'})
});
const modelOk=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/.test(v)&&v!=='mock-1';
const fail=code=>{throw Error(code);};
const catalogCandidate=r=>!!r&&modelOk(r.id)&&!r.duplicate&&!['openrouter/free','openrouter/auto'].includes(r.id)&&r.chatHint!=='not-listed'&&r.toolsHint!=='not-listed';
// Local observations are time-limited, not provider guarantees. Keep a bounded
// sample, shrink low-count reliability toward neutral, and never clear an
// account authorization failure simply because time has elapsed.
export const ROUTE_EVIDENCE_TTL_MS=900000;
const fresh=(at,now)=>Number.isSafeInteger(at)&&at>=0&&at<=now&&now-at<ROUTE_EVIDENCE_TTL_MS;
function recentEvidence(s,now){
 const rows=s.recent.filter(r=>fresh(r.at,now)),ok=rows.filter(r=>r.ok),latencies=ok.map(r=>r.latencyMs).sort((a,b)=>a-b);
 const median=latencies.length?latencies[Math.floor((latencies.length-1)/2)]:null;
 return {recentSamples:rows.length,recentSuccesses:ok.length,reliability:(ok.length+2)/(rows.length+4),speed:median===null?.5:1/(1+median/2000),recentLatencyMs:median,toolEvidence:s.toolProbeAt===null?'not-run':!fresh(s.toolProbeAt,now)?'stale':s.toolsVerified?'passed':'failed'};
}
const strategies=new Set(['manual','balanced','fast','reliable','quality','economic']);
export function rankByok(candidates,{strategy='balanced',allowPaid=true,now=Date.now()}={}){
 if(!strategies.has(strategy))fail('ROUTING_POLICY');
 const weights={balanced:[.5,.3,.2],fast:[.2,.7,.1],reliable:[.8,.1,.1],quality:[.2,.1,.7],economic:[.5,.3,.2],manual:[.5,.3,.2]}[strategy];
 return candidates.filter(c=>c.approved===true&&modelOk(c.model)&&c.health!=='disabled'&&!(c.cooldownUntil>now)&&(allowPaid||c.priceHint==='explicit-zero-components')&&c.toolsHint!=='not-listed'&&c.chatHint!=='not-listed')
 .map(c=>({...c,score:weights[0]*(c.reliability??.5)+weights[1]*(c.speed??.5)+weights[2]*(c.quality??.5)+(strategy==='economic'&&c.priceHint==='explicit-zero-components'?.3:0)}))
 .sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)||a.model.localeCompare(b.model));
}
export function createByokAccounts({fetchImpl=fetch,clock=Date.now}={}){
 const entries=new Map();let next=0;
 const get=id=>{const a=entries.get(id);if(!a)fail('ACCOUNT_REQUIRED');return a;};
 const stats=(a,model)=>{let s=a.observed.get(model);if(!s){s={health:'unknown',attempts:0,dispatched:0,successes:0,failures:0,cancelledAfterDispatch:0,latencyMs:null,usage:null,cooldownUntil:0,reportedModel:null,toolsVerified:false,toolProbeAt:null,toolResponseObservedAt:null,lastCompletedAt:null,recent:[],quality:.5};a.observed.set(model,s);}return s;};
 const snapshot=(a,model=a.model)=>{const {recent,...s}=stats(a,model);return ({id:a.id,provider:a.provider,label:providers[a.provider].label,base:a.base,model,stream:a.stream,manage:providers[a.provider].manage??null,approved:a.approved,catalog:a.catalog,approvedModels:[...a.pool],localQuota:a.quota.snapshot(),accountUsage:a.usage.snapshot(),canRevokeHosted:a.connectionSource==='hosted'&&['otari','otari_eu'].includes(a.provider),...s,health:a.disabled?'disabled':s.health,cooldownUntil:Math.max(s.cooldownUntil,a.cooldownUntil),...recentEvidence({...s,recent},clock())});};
 const catalogRow=(a,model,now=clock())=>a.catalog?.expiresAt>now&&a.catalog.observedAt<=now?a.catalog.models.find(m=>m.id===model):null;
 const eligible=(a,model)=>{const now=clock(),row=catalogRow(a,model,now),s=stats(a,model),e=recentEvidence(s,now);return {id:a.id,model,approved:a.approved&&a.pool.has(model),health:a.disabled?'disabled':s.health,cooldownUntil:Math.max(s.cooldownUntil,a.cooldownUntil),priceHint:row?.priceHint,toolsHint:e.toolEvidence==='passed'?'verified':row?.toolsHint,chatHint:row?.duplicate?'not-listed':row?.chatHint,outputLimit:row?.outputLimit,localQuota:a.quota.snapshot(),reliability:e.reliability,speed:e.speed,quality:s.quality};};
 const canReserve=(row,limit)=>row.localQuota.remaining>0&&row.localQuota.remainingOutputTokens>=limit&&(!row.outputLimit||row.outputLimit>=limit);
 const checkOutput=(a,model,limit)=>{const row=catalogRow(a,model);if(row?.outputLimit&&limit>row.outputLimit)fail('MODEL_OUTPUT_LIMIT');};
 const observe=(s,ok,at,latencyMs=null)=>{s.recent.push({ok,at,latencyMs});if(s.recent.length>16)s.recent.shift();};
 const registry={
  list:()=>[...entries.values()].map(a=>snapshot(a)),
  add({provider,apiKey,baseUrl,model='',approved=false,stream=false,connectionSource='manual'}){
   if(!['manual','hosted'].includes(connectionSource)||connectionSource==='hosted'&&!['otari','otari_eu','openrouter'].includes(provider)||!Object.hasOwn(providers,provider)||typeof apiKey!=='string'||!apiKey||apiKey.length>4096||/[\x00-\x20\x7f]/.test(apiKey)||approved!==true||entries.size>=8)fail('ACCOUNT_CONFIG');
   const base=provider==='custom'?baseUrl:providers[provider].base;
   inspectBrowserModelConfig({baseUrl:base,model:model||'discovery-pending'});
   if(typeof stream!=='boolean'||String(base).includes(apiKey)||model.includes(apiKey))fail('ACCOUNT_CONFIG');
   if(model&&!modelOk(model))fail('MODEL_REQUIRED');
   if((provider==='otari'||provider==='otari_eu')&&apiKey.startsWith('otk_v1_eu_')!==(provider==='otari_eu'))fail('ACCOUNT_REGION');
   if([...entries.values()].some(a=>a.base===base&&a.key===apiKey))fail('ACCOUNT_DUPLICATE');
   const a={id:'account-'+(++next),provider,base,key:apiKey,model,stream,connectionSource,approved:true,catalog:null,pool:new Set(model?[model]:[]),observed:new Map(),disabled:false,cooldownUntil:0,active:new Set(),quota:createVisitorQuota({clock}),usage:createVisitorUsage()};entries.set(a.id,a);return snapshot(a);
  },
  disconnect(id){const a=get(id);for(const x of a.active)x.abort();a.key='';entries.delete(id);},
  async revokeHosted(id,{approved=false,signal}={}){
   const a=get(id);if(approved!==true)fail('REVOKE_APPROVAL_REQUIRED');if(a.connectionSource!=='hosted'||!['otari','otari_eu'].includes(a.provider))fail('REVOKE_UNSUPPORTED');
   a.disabled=true;for(const x of a.active)x.abort();
   try{return await revokeHostedOtariKey({apiKey:a.key,approved:true,fetchImpl,signal});}
   finally{if(entries.get(id)===a)registry.disconnect(id);}
  },
  select(id,model){const a=get(id);if(!modelOk(model)||model.includes(a.key))fail('MODEL_REQUIRED');if(!a.pool.has(model)&&a.pool.size>=8)fail('MODEL_POOL_LIMIT');a.pool.add(model);a.model=model;return snapshot(a);},
  approvePool(id,models){const a=get(id);if(!Array.isArray(models)||models.length<1||models.length>8||new Set(models).size!==models.length||models.some(m=>!modelOk(m)||m.includes(a.key)||!catalogCandidate(catalogRow(a,m))))fail('MODEL_POOL_CONFIG');
   a.pool=new Set(models);if(!a.pool.has(a.model))a.model=models[0];return snapshot(a);
  },
  suggestPool(id,{allowPaid=true,maxOutputTokens=512,limit=4}={}){
   const a=get(id),now=clock();
   if(typeof allowPaid!=='boolean'||!Number.isSafeInteger(maxOutputTokens)||maxOutputTokens<16||maxOutputTokens>2048||!Number.isSafeInteger(limit)||limit<1||limit>8)fail('MODEL_POOL_CONFIG');
   if(!a.catalog||a.catalog.observedAt>now||a.catalog.expiresAt<=now)fail('CATALOG_REFRESH_REQUIRED');
   const rows=a.catalog.models.filter(catalogCandidate).map(m=>{const r=eligible(a,m.id),e=recentEvidence(stats(a,m.id),now);return {...r,approved:true,toolEvidence:e.toolEvidence,knownText:m.chatHint==='listed',current:m.id===a.model};});
   const ranked=rankByok(rows,{strategy:'balanced',allowPaid,now}).filter(r=>r.toolEvidence!=='failed'&&canReserve(r,maxOutputTokens));
   ranked.sort((x,y)=>Number(y.toolEvidence==='passed')-Number(x.toolEvidence==='passed')||Number(y.toolsHint==='listed')-Number(x.toolsHint==='listed')||Number(y.knownText)-Number(x.knownText)||y.score-x.score||Number(y.current)-Number(x.current)||x.model.localeCompare(y.model));
   return Object.freeze(ranked.slice(0,limit).map(r=>r.model));
  },
  setLocalQuota(id,maxRequestsPerMinute,maxOutputTokensPerMinute){const a=get(id);a.quota.configure(maxRequestsPerMinute,maxOutputTokensPerMinute);return snapshot(a);},
  setQuality(id,model,value){const a=get(id);if(!a.pool.has(model)||typeof value!=='number'||!Number.isFinite(value)||value<0||value>1)fail('QUALITY_PREFERENCE');stats(a,model).quality=value;return snapshot(a);},
  async discover(id,{signal}={}){
   const a=get(id);if(a.provider==='custom')fail('DISCOVERY_UNSUPPORTED');
   const c=new AbortController(),abort=()=>c.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();a.active.add(c);
   try{const catalog=await discoverProviderCatalog({provider:a.provider,apiKey:a.key,approved:true,fetchImpl,signal:c.signal,clock,scope:'account',maxPages:10,timeoutMs:10000});if(c.signal.aborted||entries.get(id)!==a)fail('CANCELLED');a.catalog=catalog;return snapshot(a);}
   catch(e){if(!c.signal.aborted&&entries.get(id)===a&&['AUTHENTICATION','FORBIDDEN','PAYMENT_REQUIRED'].includes(e?.code)){a.catalog=null;a.disabled=true;for(const v of a.observed.values())v.health='disabled';}throw e;}
   finally{a.active.delete(c);signal?.removeEventListener('abort',abort);c.abort();}
  },
  choose({strategy='manual',id,allowPaid=true}={}){
   const rows=[...entries.values()].flatMap(a=>[...a.pool].map(model=>eligible(a,model)));
   const ranked=rankByok(strategy==='manual'?rows.filter(a=>a.id===id&&a.model===get(id).model):rows,{strategy,allowPaid,now:clock()});
   if(!ranked.length)fail('NO_ELIGIBLE_MODEL');return snapshot(get(ranked[0].id),ranked[0].model);
  },
  createAdapter(id,{maxCalls=8,maxOutputTokens=512,model}={}){
   const a=get(id);model??=a.model;if(!modelOk(model)||!a.pool.has(model))fail('MODEL_REQUIRED');if(a.disabled||a.cooldownUntil>clock()||stats(a,model).health==='disabled')fail('NO_ELIGIBLE_MODEL');const s=stats(a,model);checkOutput(a,model,maxOutputTokens);
   const controller=new AbortController();
   const options={baseUrl:a.base,model,providerLabel:a.provider,maxCalls,maxOutputTokens,fetchImpl,stream:a.stream};
   const factory=a.provider==='anthropic'?createAnthropicByokAdapter:createBrowserByokAdapter;
   const template=factory({...options,apiKey:a.key});template.revoke();a.active.add(controller);
   let revoked=false,calls=0;const inFlight=new Set();
   return Object.freeze({...template,budget:()=>Object.freeze({attemptedCalls:calls,reservedOutputTokens:calls*maxOutputTokens,remainingCalls:maxCalls-calls,usage:'provider-reported-partial'}),revoke(){if(revoked)return;revoked=true;controller.abort();for(const inner of inFlight)inner.revoke();a.active.delete(controller);},async chat(args){
    if(revoked||controller.signal.aborted)fail('CANCELLED');if(a.disabled||a.cooldownUntil>clock()||s.health==='disabled'||s.cooldownUntil>clock()||!a.pool.has(model))fail('NO_ELIGIBLE_MODEL');if(args.signal?.aborted)fail('CANCELLED');checkOutput(a,model,maxOutputTokens);if(calls>=maxCalls)fail('CALL_LIMIT');a.quota.reserve(maxOutputTokens);calls++;s.attempts++;const lease=a.usage.reserve(maxOutputTokens);
    const signal=args.signal?AbortSignal.any([args.signal,controller.signal]):controller.signal;
    let inner,sentAt=null;
    try{
     inner=factory({...options,apiKey:a.key,maxCalls:1,fetchImpl:(...args)=>{lease.dispatch();sentAt=clock();s.dispatched++;return fetchImpl(...args);}});inFlight.add(inner);
     const r=await inner.chat({...args,signal});if(signal.aborted)fail('CANCELLED');if(JSON.stringify(r).includes(a.key))fail('RESPONSE');
     s.successes++;s.health='ready';s.latencyMs=Math.max(0,clock()-sentAt);if(r.usage)s.usage=Object.freeze({...r.usage});if(r.reportedModel)s.reportedModel=r.reportedModel;s.lastCompletedAt=clock();observe(s,true,s.lastCompletedAt,s.latencyMs);if(r.toolCalls?.length)s.toolResponseObservedAt=s.lastCompletedAt;lease.finish(true,r.usage);return r;
    }catch(e){
     // Local request validation and cancellation are not evidence that a provider
     // model is degraded. Transport invocation is distinct from delivery/billing.
     if(sentAt!==null){
      if(signal.aborted||e.code==='CANCELLED')s.cancelledAfterDispatch++;
      else{s.failures++;observe(s,false,clock());s.health=['AUTHENTICATION','PAYMENT_REQUIRED','FORBIDDEN','MODEL_OR_ENDPOINT_NOT_FOUND'].includes(e.code)?'disabled':'degraded';if(e.code==='QUOTA'){s.cooldownUntil=clock()+Math.max(60000,Number.isSafeInteger(e.retryAfterMs)?e.retryAfterMs:0);a.cooldownUntil=s.cooldownUntil;}if(['AUTHENTICATION','PAYMENT_REQUIRED','FORBIDDEN'].includes(e.code)){a.disabled=true;for(const v of a.observed.values())v.health='disabled';}}
     }throw e;
    }finally{lease.finish(false);inner?.revoke();if(inner)inFlight.delete(inner);}
   }});
  },
  // One run-scoped pool with explicit host routes, no graph-controlled model selection.
  // Never retry a partially received result, a transport ambiguity, or a later
  // conversation turn. Initial explicit quota rejection may switch once to a
  // separately approved, distinct known provider if the visitor opted in.
  // An initial explicit model/endpoint-not-found rejection may instead switch
  // to a different approved model on the same account, or the cross-provider
  // alternative. Account-wide quota/auth failures never cycle sibling models.
  createRunAdapter({strategy='manual',id,allowPaid=true,roleRoutes={},allowFallback=false,maxCalls=8,maxOutputTokens=512,onAttempt=()=>{}}={}){
   if(!Number.isSafeInteger(maxCalls)||maxCalls<1||maxCalls>8||!Number.isSafeInteger(maxOutputTokens)||maxOutputTokens<16||maxOutputTokens>2048||typeof allowFallback!=='boolean'||typeof allowPaid!=='boolean'||typeof onAttempt!=='function'||!roleRoutes||typeof roleRoutes!=='object'||Array.isArray(roleRoutes)||Object.keys(roleRoutes).some(k=>!['analyst','critic'].includes(k)))fail('ROUTING_POLICY');
   const rows=[...entries.values()].flatMap(a=>[...a.pool].map(model=>eligible(a,model)));
   const ranked=rankByok(rows,{strategy,allowPaid,now:clock()});
   const feasible=ranked.filter(r=>canReserve(r,maxOutputTokens));
   // Initial automatic selection considers known local headroom and catalog limits.
   // Manual selection stays pinned and produces its specific quota/limit error.
   const selectedPrimary=strategy==='manual'?null:feasible[0];
   if(strategy!=='manual'&&!selectedPrimary)fail('NO_ELIGIBLE_MODEL');
   const primary=selectedPrimary?snapshot(get(selectedPrimary.id),selectedPrimary.model):registry.choose({strategy,id,allowPaid});
   const route=(a,model)=>Object.freeze({id:a.id,provider:a.provider,model,endpoint:a.provider==='anthropic'?'https://api.anthropic.com/v1/messages':inspectBrowserModelConfig({baseUrl:a.base,model}).endpoint});
   const first=route(primary,primary.model);checkOutput(get(first.id),first.model,maxOutputTokens);
   const overrides=new Map();
   for(const [role,r] of Object.entries(roleRoutes)){
    if(!r||typeof r.id!=='string'||!modelOk(r.model)||!ranked.some(c=>c.id===r.id&&c.model===r.model))fail('ROLE_ROUTE_UNAVAILABLE');
    checkOutput(get(r.id),r.model,maxOutputTokens);overrides.set(role,route(get(r.id),r.model));
   }
   const family=p=>p==='otari_eu'?'otari':p;
   const alt=allowFallback&&strategy!=='manual'&&first.provider!=='custom'?feasible.find(r=>{const a=get(r.id);return a.provider!=='custom'&&family(a.provider)!==family(first.provider)&&(!r.outputLimit||r.outputLimit>=maxOutputTokens);}):null;
   const fallback=alt?route(get(alt.id),alt.model):null;
   const sibling=allowFallback&&strategy!=='manual'&&first.provider!=='custom'?feasible.find(r=>r.id===first.id&&r.model!==first.model&&r.localQuota.remaining>=2&&r.localQuota.remainingOutputTokens>=2*maxOutputTokens):null;
   const modelFallback=sibling?route(get(sibling.id),sibling.model):fallback;
   let selected=first,attempts=0,successes=0,active=0,revoked=false,switched=false;
   const adapters=new Map(),controller=new AbortController();
   const planned=Object.freeze({primary:first,roles:Object.freeze(Object.fromEntries(overrides)),fallback,modelFallback});
   const pool=overrides.size>0||!!fallback||!!modelFallback;
   const key=r=>JSON.stringify([r.id,r.model]);
   const allowed=r=>rankByok([eligible(get(r.id),r.model)],{strategy,allowPaid,now:clock()}).length===1;
   const announce=(phase,r,role,extra={})=>{try{onAttempt(Object.freeze({phase,provider:r.provider,requestedModel:r.model,role,attempts,...extra}));}catch{}};
   const revoke=()=>{if(revoked)return;revoked=true;controller.abort();for(const a of adapters.values())a.revoke();adapters.clear();};
   async function dispatch(r,args,role,signal){
    if(revoked||signal.aborted)fail('CANCELLED');
    if(attempts>=maxCalls)fail('CALL_LIMIT');
    if(!allowed(r))fail('NO_ELIGIBLE_MODEL');
    let adapter=adapters.get(key(r));if(!adapter){adapter=registry.createAdapter(r.id,{model:r.model,maxCalls,maxOutputTokens});adapters.set(key(r),adapter);}
    attempts++;announce('start',r,role);
    try{const result=await adapter.chat({...args,signal});if(signal.aborted||revoked)fail('CANCELLED');successes++;
     announce('end',r,role,{status:'ok',reportedModel:result.reportedModel??null,usage:result.usage??null});return result;
    }catch(e){announce('end',r,role,{status:'error',code:typeof e?.code==='string'&&/^[A-Z_]{1,64}$/.test(e.code)?e.code:'RUN_FAILED'});throw e;}
   }
   return Object.freeze({mode:'provider',approvedModel:pool?'sutra/byok-pool':first.model,providerLabel:pool?'byok_pool':first.provider,...(pool?{routingMode:'host-pool'}:{}),routePlan:planned,budget:()=>Object.freeze({attempts,successes,remainingCalls:maxCalls-attempts,maxOutputTokensPerCall:maxOutputTokens,reservedOutputTokens:attempts*maxOutputTokens,remainingOutputTokenCeiling:(maxCalls-attempts)*maxOutputTokens}),revoke,
    async chat(args){
     if(revoked||args.signal?.aborted)fail('CANCELLED');
     const signal=args.signal?AbortSignal.any([controller.signal,args.signal]):controller.signal;
     // Only the runtime's trusted invocation context can select local role pins.
     const role=args.routeContext?.local===true&&['planner','analyst','critic'].includes(args.routeContext.role)?args.routeContext.role:'external';
     const override=overrides.get(role),target=override??selected;
     const firstCall=attempts===0&&active===0;active++;
     try{try{return await dispatch(target,args,role,signal);}catch(e){
      const alternate=e?.code==='QUOTA'?fallback:e?.code==='MODEL_OR_ENDPOINT_NOT_FOUND'?modelFallback:null;
      if(!alternate||override||!firstCall||switched||successes!==0||attempts!==1||attempts>=maxCalls||active!==1||signal.aborted||revoked)throw e;
      if(!allowed(alternate)||!canReserve(eligible(get(alternate.id),alternate.model),maxOutputTokens))throw e;
      switched=true;selected=alternate;announce('switch',alternate,role,{reason:e.code});
      return await dispatch(alternate,args,role,signal);
     }}finally{active--;}
    }
   });
  },
  async probe(id,{allowPaid=true,approved=false,signal}={}){
   if(approved!==true)fail('PROBE_APPROVAL_REQUIRED');const selected=registry.choose({strategy:'manual',id,allowPaid});const a=get(id),s=stats(a,selected.model),adapter=registry.createAdapter(id,{model:selected.model,maxCalls:1,maxOutputTokens:128});
   try{const result=await adapter.chat({messages:[{role:'user',content:'For this capability test, call the supplied check tool exactly once with value ready. Do not answer in prose.'}],tools:[{type:'function',function:{name:'check',description:'Synthetic native tool capability check, no side effects.',parameters:{type:'object',properties:{value:{type:'string',enum:['ready']}},required:['value'],additionalProperties:false}}}],...(a.provider==='anthropic'?{}:{toolChoice:'check'}),signal});
    const call=result.toolCalls?.[0];let valid=false;try{const value=JSON.parse(call.function.arguments);valid=result.toolCalls.length===1&&call.function.name==='check'&&value.value==='ready'&&Object.keys(value).length===1;}catch{}
    s.toolsVerified=valid;s.toolProbeAt=clock();s.health=valid?'ready':'degraded';return {...snapshot(a,selected.model),probe:valid?'tool-call-verified':'tool-call-not-verified'};
   }finally{adapter.revoke();}
  }
 };return Object.freeze(registry);
}
