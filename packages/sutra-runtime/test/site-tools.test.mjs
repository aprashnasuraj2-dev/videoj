import test from 'node:test';
import assert from 'node:assert/strict';
import {createSiteMcp,SITE_TOOL_NAMES} from '../site-tools.js';

test('site MCP reads bounded state and requires separate human confirmation for writes',async()=>{
 let question='Original?',proposed;
 const client=createSiteMcp({
  readState:()=>({question,sourceCount:2,authority:'NONE'}),
  reviewLivingVersion:()=>({status:'COMPLETED',versionDigest:'sha256:'+'a'.repeat(64),authority:'NONE'}),
  applyQuestion:async next=>{question=next;return {status:'APPLIED',questionLength:next.length};},
  onProposal:p=>{proposed=p;}
 });
 assert.deepEqual((await client.listTools()).map(x=>x.name),SITE_TOOL_NAMES);
 assert.deepEqual(JSON.parse(await client.callTool('website_read_workspace',{})),{question:'Original?',sourceCount:2,authority:'NONE'});
 assert.deepEqual(JSON.parse(await client.callTool('website_review_living_version',{})),{status:'COMPLETED',versionDigest:'sha256:'+'a'.repeat(64),authority:'NONE'});
 const staged=JSON.parse(await client.callTool('website_propose_question_revision',{question:'Revised?'}));
 assert.equal(staged.status,'REQUIRES_HUMAN_CONFIRMATION');
 assert.equal(question,'Original?');
 assert.equal(proposed.id,staged.proposal.id);
 const applied=await client.confirm(staged.proposal.id);
 assert.deepEqual(applied,{status:'APPLIED',questionLength:8});
 assert.equal(question,'Revised?');
 await assert.rejects(()=>client.confirm(staged.proposal.id),e=>e.code==='SITE_PROPOSAL');
});

test('site MCP rejects malformed proposal arguments and cancellation consumes authority',async()=>{
 let changed=false;
 const client=createSiteMcp({readState:()=>({}),reviewLivingVersion:()=>({status:'NO_CURRENT_LIVING_VERSION'}),applyQuestion:()=>{changed=true;return {status:'APPLIED'};}});
 await assert.rejects(()=>client.callTool('website_propose_question_revision',{question:'',extra:true}),e=>e.code==='SITE_ARGUMENTS');
 const staged=JSON.parse(await client.callTool('website_propose_question_revision',{question:'Valid'}));
 assert.equal(client.cancel(staged.proposal.id),true);
 await assert.rejects(()=>client.confirm(staged.proposal.id),e=>e.code==='SITE_PROPOSAL');
 assert.equal(changed,false);
});
