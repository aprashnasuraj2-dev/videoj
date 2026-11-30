import test from 'node:test';
import assert from 'node:assert/strict';
import {readQuotaReply} from '../quota-transport.js';

const lease='00000000-0000-4000-8000-000000000321';
const signal=()=>AbortSignal.timeout(1000);
const quota=(handler)=>({fetch:handler});

test('strict quota transport admits research and browser reserve/release routes with exact wire shapes',async()=>{
 const seen=[];const q=quota(async(input,init)=>{
  const u=new URL(typeof input==='string'?input:input.url),body=JSON.parse(init.body);seen.push({path:u.pathname,body,redirect:init.redirect});
  if(u.pathname.endsWith('-reserve'))return Response.json({allowed:true,lease});
  return Response.json({released:true});
 });
 for(const p of ['/research-reserve','/browser-reserve']){
  const r=await readQuotaReply(q,p,{clientKey:'a'.repeat(64),day:'2026-11-30',admitUntil:Date.now()+1000},signal());
  assert.equal(r.status,200);assert.equal(r.data.lease,lease);
 }
 for(const p of ['/research-release','/browser-release']){
  const r=await readQuotaReply(q,p,{lease},signal());assert.deepEqual(r,{status:200,data:{released:true}});
 }
 assert.deepEqual(seen.map(x=>x.path),['/research-reserve','/browser-reserve','/research-release','/browser-release']);
 assert.ok(seen.every(x=>x.redirect==='manual'));
});

test('strict quota transport still rejects unknown routes before Durable Object contact',async()=>{
 let calls=0;const q=quota(async()=>{calls++;return Response.json({allowed:true,lease});});
 await assert.rejects(readQuotaReply(q,'/browser-admin',{x:1},signal()),/Quota path/);assert.equal(calls,0);
});

test('browser quota responses fail closed on malformed success shapes',async()=>{
 for(const bad of [{allowed:true},{allowed:true,lease,extra:true},{released:true,extra:true},{allowed:false,lease}]){
  const reserve='allowed' in bad&&'lease' in bad;
  await assert.rejects(readQuotaReply(quota(async()=>Response.json(bad)),reserve?'/browser-reserve':'/browser-release',reserve?{clientKey:'a'.repeat(64)}:{lease},signal()));
 }
});
