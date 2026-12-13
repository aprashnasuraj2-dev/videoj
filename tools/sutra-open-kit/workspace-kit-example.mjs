// This example is copied unchanged into the detached distribution.
// No network or actual inference. The scripted adapter is explicitly synthetic.
import assert from 'node:assert/strict';
import {createPortableStarter,inspectPortableStarter,loadComposedStarter,createTaskBrief,formatTaskBrief,parseTaskBrief,createExecutionRecord,createLivingOutcome,parseLivingOutcome,reviseLivingOutcome,compareOutcomeRevisions,reevaluateFixturePack,runNetwork} from './index.mjs';
const starter=await createPortableStarter({name:'reading_club',scope:'Plan an accessible four-week reading club.',includeCritic:false,specialistBrief:'Respect volunteer time and no venue budget.'});
const inspected=await inspectPortableStarter(starter.files);
const pins=Object.fromEntries(inspected.files.map(f=>[f.filename,f.sha256]));
const selected={source:'generated',files:starter.files,digests:{manifest:pins['agent-manifest.json'],definition:pins['reading_club.network.json'],links:pins['links.json']}};
const graph=await loadComposedStarter(selected);
const brief=createTaskBrief({goal:'Plan a four-week reading club.',facts:'Three volunteers',constraints:'No venue budget',outcome:'Accessible weekly schedule'});
assert.deepEqual(parseTaskBrief(JSON.stringify(brief)),brief);
const question=formatTaskBrief(brief);
const outcome=createLivingOutcome({brief,question});
const next=await reviseLivingOutcome(outcome,'One volunteer is unavailable.');
assert.equal((await compareOutcomeRevisions(outcome,next)).validNotesRevision,true);
assert.equal(parseLivingOutcome(JSON.stringify(next)).revision,2);
let calls=0;const result=await runNetwork({definition:graph.definition,name:graph.name,frontMan:graph.frontMan,request:question,model:{mode:'scripted-test',async chat({messages,tools}){calls++;if(tools.length&&!messages.some(m=>m.role==='tool'))return {content:'',toolCalls:[{id:'fixture-1',type:'function',function:{name:'specialist',arguments:JSON.stringify({request:'Review the synthetic club brief.'})}}]};return {content:tools.length?'Synthetic plan; no real inference.':'Synthetic specialist contribution.',toolCalls:[]};}},includeLocalContributions:true});
assert.equal(calls,3);assert.equal(result.agentCalls,2);assert.equal(result.localContributions[0].role,'specialist');
const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(graph.definition)))),b=>b.toString(16).padStart(2,'0')).join('');
const record=createExecutionRecord({mode:'byok',graph:null,result:{agentCalls:result.agentCalls,modelCalls:result.modelCalls,boundRootGraphDigest:digest,localComposition:{...graph.identity,completedRoles:graph.identity.roles}},activity:{tools:1}});
assert.equal(record.profile,'sutra-execution-record/v2');assert.equal(record.publication,null);
await assert.rejects(loadComposedStarter({...selected,digests:{...selected.digests,definition:'0'.repeat(64)}}));
const fixturePack=JSON.parse(await (await import('node:fs/promises')).readFile(new URL('./examples/deadline-fixture-pack.json',import.meta.url),'utf8'));
const expected=JSON.parse(await (await import('node:fs/promises')).readFile(new URL('./examples/deadline-expected.json',import.meta.url),'utf8'));
const offline=await reevaluateFixturePack(fixturePack,{answerText:expected.answerText});
assert.deepEqual(offline.answer.matched,expected.matched);
console.log(JSON.stringify({example:'detached-workspace-sdk',localRevision:true,scriptedModelCalls:calls,actualProviderRequests:0,offlineModelCalls:offline.modelCalls,offlineNetworkCalls:offline.networkCalls,fixtureMatched:offline.answer.matched.length,qualification:'controlled-fixture',note:'Synthetic execution record and fixture checks only; not live provider evidence.'}));
