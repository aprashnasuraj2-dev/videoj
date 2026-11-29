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
   if(names.includes('website_read_workspace')&&!toolMessages.some(m=>m.name==='mcp_website_read_workspace'))return call(['website_read_workspace']);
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
 assert.equal(prepared.preview.network,'sutra');assert.equal(prepared.preview.backend,'browser_direct');assert.equal(prepared.preview.actionPolicy.registeredSiteActions,3);assert.equal(prepared.preview.limits.maxModelCalls,16);
 const result=await prepared.run({decidePeer:()=>{throw Error('Peer contact was not requested by fixture.');}});
 assert.match(result.qualification,/six-role SUTRA network executed in this browser/);
 assert.equal(result.receipt.network,'sutra');assert.equal(result.receipt.backend,'browser_direct');assert.equal(result.receipt.actionPolicy.registeredSiteActions,3);
 for(const role of ['planner','researcher','coder','analyst','critic','coordinator'])assert.ok(result.receipt.events.some(e=>e.kind==='agent'&&e.phase==='end'&&e.agent===role&&e.status==='ok'),role);
 assert.ok(result.receipt.events.some(e=>e.kind==='tool'&&e.phase==='end'&&e.tool==='mcp_website_read_workspace'&&e.status==='ok'));
 assert.ok(model.seenTools.includes('website_read_workspace'));assert.ok(!model.seenTools.some(x=>x.startsWith('mcp_website_')));
 assert.equal(applied,0,'model must not mutate question without separate human confirmation');assert.ok(reviews>=0);
});
