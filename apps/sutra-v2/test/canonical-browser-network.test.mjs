import {createResearchProjection} from '../src/event-horizon/projection.js';
import {toBrowserResearchEvent} from '../src/research-activity.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {prepareBrowserInvestigation} from '../src/browser-investigation.js';
import {createSiteMcp} from '../../../packages/sutra-runtime/site-tools.js';

const here=dirname(fileURLToPath(import.meta.url)),publicAgents=resolve(here,'../public/agents');
const readJson=async name=>JSON.parse(await readFile(resolve(publicAgents,name),'utf8'));

function canonicalFixtureModel(){
 let sequence=0;const seenTools=[];
 const call=(names,request='fixture')=>({content:'',toolCalls:names.map(name=>({id:'canonical-'+(++sequence),type:'function',function:{name,arguments:JSON.stringify(name.startsWith('website_')?{}:{request})}}))});
 return {
  mode:'provider',approvedModel:'fixture/canonical-v1',endpoint:'https://model.invalid/v1/chat/completions',providerLabel:'fixture',
  get seenTools(){return seenTools;},
  async chat({messages,tools,signal}){
   signal?.throwIfAborted();const names=tools.map(t=>t.function.name);seenTools.push(...names);
   assert.ok(names.every(name=>!name.startsWith('mcp_website_')),'internal MCP prefix leaked to model');
   const system=String(messages[0]?.content||''),toolMessages=messages.filter(m=>m.role==='tool');
   if(system.includes('You are the front agent.')){
    const completed=new Set(toolMessages.map(m=>m.name));
    if(!completed.has('researcher')||!completed.has('coder'))return call(['researcher','coder'],'Inspect the exact current SUTRA browser state.');
    if(!completed.has('analyst')||!completed.has('critic'))return call(['analyst','critic'],'Challenge the current SUTRA investigation.');
    if(!completed.has('coordinator'))return call(['coordinator'],'Coordinate all completed specialist findings.');
    return {content:'Canonical fixture complete. Website state is observed data; deterministic review and model inference remain distinct.',toolCalls:[]};
   }
   if(names.includes('website_read_workspace')&&!toolMessages.some(m=>m.name==='website_read_workspace'))return call(['website_read_workspace']);
   return {content:'Specialist fixture result. No empirical truth claim.',toolCalls:[]};
  }
 };
}

test('canonical public graph executes six roles in browser runtime with sponsor-style website action names',async()=>{
 const origin='https://sutra.example',manifest=await readJson('agent-manifest.json'),graph=await readJson('sutra.network.json'),links=await readJson('links.json');
 const fetchImpl=async url=>{
  const u=new URL(url);
  const docs=new Map([
   ['/agents/agent-manifest.json',manifest],
   ['/agents/sutra.network.json',graph],
   ['/agents/links.json',links]
  ]);
  if(!docs.has(u.pathname))throw Error('Unexpected fetch '+u.pathname);
  return new Response(JSON.stringify(docs.get(u.pathname)),{status:200,headers:{'Content-Type':'application/json'}});
 };
 let question='Which assumption matters?',reviews=0,applied=0;
 const siteTools=createSiteMcp({
  readState:()=>({question,sourceCount:2,investigationDigest:'sha256:'+'a'.repeat(64),authority:'NONE'}),
  reviewLivingVersion:()=>{reviews++;return {status:'COMPLETED',versionDigest:'sha256:'+'a'.repeat(64),authority:'NONE'};},
  applyQuestion:next=>{applied++;question=next;return {status:'APPLIED'};}
 });
 const model=canonicalFixtureModel();
 const prepared=await prepareBrowserInvestigation({origin,objective:'Inspect current SUTRA state and challenge the investigation.',networkName:'sutra',modelAdapter:model,siteTools,fetchImpl});
 assert.equal(prepared.preview.network,'sutra');assert.equal(prepared.preview.backend,'browser_direct');assert.equal(prepared.preview.actionPolicy.registeredSiteActions,3);assert.equal(prepared.preview.limits.maxDepth,4);assert.equal(prepared.preview.limits.maxModelCalls,20);
 const result=await prepared.run({decidePeer:()=>{throw Error('Peer contact was not requested by fixture.');}});
 assert.match(result.qualification,/six-role SUTRA network executed in this browser/);
 assert.equal(result.receipt.network,'sutra');assert.equal(result.receipt.backend,'browser_direct');assert.equal(result.receipt.actionPolicy.registeredSiteActions,3);
 for(const role of ['planner','researcher','coder','analyst','critic','coordinator'])assert.ok(result.receipt.events.some(e=>e.kind==='agent'&&e.phase==='end'&&e.agent===role&&e.status==='ok'),role);
 assert.ok(result.receipt.events.some(e=>e.kind==='tool'&&e.phase==='end'&&e.tool==='mcp_website_read_workspace'&&e.status==='ok'));
 assert.ok(model.seenTools.includes('website_read_workspace'));assert.ok(!model.seenTools.some(x=>x.startsWith('mcp_website_')));
 assert.equal(applied,0,'model must not mutate question without separate human confirmation');assert.ok(reviews>=0);
});

