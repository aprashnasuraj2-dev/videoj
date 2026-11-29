import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import pg from 'pg';
import {openOperationAuthority} from '../../sutra-inference/storage/postgres-operation-authority.mjs';
const url=process.env.SUTRA_TEST_POSTGRES;
if(!url||new URL(url).pathname!=='/sutra_ci'||!['127.0.0.1','localhost'].includes(new URL(url).hostname))throw Error('Disposable loopback sutra_ci required');
const pool=new pg.Pool({connectionString:url,max:16});
const pin=n=>'sha256:'+n.toString(16).padStart(64,'0');
const principal=pin(1),other=pin(2),investigation=pin(3);
let counter=0;
async function fixture(maxActive=1){
 const namespace='operation-test-'+(++counter);
 for(const [kind,key] of [['global','global'],['provider','fixture'],['principal',principal],['principal',other],['investigation',investigation],['operation','source-read']])
  await pool.query('INSERT INTO sutra_operations.scopes(namespace,kind,scope_key,max_calls,max_units,max_active) VALUES($1,$2,$3,10,100,$4)',[namespace,kind,key,maxActive]);
 const open=(p=principal)=>openOperationAuthority(pool,{namespace,principalPin:p,leaseMs:300000});
 const request=n=>({operationId:pin(n),investigationPin:investigation,provider:'fixture',kind:'source-read',requestPin:pin(4),units:1});
 const usage=async()=>(await pool.query('SELECT kind,scope_key,used_calls,used_units::int AS units,active FROM sutra_operations.scopes WHERE namespace=$1 ORDER BY kind,scope_key',[namespace])).rows;
 const expire=async id=>pool.query("UPDATE sutra_operations.operations SET expires_at=clock_timestamp()-interval '1 second' WHERE namespace=$1 AND operation_id=$2",[namespace,id]);
 return {namespace,open,request,usage,expire};
}
test.before(async()=>{
 await pool.query(await readFile(new URL('../../sutra-inference/storage/postgres-operation-schema.sql',import.meta.url),'utf8'));
 await pool.query('TRUNCATE sutra_operations.operations,sutra_operations.scopes');
});
test.after(()=>pool.end());
test('atomic five-scope debit, collision refusal, owner and capability isolation',async()=>{
 const f=await fixture(),a=f.open(),b=f.open(other),id=f.request(10);
 const caps=await Promise.all(Array.from({length:8},()=>f.open().reserve(id)));
 assert.equal(caps.filter(Boolean).length,1);
 // The winning instance is deliberately lost. It cannot be recreated.
 assert.equal(await a.reserve(id),null);assert.equal(await b.reserve(id),null);
 await assert.rejects(b.status(id.operationId),{code:'NOT_FOUND'});
 await assert.rejects(a.begin(caps.find(Boolean)),{code:'CAPABILITY'});
 const before=await f.usage();
 assert.equal(before.filter(x=>x.used_calls===1&&x.units===1&&x.active===1).length,5);
 await assert.rejects(b.reserve(f.request(11)),{code:'QUOTA_OR_POLICY'});
 assert.deepEqual(await f.usage(),before);
});
test('renewal, expiration and irreversible identity',async()=>{
 const f=await fixture(),a=f.open(),id=f.request(20),cap=await a.reserve(id);
 assert.equal((await a.renew(cap)).state,'reserved');
 await f.expire(id.operationId);
 await assert.rejects(a.begin(cap),{code:'STATE'});
 assert.equal((await a.status(id.operationId)).state,'not_contacted');
 assert.equal(await a.reserve(id),null);
 assert.equal((await f.usage()).filter(x=>x.used_calls===1&&x.active===0).length,5);
 const next=await a.reserve(f.request(21));assert.ok(next);
 assert.equal((await a.cancel(next)).state,'not_contacted');
});
test('dispatch is one-use, expiry retains unknown capacity, exact settlement only',async()=>{
 const f=await fixture(),a=f.open(),id=f.request(30),cap=await a.reserve(id);
 assert.equal((await a.begin(cap)).state,'dispatching');
 await assert.rejects(a.begin(cap),{code:'STATE'});
 await f.expire(id.operationId);assert.equal(await a.reap(),1);
 assert.equal((await f.open().status(id.operationId)).state,'unknown');
 await assert.rejects(a.cancel(cap),{code:'STATE'});
 await assert.rejects(f.open().reserve(f.request(31)),{code:'QUOTA_OR_POLICY'});
 assert.equal((await a.settle(cap,pin(5))).outcomePin,pin(5));
 assert.equal((await a.settle(cap,pin(5))).state,'settled');
 await assert.rejects(a.settle(cap,pin(6)),{code:'STATE'});
 assert.ok(await a.reserve(f.request(31)));
});
async function start(f,id,phase){
 const child=fork(fileURLToPath(new URL('./operation-crash-child.mjs',import.meta.url)),[f.namespace,principal,id.operationId,id.investigationPin,id.requestPin,phase],{stdio:['ignore','ignore','inherit','ipc']});
 const result=Promise.race([once(child,'message').then(([m])=>m),once(child,'exit').then(([code])=>{throw Error('Child exited before claim: '+code);})]);
 return {child,result};
}
async function kill(child){if(child.exitCode!==null||child.signalCode!==null)return;const ended=once(child,'exit');child.kill('SIGKILL');await ended;}
test('independent processes contend; kill before dispatch expires without duplicate effect', {timeout:20000},async()=>{
 const f=await fixture(),id=f.request(40),workers=await Promise.all([start(f,id,'reserved'),start(f,id,'reserved')]);
 try{
  const outcomes=await Promise.all(workers.map(w=>w.result));assert.equal(outcomes.filter(x=>x.admitted).length,1);
 }finally{await Promise.all(workers.map(w=>kill(w.child)));}
 await f.expire(id.operationId);const a=f.open();assert.equal(await a.reap(),1);
 assert.equal((await a.status(id.operationId)).state,'not_contacted');
 assert.equal(await a.reserve(id),null);assert.ok(await a.reserve(f.request(41)));
});
test('SIGKILL after durable dispatch retains unresolved outcome and blocks replacement', {timeout:20000},async()=>{
 const f=await fixture(),id=f.request(50),w=await start(f,id,'dispatching');
 try{assert.equal((await w.result).admitted,true);}finally{await kill(w.child);}
 await f.expire(id.operationId);const a=f.open();assert.equal(await a.reap(),1);
 assert.equal((await a.status(id.operationId)).state,'unknown');
 assert.equal(await a.reserve(id),null);
 await assert.rejects(a.reserve(f.request(51)),{code:'QUOTA_OR_POLICY'});
});


test('explicit unknown transition is immediate, sticky and later exactly settleable',async()=>{
 const f=await fixture(),a=f.open(),id=f.request(60),cap=await a.reserve(id);
 assert.equal((await a.begin(cap)).state,'dispatching');
 assert.equal((await a.unknown(cap)).state,'unknown');
 assert.equal((await a.unknown(cap)).state,'unknown');
 assert.equal((await a.status(id.operationId)).state,'unknown');
 assert.equal(await f.open().reserve(id),null,'same operation identity cannot be re-admitted');
 await assert.rejects(f.open().reserve(f.request(61)),{code:'QUOTA_OR_POLICY'});
 assert.equal((await a.settle(cap,pin(7))).state,'settled');
 assert.equal((await a.settle(cap,pin(7))).outcomePin,pin(7));
 assert.ok(await f.open().reserve(f.request(61)),'settlement releases active capacity but never refunds used calls');
});
