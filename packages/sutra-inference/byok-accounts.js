// In-memory visitor account registry. The publisher admission policy is deliberately
// not imported. Metadata is never proof of successful inference or zero pricing.
import {discoverProviderCatalog} from './provider-catalog.js';
import {createBrowserByokAdapter,inspectBrowserModelConfig} from './browser-byok.js';
import {createAnthropicByokAdapter} from './anthropic-byok.js';
export const providers=Object.freeze({
 otari:Object.freeze({label:'Otari',base:'https://api.otari.ai/api/v1',manage:'https://otari.ai/dashboard#/keys'}),
 otari_eu:Object.freeze({label:'Otari EU',base:'https://eu.api.otari.ai/api/v1',manage:'https://otari.ai/dashboard#/keys'}),
 openrouter:Object.freeze({label:'OpenRouter',base:'https://openrouter.ai/api/v1',manage:'https://openrouter.ai/keys'}),
 openai:Object.freeze({label:'OpenAI',base:'https://api.openai.com/v1'}),
 anthropic:Object.freeze({label:'Anthropic Claude (native JSON)',base:'https://api.anthropic.com/v1'}),
 gemini:Object.freeze({label:'Gemini',base:'https://generativelanguage.googleapis.com/v1beta/openai'}),
 groq:Object.freeze({label:'Groq',base:'https://api.groq.com/openai/v1'}),
 nvidia:Object.freeze({label:'NVIDIA',base:'https://integrate.api.nvidia.com/v1'}),
 cerebras:Object.freeze({label:'Cerebras',base:'https://api.cerebras.ai/v1'}),
 custom:Object.freeze({label:'Custom OpenAI-compatible'})
});
const modelOk=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/.test(v)&&v!=='mock-1';
const fail=code=>{throw Error(code);};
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
 const stats=(a,model)=>{let s=a.observed.get(model);if(!s){s={health:'unknown',attempts:0,successes:0,latencyMs:null,usage:null,cooldownUntil:0,reportedModel:null,toolsVerified:false,quality:.5};a.observed.set(model,s);}return s;};
 const snapshot=(a,model=a.model)=>({id:a.id,provider:a.provider,label:providers[a.provider].label,base:a.base,model,stream:a.stream,manage:providers[a.provider].manage??null,approved:a.approved,catalog:a.catalog,approvedModels:[...a.pool],...stats(a,model)});
 const eligible=(a,model)=>{const row=a.catalog?.expiresAt>clock()?a.catalog.models.find(m=>m.id===model):null;const s=stats(a,model);return {id:a.id,model,approved:a.approved&&a.pool.has(model),health:a.disabled?'disabled':s.health,cooldownUntil:Math.max(s.cooldownUntil,a.cooldownUntil),priceHint:row?.priceHint,toolsHint:s.toolsVerified?'verified':row?.toolsHint,chatHint:row?.chatHint,reliability:s.attempts?s.successes/s.attempts:.5,speed:s.latencyMs===null?.5:1/(1+s.latencyMs/2000),quality:s.quality};};
 const registry={
  list:()=>[...entries.values()].map(a=>snapshot(a)),
  add({provider,apiKey,baseUrl,model='',approved=false,stream=false}){
   if(!Object.hasOwn(providers,provider)||typeof apiKey!=='string'||!apiKey||apiKey.length>4096||/[\x00-\x20\x7f]/.test(apiKey)||approved!==true||entries.size>=8)fail('ACCOUNT_CONFIG');
   const base=provider==='custom'?baseUrl:providers[provider].base;
   inspectBrowserModelConfig({baseUrl:base,model:model||'discovery-pending'});
   if(typeof stream!=='boolean'||provider==='anthropic'&&stream||String(base).includes(apiKey)||model.includes(apiKey))fail('ACCOUNT_CONFIG');
   if(model&&!modelOk(model))fail('MODEL_REQUIRED');
   if((provider==='otari'||provider==='otari_eu')&&apiKey.startsWith('otk_v1_eu_')!==(provider==='otari_eu'))fail('ACCOUNT_REGION');
   if([...entries.values()].some(a=>a.base===base&&a.key===apiKey))fail('ACCOUNT_DUPLICATE');
   const a={id:'account-'+(++next),provider,base,key:apiKey,model,stream,approved:true,catalog:null,pool:new Set(model?[model]:[]),observed:new Map(),disabled:false,cooldownUntil:0,active:new Set()};entries.set(a.id,a);return snapshot(a);
  },
  disconnect(id){const a=get(id);for(const x of a.active)x.abort();a.key='';entries.delete(id);},
  select(id,model){const a=get(id);if(!modelOk(model)||model.includes(a.key))fail('MODEL_REQUIRED');if(!a.pool.has(model)&&a.pool.size>=8)fail('MODEL_POOL_LIMIT');a.pool.add(model);a.model=model;return snapshot(a);},
  approvePool(id,models){const a=get(id);if(!Array.isArray(models)||models.length<1||models.length>8||new Set(models).size!==models.length||models.some(m=>!modelOk(m)||m.includes(a.key)||!a.catalog?.models.some(r=>r.id===m))||!(a.catalog.expiresAt>clock()))fail('MODEL_POOL_CONFIG');
   a.pool=new Set(models);if(!a.pool.has(a.model))a.model=models[0];return snapshot(a);
  },
  setQuality(id,model,value){const a=get(id);if(!a.pool.has(model)||typeof value!=='number'||!Number.isFinite(value)||value<0||value>1)fail('QUALITY_PREFERENCE');stats(a,model).quality=value;return snapshot(a);},
  async discover(id,{signal}={}){
   const a=get(id);if(a.provider==='custom')fail('DISCOVERY_UNSUPPORTED');
   const c=new AbortController(),abort=()=>c.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();a.active.add(c);
   try{const catalog=await discoverProviderCatalog({provider:a.provider,apiKey:a.key,approved:true,fetchImpl,signal:c.signal,clock});if(c.signal.aborted||entries.get(id)!==a)fail('CANCELLED');a.catalog=catalog;return snapshot(a);}
   finally{a.active.delete(c);signal?.removeEventListener('abort',abort);c.abort();}
  },
  choose({strategy='manual',id,allowPaid=true}={}){
   const rows=[...entries.values()].flatMap(a=>[...a.pool].map(model=>eligible(a,model)));
   const ranked=rankByok(strategy==='manual'?rows.filter(a=>a.id===id&&a.model===get(id).model):rows,{strategy,allowPaid,now:clock()});
   if(!ranked.length)fail('NO_ELIGIBLE_MODEL');return snapshot(get(ranked[0].id),ranked[0].model);
  },
  createAdapter(id,{maxCalls=8,maxOutputTokens=512,model}={}){
   const a=get(id);model??=a.model;if(!modelOk(model)||!a.pool.has(model))fail('MODEL_REQUIRED');if(a.disabled||a.cooldownUntil>clock()||stats(a,model).health==='disabled')fail('NO_ELIGIBLE_MODEL');const s=stats(a,model);
   const controller=new AbortController();a.active.add(controller);
   const options={baseUrl:a.base,apiKey:a.key,model,providerLabel:a.provider,maxCalls,maxOutputTokens,fetchImpl,stream:a.stream};
   const inner=a.provider==='anthropic'?createAnthropicByokAdapter(options):createBrowserByokAdapter(options);
   let revoked=false;
   return Object.freeze({...inner,revoke(){if(revoked)return;revoked=true;controller.abort();inner.revoke();a.active.delete(controller);},async chat(args){
    if(revoked||controller.signal.aborted)fail('CANCELLED');const start=clock();s.attempts++;
    const signal=args.signal?AbortSignal.any([args.signal,controller.signal]):controller.signal;
    try{const r=await inner.chat({...args,signal});if(signal.aborted)fail('CANCELLED');if(JSON.stringify(r).includes(a.key))fail('RESPONSE');s.successes++;s.health='ready';s.latencyMs=clock()-start;if(r.usage)s.usage=Object.freeze({...r.usage});if(r.reportedModel)s.reportedModel=r.reportedModel;if(r.toolCalls?.length)s.toolsVerified=true;return r;}
    catch(e){if(!signal.aborted){s.health=['AUTHENTICATION','PAYMENT_REQUIRED','FORBIDDEN','MODEL_OR_ENDPOINT_NOT_FOUND'].includes(e.code)?'disabled':'degraded';if(e.code==='QUOTA'){s.cooldownUntil=clock()+Math.max(60000,Number.isSafeInteger(e.retryAfterMs)?e.retryAfterMs:0);a.cooldownUntil=s.cooldownUntil;}if(['AUTHENTICATION','PAYMENT_REQUIRED','FORBIDDEN'].includes(e.code)){a.disabled=true;for(const v of a.observed.values())v.health='disabled';}}throw e;}
   }});
  },
  async probe(id,{allowPaid=true,approved=false,signal}={}){
   if(approved!==true)fail('PROBE_APPROVAL_REQUIRED');const selected=registry.choose({strategy:'manual',id,allowPaid});const a=get(id),s=stats(a,selected.model),adapter=registry.createAdapter(id,{model:selected.model,maxCalls:1,maxOutputTokens:128});
   try{const result=await adapter.chat({messages:[{role:'user',content:'For this capability test, call the supplied check tool exactly once with value ready. Do not answer in prose.'}],tools:[{type:'function',function:{name:'check',description:'Synthetic native tool capability check, no side effects.',parameters:{type:'object',properties:{value:{type:'string',enum:['ready']}},required:['value'],additionalProperties:false}}}],signal});
    const call=result.toolCalls?.[0];let valid=false;try{const value=JSON.parse(call.function.arguments);valid=result.toolCalls.length===1&&call.function.name==='check'&&value.value==='ready'&&Object.keys(value).length===1;}catch{}
    s.toolsVerified=valid;s.health=valid?'ready':'degraded';return {...snapshot(a,selected.model),probe:valid?'tool-call-verified':'tool-call-not-verified'};
   }finally{adapter.revoke();}
  }
 };return Object.freeze(registry);
}