test('canonical researcher can consent to a second-origin peer and run its graph locally under the caller model',async()=>{
 const origin='https://sutra.example',guideOrigin='https://sutra-guide-hul.pages.dev';
 const [manifest,graph,links,peerManifest,peerGraph]=await Promise.all([
  readJson('agent-manifest.json'),readJson('sutra.network.json'),readJson('links.json'),
  readJson(resolve(here,'../../sutra-peer/public/agents/agent-manifest.json')),
  readJson(resolve(here,'../../sutra-peer/public/agents/checklist.network.json'))
 ]);
 const fetchImpl=async url=>{
  const u=new URL(url),key=u.origin+u.pathname;
  const docs=new Map([
   [origin+'/agents/agent-manifest.json',manifest],[origin+'/agents/sutra.network.json',graph],[origin+'/agents/links.json',links],
   [guideOrigin+'/agents/agent-manifest.json',peerManifest],[guideOrigin+'/agents/checklist.network.json',peerGraph]
  ]);
  if(!docs.has(key))throw Error('Unexpected fetch '+key);
  return new Response(JSON.stringify(docs.get(key)),{status:200,headers:{'Content-Type':'application/json'}});
 };
 let sequence=0,peerModelCalls=0,siteReads=0;
 const call=(name,args)=>({content:'',toolCalls:[{id:'peer-fixture-'+(++sequence),type:'function',function:{name,arguments:JSON.stringify(args)}}]});
 const model={mode:'provider',approvedModel:'fixture/peer-v1',endpoint:'https://model.invalid/v1/chat/completions',providerLabel:'fixture',async chat({messages,tools,origin:callOrigin,signal}){
  signal?.throwIfAborted();const names=tools.map(t=>t.function.name),system=String(messages[0]?.content||''),toolMessages=messages.filter(m=>m.role==='tool');
  if(callOrigin===guideOrigin){
   peerModelCalls++;
   if(system.includes('Delegate source selection')&&names.includes('source_select')&&!toolMessages.length)return call('source_select',{request:'Report the actual fixture limitation.'});
   return {content:'Peer fixture reports that rights-cleared lesson sources and factual reviewer evidence are pending.',toolCalls:[]};
  }
  if(system.includes('You are the front agent.')){
   const completed=new Set(toolMessages.map(m=>m.name));
   if(!completed.has('researcher')||!completed.has('coder'))return {content:'',toolCalls:[call('researcher',{request:'Use the published guide and current site state.'}).toolCalls[0],call('coder',{request:'Inspect runtime implications.'}).toolCalls[0]]};
   if(!completed.has('analyst')||!completed.has('critic'))return {content:'',toolCalls:[call('analyst',{request:'Analyze assumptions.'}).toolCalls[0],call('critic',{request:'Challenge the conclusion.'}).toolCalls[0]]};
   if(!completed.has('coordinator'))return call('coordinator',{request:'Coordinate completed specialist findings.'});
   return {content:'Canonical peer fixture complete; peer guidance remains unverified and site state remains distinct.',toolCalls:[]};
  }
  const peerTool=names.find(name=>!name.startsWith('website_')&&!['researcher','coder','analyst','critic','coordinator','source_select'].includes(name));
  if(peerTool&&!toolMessages.some(m=>m.name===peerTool))return call(peerTool,{request:'Identify missing evidence.'});
  if(names.includes('website_read_workspace')&&!toolMessages.some(m=>m.name==='website_read_workspace'))return call('website_read_workspace',{});
  return {content:'Local specialist fixture result.',toolCalls:[]};
 }};
 const siteTools=createSiteMcp({
  readState:()=>{siteReads++;return {question:'Peer test?',sourceCount:1,authority:'NONE'};},
  reviewLivingVersion:()=>({status:'NO_CURRENT_LIVING_VERSION',authority:'NONE'}),
  applyQuestion:()=>{throw Error('No write expected');}
 });
 const prepared=await prepareBrowserInvestigation({origin,objective:'Use the guide peer and current SUTRA state to challenge this investigation.',networkName:'sutra',modelAdapter:model,siteTools,fetchImpl});
 const projection=createResearchProjection();projection.begin();
 const result=await prepared.run({decidePeer:()=>({decision:'allow',scope:'once'}),onEvent:e=>projection.accept(toBrowserResearchEvent(e),'browser_runtime')});projection.end('completed');
 assert.ok(peerModelCalls>=2);assert.ok(siteReads>=1);
 assert.ok(result.receipt.peerArtifacts?.some(x=>x.name==='checklist'));
 assert.ok(result.receipt.consent.some(x=>x.type==='decision'&&x.decision==='allow'));
 assert.ok(result.receipt.events.some(e=>e.kind==='agent'&&e.agent==='checklist'&&e.origin===guideOrigin&&e.status==='ok'));
 assert.ok(result.receipt.events.some(e=>e.kind==='agent'&&e.agent==='source_select'&&e.origin===guideOrigin&&e.status==='ok'));
 const observed=projection.snapshot();
 for(const name of ['checklist','source_select'])assert.ok(observed.nodes.some(n=>n.label===name&&n.recordedOrigin===guideOrigin&&n.recordedPeer&&n.status==='completed'),name+' actual peer invocation projection');
 assert.ok(observed.nodes.some(n=>n.recordedOrigin==='sutra-local'&&!n.recordedPeer));assert.ok(observed.events.some(e=>e.label==='Peer consent'&&e.entityKey===null));
 assert.ok(result.modelCalls<=20,'canonical peer path exceeded disclosed model-call ceiling');
});

