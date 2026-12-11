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
 const snapshot=a=>({id:a.id,provider:a.provider,label:providers[a.provider].label,base:a.base,model:a.model,stream:a.stream,manage:providers[a.provider].manage??null,approved:a.approved,catalog:a.catalog,health:a.health,attempts:a.attempts,successes:a.successes,latencyMs:a.latencyMs,usage:a.usage});
 return Object.freeze({
  list:()=>[...entries.values()].map(snapshot),
  add({provider,apiKey,baseUrl,model='',approved=false,stream=false}){
   if(!Object.hasOwn(providers,provider)||typeof apiKey!=='string'||!apiKey||apiKey.length>4096||/[\x00-\x20\x7f]/.test(apiKey)||approved!==true||entries.size>=8)fail('ACCOUNT_CONFIG');
   const base=provider==='custom'?baseUrl:providers[provider].base;
   inspectBrowserModelConfig({baseUrl:base,model:model||'discovery-pending'});
   if(typeof stream!=='boolean'||provider==='anthropic'&&stream||String(base).includes(apiKey)||model.includes(apiKey))fail('ACCOUNT_CONFIG');
   if(model&&!modelOk(model))fail('MODEL_REQUIRED');
   if((provider==='otari'||provider==='otari_eu')&&apiKey.startsWith('otk_v1_eu_')!==(provider==='otari_eu'))fail('ACCOUNT_REGION');
   if([...entries.values()].some(a=>a.base===base&&a.key===apiKey))fail('ACCOUNT_DUPLICATE');
   const a={id:'account-'+(++next),provider,base,key:apiKey,model,stream,approved:true,catalog:null,health:'unknown',attempts:0,successes:0,latencyMs:null,usage:null,active:new Set()};entries.set(a.id,a);return snapshot(a);
  },
  disconnect(id){const a=get(id);for(const x of a.active)x.abort();a.key='';entries.delete(id);},
  select(id,model){const a=get(id);if(!modelOk(model)||model.includes(a.key))fail('MODEL_REQUIRED');a.model=model;a.health='unknown';a.attempts=0;a.successes=0;a.latencyMs=null;a.usage=null;return snapshot(a);},
  async discover(id,{signal}={}){
   const a=get(id);if(a.provider==='custom')fail('DISCOVERY_UNSUPPORTED');
   const c=new AbortController(),abort=()=>c.abort();signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();a.active.add(c);
   try{const catalog=await discoverProviderCatalog({provider:a.provider,apiKey:a.key,approved:true,fetchImpl,signal:c.signal,clock});if(c.signal.aborted||entries.get(id)!==a)fail('CANCELLED');a.catalog=catalog;return snapshot(a);}
   finally{a.active.delete(c);signal?.removeEventListener('abort',abort);c.abort();}
  },
  choose({strategy='manual',id,allowPaid=true}={}){
   const rows=[...entries.values()].map(a=>{const row=a.catalog?.expiresAt>clock()?a.catalog.models.find(m=>m.id===a.model):null;return {id:a.id,model:a.model,approved:a.approved,health:a.health,priceHint:row?.priceHint,toolsHint:row?.toolsHint,chatHint:row?.chatHint,reliability:a.attempts?a.successes/a.attempts:.5,speed:a.latencyMs===null?.5:1/(1+a.latencyMs/2000),quality:.5};});
   const ranked=rankByok(strategy==='manual'?rows.filter(a=>a.id===id):rows,{strategy,allowPaid,now:clock()});
   if(!ranked.length)fail('NO_ELIGIBLE_MODEL');return snapshot(get(ranked[0].id));
  },
  createAdapter(id,{maxCalls=8}={}){
   const a=get(id);if(!modelOk(a.model))fail('MODEL_REQUIRED');
   const controller=new AbortController();a.active.add(controller);
   const options={baseUrl:a.base,apiKey:a.key,model:a.model,providerLabel:a.provider,maxCalls,fetchImpl,stream:a.stream};
   const inner=a.provider==='anthropic'?createAnthropicByokAdapter(options):createBrowserByokAdapter(options);
   let revoked=false;
   return Object.freeze({...inner,revoke(){if(revoked)return;revoked=true;controller.abort();inner.revoke();a.active.delete(controller);},async chat(args){
    if(revoked||controller.signal.aborted)fail('CANCELLED');const start=clock();a.attempts++;
    const signal=args.signal?AbortSignal.any([args.signal,controller.signal]):controller.signal;
    try{const r=await inner.chat({...args,signal});if(signal.aborted)fail('CANCELLED');if(JSON.stringify(r).includes(a.key))fail('RESPONSE');a.successes++;a.health='ready';a.latencyMs=clock()-start;if(r.usage)a.usage=r.usage;return r;}
    catch(e){if(!signal.aborted)a.health=['AUTHENTICATION','PAYMENT_REQUIRED','FORBIDDEN'].includes(e.code)?'disabled':'degraded';throw e;}
   }});
  }
 });
}
