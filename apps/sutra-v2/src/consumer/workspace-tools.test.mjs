import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {bindWorkspaceTool,createWorkspaceTools} from './workspace-tools.mjs';
import {runNetwork} from '../../../../packages/sutra-runtime/index.js';
const definition=JSON.parse(await readFile(new URL('../../public/agents/consumer.network.json',import.meta.url),'utf8'));
test('public general workspace tool is real registered read-only action, no private state',async()=>{
 const g={name:'consumer',frontMan:'planner',definition,artifactDigests:{manifest:'a'.repeat(64),definition:'b'.repeat(64)},publishedActions:{agentTools:['get_core_contract']},key:'PRIVATE_FIXTURE'};
 const w=createWorkspaceTools(g);const m={mode:'scripted-test',async chat({messages,tools}){
  if(!messages.some(x=>x.role==='tool')){assert.ok(tools.some(t=>t.function.name==='website_read_workspace'));return {content:'',toolCalls:[{id:'read1',type:'function',function:{name:'website_read_workspace',arguments:'{}'}}],finishReason:'tool_calls'};}
  const data=JSON.parse(messages.find(x=>x.role==='tool').content);assert.equal(data.front,'planner');assert.deepEqual(data.agents,['planner','analyst','critic']);assert.doesNotMatch(JSON.stringify(data),/PRIVATE_FIXTURE/);return {content:'The planner works with analyst and critic.',toolCalls:[],finishReason:'stop'};
 }};
 const r=await runNetwork({definition:bindWorkspaceTool(definition),name:'consumer',frontMan:'planner',request:'Explain this open agent workspace.',model:m,siteTools:w.siteTools});
 assert.match(r.text,/planner works/);assert.ok(w.getResult());await assert.rejects(w.siteTools.callTool('website_read_workspace',{}));
});