test('adaptive ordinary route uses only necessary model roles, bounded to three calls',async()=>{
 const origin='https://sutra.example',manifest=await readJson('agent-manifest.json'),graph=await readJson('sutra.network.json'),links=await readJson('links.json');
 const fetchImpl=async url=>new Response(JSON.stringify({'/agents/agent-manifest.json':manifest,'/agents/sutra.network.json':graph,'/agents/links.json':links}[new URL(url).pathname]),{headers:{'Content-Type':'application/json'}});
 const siteTools=createSiteMcp({readState:()=>({question:'Synthetic state',authority:'NONE'}),reviewLivingVersion:()=>({status:'NO_CURRENT_LIVING_VERSION',authority:'NONE'}),applyQuestion:()=>{throw Error('Unexpected write');}});
 for(const delegate of [false,true]){
  let calls=0;const modelAdapter={mode:'provider',approvedModel:'fixture/adaptive',endpoint:'https://model.invalid/v1/chat/completions',async chat({messages,tools}){calls++;const names=tools.map(t=>t.function.name);if(delegate&&calls===1){assert.ok(names.includes('critic'));return {content:'',toolCalls:[{id:'critic1',type:'function',function:{name:'critic',arguments:'{"request":"Challenge synthetic claim"}'}}]};}return {content:'Synthetic candidate, no empirical claim',toolCalls:[]};}};
  const plan=await prepareBrowserInvestigation({origin,objective:'Explain a synthetic claim',networkName:'sutra',executionProfile:'ordinary',modelAdapter,siteTools,fetchImpl});
  assert.equal(plan.preview.limits.maxModelCalls,3);assert.notEqual(plan.preview.graphPin,plan.preview.executionGraphPin);
  const result=await plan.run();assert.equal(calls,delegate?3:1);assert.equal(result.modelCalls,calls);assert.equal(result.receipt.executionProfile,'ordinary');assert.equal(result.receipt.executionGraphPin,plan.preview.executionGraphPin);
  assert.ok(!result.receipt.events.some(e=>e.agent==='coordinator'));
 }
});

