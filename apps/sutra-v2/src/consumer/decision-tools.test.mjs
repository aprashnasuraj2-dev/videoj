import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runNetwork} from '../../../../packages/sutra-runtime/index.js';
import {createDecisionSiteTools} from './decision-tools.mjs';
const fixture={months:'24',a:'1000',setup:'2000',b:'800',intro:'12',renewal:'1200'};
const graph=JSON.parse(await readFile(new URL('../../public/agents/consumer-decision.network.json',import.meta.url),'utf8'));
const call=(id,name,args)=>({content:'',toolCalls:[{id,type:'function',function:{name,arguments:JSON.stringify(args)}}],finishReason:'tool_calls'});
const stop=content=>({content,toolCalls:[],finishReason:'stop'});
test('read-only registered capability snapshots approved amounts and rejects other requests',async()=>{
 const p={...fixture,secret:'not disclosed'};
 const ctx=createDecisionSiteTools({approvedInputs:p});
 p.a='9999';
 assert.equal((await ctx.siteTools.listTools()).length,1);
 assert.equal(ctx.getResult(),null);
 await assert.rejects(ctx.siteTools.callTool('unapproved',{}),/REFUSED/);
 await assert.rejects(ctx.siteTools.callTool('website_read_workspace',{a:'0'}),/REFUSED/);
 const result=JSON.parse(await ctx.siteTools.callTool('website_read_workspace',{}));
 assert.equal(result.planA,'26000.00');assert.equal(result.planB,'24000.00');
 assert.equal(result.winner,'B');assert.equal(result.inputs.a,'1000');assert.equal(Object.hasOwn(result.inputs,'secret'),false);
 assert.equal(ctx.getResult().graphDigest,result.graphDigest);
 await assert.rejects(ctx.siteTools.callTool('website_read_workspace',{}),/ALREADY_READ/);
 assert.throws(()=>createDecisionSiteTools({approvedInputs:{...fixture,setup:''}}));
});
test('scripted runtime fixture invokes registered Core action and specialist and uses observed totals',async()=>{
 const ctx=createDecisionSiteTools({approvedInputs:fixture}),observations=[];
 let n=0;
 const model={mode:'scripted-test',async chat({messages,tools}){
  const names=tools.map(t=>t.function.name);
  if(!names.length){assert.ok(messages.some(m=>String(m.content).includes('24000.00')));return stop('Analyst: Plan B is lower under the declared assumptions.');}
  if(n++===0){assert.ok(names.includes('website_read_workspace'));return call('read-1','website_read_workspace',{});}
  const tool=messages.find(m=>m.role==='tool'&&String(m.content).includes('sutra-grounded-decision/v1'));
  assert.ok(tool,'Planner must receive actual registered tool result');
  const result=JSON.parse(tool.content);assert.equal(result.planA,'26000.00');assert.equal(result.planB,'24000.00');
  if(n===2)return call('delegate-1','analyst',{request:JSON.stringify(result)});
  assert.ok(messages.some(m=>m.role==='tool'&&String(m.content).includes('Analyst:')));
  return stop('Plan '+result.winner+' saves '+result.savings+'.');
 }};
 const result=await runNetwork({definition:graph,name:'consumer_decision',frontMan:'planner',request:'Review my approved plan comparison.',model,siteTools:ctx.siteTools,onEvent:e=>observations.push(e),limits:{maxDepth:2,maxAgents:3,maxModelCalls:8,maxSteps:4,concurrency:2,timeoutMs:10000,maxToolCalls:6}});
 assert.equal(result.mode,'scripted-test');assert.equal(result.text,'Plan B saves 2000.00.');
 assert.equal(result.agentCalls,2);assert.equal(result.modelCalls,4);assert.equal(ctx.getResult().winner,'B');
 assert.ok(observations.some(e=>e.kind==='tool'&&e.phase==='start'));
});
test('cancelled approval cannot return a calculation',async()=>{
 const controller=new AbortController();const ctx=createDecisionSiteTools({approvedInputs:fixture,signal:controller.signal});controller.abort();
 await assert.rejects(ctx.siteTools.listTools(),/CANCELLED/);
 await assert.rejects(ctx.siteTools.callTool('website_read_workspace',{}),/CANCELLED/);
 assert.equal(ctx.getResult(),null);
});
