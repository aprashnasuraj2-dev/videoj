// Consent-aware external network lifecycle: discover -> inspect -> compose -> invoke.
// Discovery and inspection grant no execution authority. A composed plan is one-shot,
// and invocation re-fetches the inspected manifest/graph under exact digest pins.
import {fetchJsonWithConsent,pinConsentInspector} from '../sutra-consent/index.js';
import {loadPeerNetwork,compileNetwork,runNetwork,executionLimits} from './index.js';

const fail=code=>{throw Object.assign(Error('External network explorer refused ('+code+').'),{code});};
const ID=/^[A-Za-z][A-Za-z0-9_]{0,59}$/;
const rawPin=/^[a-f0-9]{64}$/;
const displayPin=value=>'sha256:'+value;
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
function baseUrl(raw){
 if(typeof raw!=='string'||raw.length>2048||/[\u0000-\u0020\u007f]/.test(raw))fail('PUBLISHER_URL');
 let u;try{u=new URL(raw);}catch{fail('PUBLISHER_URL');}
 const loop=['localhost','127.0.0.1','[::1]'].includes(u.hostname);
 if(u.username||u.password||u.search||u.hash||!u.pathname.endsWith('/')||u.protocol!=='https:'&&!(u.protocol==='http:'&&loop))fail('PUBLISHER_URL');
 return u;
}
function catalog(value,base){
 if(!plain(value)||!Array.isArray(value.networks)||value.networks.length<1||value.networks.length>32||Object.hasOwn(value,'schema')||Object.hasOwn(value,'version')||Object.hasOwn(value,'coded_tools')||Object.hasOwn(value,'actions'))fail('CATALOG');
 const seen=new Set(),rows=[];
 for(const entry of value.networks){
  if(!plain(entry)||typeof entry.name!=='string'||!ID.test(entry.name)||seen.has(entry.name)||typeof entry.front_man!=='string'||!ID.test(entry.front_man)||typeof entry.hocon!=='string'||!entry.hocon||entry.hocon.length>2048)fail('CATALOG');
  seen.add(entry.name);rows.push(Object.freeze({name:entry.name,frontMan:entry.front_man,peerUrl:new URL(entry.name,base).href}));
 }
 return Object.freeze(rows);
}
function fixedModel(model){
 const mode=model?.mode,chat=model?.chat,approvedModel=model?.approvedModel;
 if(typeof chat!=='function'||!['scripted-test','provider'].includes(mode))fail('MODEL');
 return Object.freeze({mode,...(approvedModel===undefined?{}:{approvedModel}),chat(args){return Reflect.apply(chat,model,[args]);}});
}
export function createExternalNetworkExplorer({inspector,fetchImpl=fetch,disclosureBudget,model,limits={}}={}){
 const consent=pinConsentInspector(inspector),transport=fetchImpl,bounds=executionLimits(limits),hostModel=fixedModel(model);
 if(typeof transport!=='function'||disclosureBudget!==undefined&&typeof disclosureBudget?.reserve!=='function')fail('CONFIG');
 let budget=disclosureBudget;
 if(budget){const reserve=budget.reserve,snapshot=budget.snapshot;budget=Object.freeze({reserve(...args){return Reflect.apply(reserve,disclosureBudget,args);},...(typeof snapshot==='function'?{snapshot(...args){return Reflect.apply(snapshot,disclosureBudget,args);}}:{})});}
 const inspections=new WeakMap(),plans=new WeakMap();
 async function discover(publisherBase,{signal}={}){
  const base=baseUrl(publisherBase),url=new URL('agent-manifest.json',base);
  const receipt=await fetchJsonWithConsent({inspector:consent,contact:{origin:base.origin,kind:'peer_manifest',purpose:'Discover compatible published peer networks',disclosure:['network name'],network:'catalog',resource:url.href},url:url.href,fetchImpl:transport,maxBytes:16384,signal,timeoutMs:5000,withDigest:true});
  const entries=catalog(receipt.value,base);
  return Object.freeze({schema:'sutra-external-network-catalog/v1',publisher:base.href,manifest:url.href,manifestDigest:receipt.sha256,entries,authority:'NONE'});
 }
 async function inspect(peerUrl,{signal}={}){
  const loaded=await loadPeerNetwork({peerUrl,inspector:consent,fetchImpl:transport,disclosureBudget:budget,signal,timeoutMs:10000,contactTimeoutMs:5000});
  if(!rawPin.test(loaded.artifactDigests.manifest)||!rawPin.test(loaded.artifactDigests.definition))fail('INSPECTION');
  const displayDigests=Object.freeze({manifest:displayPin(loaded.artifactDigests.manifest),definition:displayPin(loaded.artifactDigests.definition)});
  const token=Object.freeze({schema:'sutra-external-network-inspection/v1',peerUrl,name:loaded.name,frontMan:loaded.frontMan,origin:loaded.origin,artifacts:Object.freeze({...loaded.artifacts}),digests:displayDigests,agents:Object.freeze(loaded.definition.tools.map(x=>Object.freeze({name:x.name,description:String(x.function?.description??'').slice(0,240)}))),authority:'NONE'});
  inspections.set(token,Object.freeze({peerUrl,loaded}));return token;
 }
 function compose({definition,name='learner',frontMan='learner',links}={}){
  if(!Array.isArray(links)||links.length<1||links.length>4)fail('LINKS');
  const base=compileNetwork(definition,{name,frontMan,limits:bounds}),draft=structuredClone(base.network.config),used=new Set(),pins=[];
  for(const row of links){
   if(!plain(row)||Reflect.ownKeys(row).length!==2||!Object.hasOwn(row,'inspection')||!Object.hasOwn(row,'attachTo')||typeof row.attachTo!=='string'||!ID.test(row.attachTo))fail('LINKS');
   const saved=inspections.get(row.inspection);if(!saved)fail('INSPECTION_CAPABILITY');if(used.has(saved.peerUrl))fail('LINKS');used.add(saved.peerUrl);
   const agent=draft.tools.find(x=>x.name===row.attachTo);if(!agent||agent.tools.length>=16||agent.tools.includes(saved.peerUrl))fail('ATTACH');
   agent.tools.push(saved.peerUrl);
   pins.push(Object.freeze({peerUrl:saved.peerUrl,manifest:saved.loaded.artifactDigests.manifest,definition:saved.loaded.artifactDigests.definition}));
  }
  compileNetwork(draft,{name,frontMan,limits:bounds,allowPeers:true});
  const plan=Object.freeze({schema:'sutra-external-network-plan/v1',name,frontMan,peers:Object.freeze(links.map(row=>{const saved=inspections.get(row.inspection);return Object.freeze({attachTo:row.attachTo,peerUrl:saved.peerUrl,name:saved.loaded.name,digests:Object.freeze({manifest:displayPin(saved.loaded.artifactDigests.manifest),definition:displayPin(saved.loaded.artifactDigests.definition)})});})),authority:'NONE',oneShot:true});
  plans.set(plan,Object.freeze({definition:draft,name,frontMan,pins:Object.freeze(pins)}));return plan;
 }
 async function invoke(plan,{request,signal,onEvent}={}){
  const saved=plans.get(plan);if(!saved)fail('PLAN_CAPABILITY');plans.delete(plan);
  const result=await runNetwork({definition:saved.definition,name:saved.name,frontMan:saved.frontMan,request,model:hostModel,limits:bounds,signal,onEvent,peerRuntime:{inspector:consent,fetchImpl:transport,disclosureBudget:budget,peerPins:saved.pins}});
  const peerArtifacts=result.peerArtifacts?.map(row=>Object.freeze({...row,digests:Object.freeze({manifest:displayPin(row.digests.manifest),definition:displayPin(row.digests.definition)})}));
  return Object.freeze({...result,...(peerArtifacts?{peerArtifacts:Object.freeze(peerArtifacts)}:{})});
 }
 return Object.freeze({discover,inspect,compose,invoke});
}