test('complex adaptive profile uses multiple necessary specialists and cancellation consumes a plan without a false result',async()=>{
 const origin='https://sutra.example',manifest=await readJson('agent-manifest.json'),graph=await readJson('sutra.network.json'),links=await readJson('links.json');
 const docs={'/agents/agent-manifest.json':manifest,'/agents/sutra.network.json':graph,'/agents/links.json':links};
 const fetchImpl=async url=>{const u=new URL(url);assert.equal(u.origin,origin);assert.ok(Object.hasOwn(docs,u.pathname));return new Response(JSON.stringify(docs[u.pathname]),{headers:{'Content-Type':'application/json'}});};
 let reads=0,calls=0;
 const siteTools=createSiteMcp({readState:()=>{reads++;return {question:'Synthetic state',authority:'NONE'};},reviewLivingVersion:()=>({status:'NO_CURRENT_LIVING_VERSION',authority:'NONE'}),applyQuestion:()=>{throw Error('Unexpected write');}});
 const tool=(name,id)=>({id,type:'function',function:{name,arguments:JSON.stringify(name.startsWith('website_')?{}:{request:'Review synthetic data'})}});
 const modelAdapter={mode:'provider',approvedModel:'fixture/complex',endpoint:'https://model.invalid/v1/chat/completions',providerLabel:'fixture',async chat({messages,tools,signal}){
  signal?.throwIfAborted();calls++;const system=String(messages[0]?.content??''),names=tools.map(t=>t.function.name),done=messages.filter(m=>m.role==='tool');
  if(system.includes('You are the front agent.')&&!done.length){assert.ok(names.includes('researcher')&&names.includes('critic'));return {content:'',toolCalls:[tool('researcher','research1'),tool('critic','critic1')]};}
  if(!system.includes('You are the front agent.')&&names.includes('website_read_workspace')&&!done.length)return {content:'',toolCalls:[tool('website_read_workspace','read'+calls)]};
  return {content:'Controlled synthetic candidate',toolCalls:[]};
 }};
 const plan=await prepareBrowserInvestigation({origin,objective:'Compare two synthetic interpretations',networkName:'sutra',executionProfile:'complex',modelAdapter,siteTools,fetchImpl});
 assert.equal(plan.preview.limits.maxModelCalls,10);assert.equal(plan.preview.limits.maxToolCalls,10);
 const result=await plan.run();assert.equal(calls,result.modelCalls);assert.ok(calls>=4&&calls<=10);assert.ok(reads>0);
 for(const name of ['planner','researcher','critic'])assert.ok(result.receipt.events.some(e=>e.kind==='agent'&&e.phase==='end'&&e.agent===name&&e.status==='ok'),name);
 assert.ok(!result.receipt.events.some(e=>e.agent==='coordinator'));assert.equal(result.receipt.executionProfile,'complex');
 let release,entered;const dispatch=new Promise(r=>entered=r),controller=new AbortController();
 const stalled={...modelAdapter,async chat(){entered();return new Promise(r=>release=r);}};
 const stopped=await prepareBrowserInvestigation({origin,objective:'Cancel controlled fixture',networkName:'sutra',executionProfile:'complex',modelAdapter:stalled,siteTools,fetchImpl});
 const pending=stopped.run({signal:controller.signal});const rejected=assert.rejects(pending,e=>e.code==='CANCELLED'&&e.dispatch.attempted===1);await dispatch;controller.abort();await rejected;release({content:'late result',toolCalls:[]});await assert.rejects(stopped.run(),/BROWSER_PLAN_CONSUMED/);
});
