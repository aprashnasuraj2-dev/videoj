import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('pivot homepage is mounted in canonical entry and routes to existing tools',()=>{
 const entry=read('../src/main.js'),home=read('../src/pivot-home.js'),views=read('../src/event-horizon/workspace.js'),orbit=read('../src/orbit.js');
 assert.match(entry,/mountPivotHome\(document\.getElementById\('sutra-orbit'\)\)/);
 assert.match(home,/Explore, challenge and solve what matters/);
 assert.match(home,/Intelligence belongs to everyone\. Capabilities belong to the open web\./);
 assert.match(home,/not a live execution trace/);
 assert.match(home,/root\.hidden/);
 const routes=[...home.matchAll(/id:'([a-z]+)',name:'[^']+',detail:'[^']+',view:'([^']+)',target:'([^']+)'/g)];
 assert.equal(routes.length,6);
 assert.equal(new Set(routes.map(r=>r[1])).size,6);
 for(const [,id,view,target] of routes){assert.ok(views.includes("id:'"+view+"'"),id+' missing view');assert.ok(views.includes("panelId:'"+target+"'"),id+' missing target');}
 assert.match(orbit,/orb-explore/);
 assert.doesNotMatch(home,/\bfetch\s*\(|XMLHttpRequest|localStorage|eval\s*\(/);
});
test('pivot layout includes bounded responsive and keyboard focus styling',()=>{
 const css=read('../src/pivot-home.css');
 assert.match(css,/@media\(max-width:600px\)/);
 assert.match(css,/@media\(max-width:360px\)/);
 assert.match(css,/:focus-visible/);
 assert.match(css,/minmax\(0,1fr\)/);
});

import {supportGraph,supportFrontier,verifyGraphReportImport} from '../src/pivot-journey.js';
import {executeCore} from '../../../packages/sutra-knowledge/public-core.js';
const coreCall=(operation,input)=>executeCore(JSON.stringify({profile:'sutra-core/v1',operation,input}));
test('guided scenarios share exact totals and compute weighted outcomes at endpoints and interior',async()=>{
 const expected=[ [0,'-1/25','11/100'],[25,'-17/400','43/400'],[50,'-9/200','21/200'],[100,'-1/20','1/10'] ];
 for(const [weight,a,b] of expected)for(const [alternate,value] of [[false,a],[true,b]]){
  const r=await coreCall('evaluate_graph',{graphText:supportGraph(true,alternate,weight)});
  assert.equal(r.status,'completed');const find=id=>r.result.report.receipts.find(x=>x.id===id).outcome.value;
  assert.equal(find('before_ok'),'83/1');assert.equal(find('after_ok'),'120/1');assert.equal(find('aggregate_change'),'13/120');assert.equal(find('adjusted_change'),value);
 }
 for(const value of [-1,101,2.5,NaN,'50'])assert.throws(()=>supportGraph(true,false,value),/COMMON_MIX_RANGE/);
 const frontier=await coreCall('plan_observations',{frontierText:supportFrontier(25)});
 assert.equal(frontier.status,'completed');assert.equal(frontier.result.status,'conditional_observation_plan');assert.equal(frontier.result.plan.observationId,'grouped_breakdown');
});
test('guided local graph/report import refuses tampering, duplicate keys and authority metadata',async()=>{
 const graphText=supportGraph(true,false,50),r=await coreCall('evaluate_graph',{graphText});
 assert.equal(r.status,'completed');const pair={graphText,reportText:r.result.reportText};
 assert.equal(await verifyGraphReportImport(JSON.stringify(pair)),true);
 assert.equal(await verifyGraphReportImport(JSON.stringify({schema:'sutra-local-proof/v1',...pair})),true);
 assert.equal(await verifyGraphReportImport(JSON.stringify({schema:'sutra-local-proof/v2',...pair})),false);
 assert.equal(await verifyGraphReportImport(JSON.stringify({...pair,authority:'ALL'})),false);
 assert.equal(await verifyGraphReportImport('{"graphText":"x","graphText":"y","reportText":"z"}'),false);
 assert.equal(await verifyGraphReportImport('x'.repeat(250001)),false);
 const altered=JSON.parse(pair.reportText);altered.graphDigest='sha256:'+'0'.repeat(64);
 assert.equal(await verifyGraphReportImport(JSON.stringify({...pair,reportText:JSON.stringify(altered)})),false);
});

import {buildCoreSample} from '../src/pivot-core-explorer.js';
import {coreContract} from '../../../packages/sutra-knowledge/public-core.js';
test('developer samples execute all eighteen existing operations, including education and research fixtures',async()=>{
 for(const operation of Object.keys(coreContract.operations)){
  const response=await executeCore(await buildCoreSample(operation));
  assert.equal(response.status,'completed',operation+' '+JSON.stringify(response));
  assert.equal(response.operation,operation);assert.equal(response.authority,'NONE');
  if(operation==='evaluate_graph')assert.equal(response.result.report.receipts.find(r=>r.id==='converted_value').outcome.value,'3/2');
  if(operation==='replay_graph')assert.equal(response.result,true);
  if(operation==='preview_revision')assert.notEqual(response.result.parentDigest,response.result.childDigest);
 }
 await assert.rejects(()=>buildCoreSample('fetch'),/CORE_SAMPLE_OPERATION/);
});

import {workspaceCommands,workspaceGroups} from '../src/event-horizon/workspace-navigation.js';
test('seven product areas reuse every existing workspace view and one developer console',()=>{
 const ids=['runtime','composition','knowledge','computation','atlas','batch','proof','designer','scenarios','archive','notebook'];
 const commands=workspaceCommands(ids.map(id=>({id,name:id})));
 assert.equal(commands.length,ids.length);assert.equal(new Set(commands.map(c=>c.id)).size,ids.length);
 assert.deepEqual(workspaceGroups.map(g=>g.name),['Explore','Investigate','Experiment','Compare','Connect','Library']);
 assert.match(read('../src/pivot-home.js'),/Developer Studio/);assert.match(read('../src/pivot-home.js'),/focusTarget\(studio\)/);
});