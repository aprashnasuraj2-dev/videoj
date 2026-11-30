import test from 'node:test';
import assert from 'node:assert/strict';
import {createWebAccess,admitPublicWebUrl,validateResearchAnswer} from '../web-access.js';
import {runNetwork,compileNetwork} from '../index.js';

const url='https://example.org/article';
const text='This exact excerpt is a source claim, not verified truth.';
const host=(overrides={})=>({allowExternalResearch:true,search:async()=>[{url,title:'Source',snippet:'Unverified lead'}],read:async()=>({url,text}),...overrides});
const parse=JSON.parse;

test('web discovery cannot be cited as evidence; admitted reads create exact receipts',async()=>{
 const c=createWebAccess(host());
 const discovery=parse(await c.callTool('search_web',{query:'new question'}));
 assert.equal(discovery.status,'discovery_only');assert.equal(c.snapshot().receipts.length,0);
 assert.throws(()=>validateResearchAnswer(JSON.stringify({claims:[{kind:'source_claim',text:'A claim',citations:[{sourceId:'web-1',quote:text}]}]}),[]),e=>e.code==='WEB_CITATION_INVALID');
 const read=parse(await c.callTool('read_web_source',{sourceId:discovery.sources[0].sourceId}));
 assert.equal(read.receipt.verification,'retrieved_source_claim');assert.equal(read.receipt.excerpt,text);assert.match(read.receipt.excerptSha256,/^[a-f0-9]{64}$/);
 const checked=validateResearchAnswer(JSON.stringify({claims:[{kind:'source_claim',text:'A claim',citations:[{sourceId:'web-1',quote:text}]}]}),c.snapshot().receipts);
 assert.equal(checked.truthStatus,'unverified');assert.equal(checked.verification,'quotation_integrity_only');
});

test('arbitrary, private-looking and undiscovered URLs never become read capabilities',async()=>{
 for(const bad of ['http://example.org','https://127.0.0.1/','https://[::1]/','https://10.1/','https://admin.internal/','https://foo.localhost/','https://example.org:444/','https://user@example.org/','https://example.org\\@evil.org/'])assert.equal(admitPublicWebUrl(bad),null,bad);
 let reads=0;
 const c=createWebAccess(host({search:async()=>[{url:'https://127.0.0.1/admin',title:'bad'},{url,title:'Good'}],read:async()=>{reads++;return {url,text};}}));
 const d=parse(await c.callTool('search_web',{query:'test'}));assert.equal(d.sources.length,1);
 assert.equal(parse(await c.callTool('read_web_source',{sourceId:'web-2'})).code,'WEB_UNKNOWN_SOURCE');assert.equal(reads,0);
 await assert.rejects(c.callTool('read_web_source',{sourceId:'web-1',url:'https://evil.org'}),e=>e.code==='WEB_ARGUMENTS');assert.equal(reads,0);
});

test('web budget, duplicate queries, hostile accessor input and cancellation fail closed',async()=>{
 let calls=0;
 const c=createWebAccess(host({maxCalls:3,search:async()=>{calls++;return [{url,title:'Good'}];}}));
 await c.callTool('search_web',{query:'first'});await c.callTool('search_web',{query:'FIRST'});await c.callTool('read_web_source',{sourceId:'web-1'});
 assert.equal(parse(await c.callTool('search_web',{query:'second'})).code,'WEB_BUDGET');assert.equal(c.snapshot().providerCalls,2);assert.equal(calls,1);
 let getter=0;const hostile=createWebAccess(host({search:async()=>[{get url(){getter++;return url;},title:'Bad'}]}));
 assert.equal(parse(await hostile.callTool('search_web',{query:'x'})).code,'WEB_RESPONSE');assert.equal(getter,0);
 let deliver,entered;const ready=new Promise(r=>entered=r),abort=new AbortController();
 const pendingHost=createWebAccess(host({read:()=>{entered();return new Promise(r=>deliver=r);}}),{signal:abort.signal});
 await pendingHost.callTool('search_web',{query:'x'});
 const pending=pendingHost.callTool('read_web_source',{sourceId:'web-1'});await ready;abort.abort();
 await assert.rejects(pending,e=>e.code==='WEB_CANCELLED');deliver({url,text});
});

const graph={metadata:{description:'Bounded research'},max_steps:4,tools:[{name:'researcher',function:{description:'Research',parameters:{type:'object',properties:{request:{type:'string'}},required:['request'],additionalProperties:false}},instructions:'Investigate only with explicitly offered read-only web tools.',tools:[{url:'/api/web-tools'}]}]};
test('modern runtime requires an explicit host grant before model-directed search/read',async()=>{
 assert.throws(()=>compileNetwork(graph,{name:'research',frontMan:'researcher'}));assert.doesNotThrow(()=>compileNetwork(graph,{name:'research',frontMan:'researcher',allowWebTools:true}));
 const networkCalls=[];
 const model={mode:'scripted-test',chat({messages,tools}){
  assert.deepEqual(tools.map(x=>x.function.name).sort(),['mcp_read_web_source','mcp_search_web']);
  const prior=messages.filter(m=>m.role==='tool');
  if(prior.length===2)return {content:'fixture result only',toolCalls:[]};
  const name=prior.length?'mcp_read_web_source':'mcp_search_web';
  const args=prior.length?{sourceId:parse(prior[0].content).sources[0].sourceId}:{query:'specific public query'};
  return {content:'',toolCalls:[{id:'call-'+prior.length,type:'function',function:{name,arguments:JSON.stringify(args)}}]};
 }};
 const result=await runNetwork({definition:graph,name:'research',frontMan:'researcher',request:'research',model,webTools:host({search:async q=>{networkCalls.push(q);return [{url,title:'Source'}];},read:async u=>{networkCalls.push(u);return {url,text};}})});
 assert.deepEqual(networkCalls,['specific public query',url]);assert.equal(result.webResearch.receipts.length,1);assert.equal(result.webResearch.receipts[0].verification,'retrieved_source_claim');
});
