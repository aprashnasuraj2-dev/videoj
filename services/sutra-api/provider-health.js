const PROFILE='sutra-provider-health/v1';
const PROVIDER=/^[a-z][a-z0-9_-]{0,31}$/;
const outcomes=['success','QUOTA','UNAVAILABLE','TRANSPORT','TTFT_TIMEOUT','IDLE_TIMEOUT','TOTAL_TIMEOUT','STREAM_INCOMPLETE','AUTHENTICATION','PAYMENT_REQUIRED','FORBIDDEN','MODEL_OR_ENDPOINT_NOT_FOUND','REQUEST_REJECTED','MAX_TOKENS','CONTENT_FILTER','TOOL_INVALID','CANCELLED'];
const operational=new Set(['QUOTA','UNAVAILABLE','TRANSPORT','TTFT_TIMEOUT','IDLE_TIMEOUT','TOTAL_TIMEOUT','STREAM_INCOMPLETE','AUTHENTICATION','PAYMENT_REQUIRED','FORBIDDEN','MODEL_OR_ENDPOINT_NOT_FOUND']);
const fixedCounts=()=>Object.fromEntries(outcomes.map(x=>[x,0]));
const integer=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const sample=v=>integer(v,0,300000);
const percentile=(values,p)=>{
 if(!values.length)return null;
 const a=[...values].sort((x,y)=>x-y),index=Math.min(a.length-1,Math.max(0,Math.ceil(p*a.length)-1));return a[index];
};
export function emptyProviderHealth(provider){
 if(typeof provider!=='string'||!PROVIDER.test(provider))throw Error('PROVIDER_HEALTH_PROVIDER');
 return {profile:PROFILE,provider,successes:0,failures:0,cancelled:0,consecutiveFailures:0,cooldownUntil:0,updatedAt:0,lastOutcome:null,latencySamples:[],ttftSamples:[],idleGapSamples:[],outcomes:fixedCounts()};
}
export function normalizeProviderHealth(value,provider){
 const base=emptyProviderHealth(provider);
 if(value===undefined||value===null)return base;
 if(!value||typeof value!=='object'||Array.isArray(value)||value.profile!==PROFILE||value.provider!==provider)throw Error('PROVIDER_HEALTH_STATE');
 for(const key of ['successes','failures','cancelled','consecutiveFailures','cooldownUntil','updatedAt'])if(!integer(value[key],0,1e12))throw Error('PROVIDER_HEALTH_STATE');
 if(value.lastOutcome!==null&&!outcomes.includes(value.lastOutcome))throw Error('PROVIDER_HEALTH_STATE');
 for(const key of ['latencySamples','ttftSamples','idleGapSamples']){
  if(!Array.isArray(value[key])||value[key].length>32||value[key].some(v=>!sample(v)))throw Error('PROVIDER_HEALTH_STATE');
 }
 if(!value.outcomes||typeof value.outcomes!=='object'||Array.isArray(value.outcomes)||Object.keys(value.outcomes).length!==outcomes.length||outcomes.some(k=>!integer(value.outcomes[k],0,1e12)))throw Error('PROVIDER_HEALTH_STATE');
 return {...base,...value,latencySamples:[...value.latencySamples],ttftSamples:[...value.ttftSamples],idleGapSamples:[...value.idleGapSamples],outcomes:{...value.outcomes}};
}
const append=(a,v)=>{if(v===null||v===undefined)return a;const out=[...a,v];return out.length>32?out.slice(out.length-32):out;};
const cooldownFor=(outcome,consecutive,retryAfterMs)=>{
 if(outcome==='QUOTA')return Math.min(300000,Math.max(5000,retryAfterMs??30000));
 if(['AUTHENTICATION','PAYMENT_REQUIRED','FORBIDDEN','MODEL_OR_ENDPOINT_NOT_FOUND'].includes(outcome))return 300000;
 if(['UNAVAILABLE','TRANSPORT','TTFT_TIMEOUT','IDLE_TIMEOUT','TOTAL_TIMEOUT','STREAM_INCOMPLETE'].includes(outcome)&&consecutive>=2)return Math.min(60000,5000*(2**Math.min(4,consecutive-2)));
 return 0;
};
export function observeProviderHealth(previous,observation,now=Date.now()){
 const provider=observation?.provider??previous?.provider;
 const state=normalizeProviderHealth(previous,provider);
 const outcome=observation?.outcome;
 if(!outcomes.includes(outcome)||!integer(now,0,Number.MAX_SAFE_INTEGER))throw Error('PROVIDER_HEALTH_OBSERVATION');
 const latencyMs=observation.latencyMs??null,ttftMs=observation.ttftMs??null,idleGapMs=observation.idleGapMs??null,retryAfterMs=observation.retryAfterMs??null;
 for(const v of [latencyMs,ttftMs,idleGapMs])if(v!==null&&!sample(v))throw Error('PROVIDER_HEALTH_OBSERVATION');
 if(retryAfterMs!==null&&!integer(retryAfterMs,1,7*86400000))throw Error('PROVIDER_HEALTH_OBSERVATION');
 const recordTiming=outcome!=='CANCELLED';
 const next={...state,updatedAt:now,lastOutcome:outcome,outcomes:{...state.outcomes,[outcome]:state.outcomes[outcome]+1},latencySamples:recordTiming?append(state.latencySamples,latencyMs):state.latencySamples,ttftSamples:recordTiming?append(state.ttftSamples,ttftMs):state.ttftSamples,idleGapSamples:recordTiming?append(state.idleGapSamples,idleGapMs):state.idleGapSamples};
 if(outcome==='success'){next.successes++;next.consecutiveFailures=0;next.cooldownUntil=0;}
 else if(outcome==='CANCELLED'){next.cancelled++;}
 else if(operational.has(outcome)){next.failures++;next.consecutiveFailures++;const delay=cooldownFor(outcome,next.consecutiveFailures,retryAfterMs);if(delay)next.cooldownUntil=Math.max(next.cooldownUntil,now+delay);}
 return next;
}
export function providerHealthView(value,provider,now=Date.now()){
 const s=normalizeProviderHealth(value,provider),open=s.cooldownUntil>now;
 const latencyP95=percentile(s.latencySamples,.95),ttftP95=percentile(s.ttftSamples,.95),idleP95=percentile(s.idleGapSamples,.95);
 const latencyPenalty=latencyP95===null?0:latencyP95>25000?20:latencyP95>15000?10:0;
 const score=Math.max(0,100-Math.min(45,s.consecutiveFailures*15)-(open?35:0)-latencyPenalty);
 return Object.freeze({provider:s.provider,score,circuit:open?'open':'closed',cooldownUntil:s.cooldownUntil,successes:s.successes,failures:s.failures,cancelled:s.cancelled,consecutiveFailures:s.consecutiveFailures,lastOutcome:s.lastOutcome,updatedAt:s.updatedAt,samples:s.latencySamples.length,latencyMedianMs:percentile(s.latencySamples,.5),latencyP95Ms:latencyP95,ttftMedianMs:percentile(s.ttftSamples,.5),ttftP95Ms:ttftP95,idleGapP95Ms:idleP95});
}
export function routeOrder(routes,views,now=Date.now()){
 if(!Array.isArray(routes)||!Array.isArray(views))throw Error('PROVIDER_HEALTH_ROUTES');
 const map=new Map(views.map(v=>[v.provider,v]));
 return routes.filter(r=>{const h=map.get(r.provider);return !h||h.circuit!=='open'||h.cooldownUntil<=now;});
}
export function providerHealthOutcomes(){return Object.freeze([...outcomes]);}
