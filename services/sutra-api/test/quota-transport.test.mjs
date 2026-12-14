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


test('provider-attempt transport admits exact reserve/release shapes and rejects ambiguous replies',async()=>{
 const seen=[];const q=quota(async(input,init)=>{const u=new URL(typeof input==='string'?input:input.url);seen.push({path:u.pathname,body:JSON.parse(init.body),redirect:init.redirect});return u.pathname==='/provider-attempt'?Response.json({allowed:true,lease}):Response.json({released:true});});
 const reserve=await readQuotaReply(q,'/provider-attempt',{clientKey:'a'.repeat(64),provider:'nvidia',day:'2026-12-14',admitUntil:Date.now()+1000},signal());
 assert.deepEqual(reserve,{status:200,data:{allowed:true,lease}});
 const release=await readQuotaReply(q,'/provider-attempt-release',{lease},signal());assert.deepEqual(release,{status:200,data:{released:true}});
 assert.deepEqual(seen.map(x=>x.path),['/provider-attempt','/provider-attempt-release']);assert.ok(seen.every(x=>x.redirect==='manual'));
 for(const bad of [{allowed:true},{allowed:true,lease,extra:true},{released:true,extra:true},{released:false}]){
  const reserveShape=Object.hasOwn(bad,'allowed');
  await assert.rejects(readQuotaReply(quota(async()=>Response.json(bad)),reserveShape?'/provider-attempt':'/provider-attempt-release',reserveShape?{clientKey:'a'.repeat(64),provider:'nvidia'}:{lease},signal()));
 }
});

test('provider health transport accepts only bounded envelope shapes',async()=>{
 const read=await readQuotaReply(quota(async()=>Response.json({providers:[{provider:'nvidia',circuit:'closed'}]})),'/provider-health-read',{providers:['nvidia']},signal());
 assert.equal(read.status,200);assert.equal(read.data.providers.length,1);
 const report=await readQuotaReply(quota(async()=>Response.json({record:{provider:'nvidia',circuit:'closed'}})),'/provider-health-report',{provider:'nvidia',outcome:'success'},signal());
 assert.equal(report.status,200);
 for(const [path,bad] of [['/provider-health-read',{providers:'nvidia'}],['/provider-health-read',{providers:[1,2,3,4,5]}],['/provider-health-read',{providers:[],extra:true}],['/provider-health-report',{record:null}],['/provider-health-report',{record:[],extra:true}]])await assert.rejects(readQuotaReply(quota(async()=>Response.json(bad)),path,{},signal()));
});
