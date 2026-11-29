import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,mkdir,writeFile,symlink,rename,readdir,readFile,chmod} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {createLocalInvocationFence,openLocalInvocationFence} from '../local-invocation-fence.mjs';
import {createProtocolWorkspace} from '../protocol-workspace.js';
import {prepareAuthorizedProviderTask} from '../authorized-routing.js';
import {createDisclosureConsentInspector} from '../../sutra-consent/index.js';
const version='sha256:'+'a'.repeat(64),invocationId='call_'+'1'.repeat(32),key={version,invocationId};
const marker='claim-'+version.slice(7)+'-'+invocationId.slice(5);
const limits={maxCalls:5,maxInputBytes:100000,maxOutputTokens:512,maxConcurrent:2};
const response={choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:'proposal'}}],usage:{completion_tokens:1}};
const consent=()=>createDisclosureConsentInspector({decide:()=> 'allow'});
async function setup(t){const dir=await mkdtemp(join(tmpdir(),'sutra-invocation-'));t.after(()=>rm(dir,{recursive:true,force:true}));const path=join(dir,'fence');return {dir,path,fence:await createLocalInvocationFence(path)};}
function fixture(guard,exchange,clock=()=>0){
 let seed=1;const seen=[];
 const workspace=createProtocolWorkspace({connections:[{id:'local',label:'Local',protocol:'openai-compatible-json',endpoint:'http://127.0.0.1:11434/api',transportClass:'local',models:['m']},{id:'remote',label:'Remote',protocol:'openai-compatible-json',endpoint:'https://api.example.com/v1/chat',transportClass:'hosted',models:['m']}],globalLimits:limits,defaultProfileLimits:limits,dispatchGuard:guard,leaseTicks:5,clock,randomBytes:n=>new Uint8Array(n).fill(seed++),exchange:async req=>{seen.push(req.connectionId);return exchange?exchange(req):{status:200,bodyText:JSON.stringify(response)};}});
 const a=workspace.addProfile({providerId:'local',label:'Local',credential:'synthetic-local-key'}),b=workspace.addProfile({providerId:'remote',label:'Remote',credential:'synthetic-remote-key'});
 const config={workspace,routes:[{id:'local',handle:a.handle,model:'m',capabilities:['expression'],priority:0},{id:'remote',handle:b.handle,model:'m',capabilities:['expression'],priority:1}],capability:'expression',operation:{question:'bounded question'},disclosure:['question'],version,invocationId,maxOutputTokens:32};
 return {workspace,seen,config,a,b};
}
const dispatch=p=>p.execute({approvedPlanPin:p.planPin,consentInspector:consent()});
test('durable fence persists claim without wire or credential and refuses duplicate after reopen',async t=>{
 const {path,fence}=await setup(t);assert.equal((await fence.inspect(key)).state,'NOT_FOUND');
 assert.equal(await fence.claim(key),true);assert.equal(await fence.claim(key),false);
 const again=await openLocalInvocationFence(path);assert.equal(await again.claim(key),false);
 assert.deepEqual(await again.inspect(key),{state:'CONSUMED_OR_UNKNOWN',authority:'NONE'});
 assert.deepEqual(await readdir(path),[marker]);assert.equal(await readFile(join(path,marker),'utf8'),'sutra-local-invocation-fence/v1\n');
 assert.equal(await again.claim({...key,invocationId:'call_'+'2'.repeat(32)}),true);
 assert.equal(await again.claim({...key,version:'sha256:'+'b'.repeat(64)}),true);
});
for(const [i,label,make] of [[1,'empty',p=>writeFile(p,'')],[2,'partial',p=>writeFile(p,'partial')],[3,'symlink',p=>symlink('/nonexistent-sutra-target',p)],[4,'directory',p=>mkdir(p)]])test(label+' marker consumes key without repair',async t=>{
 const {path,fence}=await setup(t),id='call_'+String(i).repeat(32),p=join(path,'claim-'+version.slice(7)+'-'+id.slice(5));await make(p);
 assert.equal(await fence.claim({version,invocationId:id}),false);assert.equal((await fence.inspect({version,invocationId:id})).state,'CONSUMED_OR_UNKNOWN');
});
for(const [label,input] of [['null',null],['array',[]],['empty',{}],['extra',{...key,extra:true}],['traversal',{...key,version:'../x'}],['uppercase',{...key,version:version.toUpperCase()}],['bad-call',{...key,invocationId:'../x'}],['long-call',{...key,invocationId:invocationId+'0'}],['number',{...key,invocationId:3}],['prototype',Object.create(key)]])test('invalid claim '+label+' refuses without a marker',async t=>{
 const {path,fence}=await setup(t);await assert.rejects(fence.claim(input));await assert.rejects(fence.inspect(input));assert.deepEqual(await readdir(path),[]);
});
test('getter is never executed',async t=>{const {fence}=await setup(t);let accessed=0;const input={invocationId};Object.defineProperty(input,'version',{enumerable:true,get(){accessed++;return version;}});await assert.rejects(fence.claim(input));assert.equal(accessed,0);});
test('private directory fence detects symlinks, permission and inode replacement',async t=>{
 const {dir,path,fence}=await setup(t);const link=join(dir,'link');await symlink(path,link);
 await assert.rejects(openLocalInvocationFence(link),e=>e.code==='PRIVATE_DIRECTORY');await chmod(path,0o755);
 await assert.rejects(fence.claim(key),e=>e.code==='PRIVATE_DIRECTORY');await chmod(path,0o700);await rename(path,path+'-old');await mkdir(path,{mode:0o700});
 await assert.rejects(fence.claim(key),e=>e.code==='DIRECTORY_CHANGED');assert.deepEqual(await readdir(path),[]);
});
test('six separate processes contend on a durable key',async t=>{
 const {path,fence}=await setup(t),url=new URL('../local-invocation-fence.mjs',import.meta.url).href;
 const script='import {openLocalInvocationFence} from '+JSON.stringify(url)+';const f=await openLocalInvocationFence(process.argv[1]);console.log(await f.claim(JSON.parse(process.argv[2])));';
 const child=()=>new Promise((resolve,reject)=>{const p=spawn(process.execPath,['--input-type=module','-e',script,path,JSON.stringify(key)],{stdio:['ignore','pipe','pipe']});let out='',err='';p.stdout.on('data',x=>out+=x);p.stderr.on('data',x=>err+=x);p.on('error',reject);p.on('close',code=>code===0?resolve(out.trim()):reject(Error(err)));});
 const result=await Promise.all(Array.from({length:6},child));assert.equal(result.filter(x=>x==='true').length,1);assert.equal(result.filter(x=>x==='false').length,5);assert.equal(await fence.claim(key),false);
});
test('real killed process after claim cannot reissue',async t=>{
 const {path,fence}=await setup(t),url=new URL('../local-invocation-fence.mjs',import.meta.url).href;
 const script='import {openLocalInvocationFence} from '+JSON.stringify(url)+';const f=await openLocalInvocationFence(process.argv[1]);if(!await f.claim(JSON.parse(process.argv[2])))process.exit(2);console.log("claimed");setInterval(()=>{},1000);';
 const p=spawn(process.execPath,['--input-type=module','-e',script,path,JSON.stringify(key)],{stdio:['ignore','pipe','pipe']});t.after(()=>p.kill('SIGKILL'));
 await new Promise((resolve,reject)=>{let out='';p.stdout.on('data',x=>{out+=x;if(out.includes('claimed\n'))resolve();});p.on('error',reject);p.on('close',()=>reject(Error('child exited before claim')));});
 const exited=new Promise(resolve=>p.once('close',(_,signal)=>resolve(signal)));p.kill('SIGKILL');assert.equal(await exited,'SIGKILL');assert.equal(await fence.claim(key),false);
});
test('independent workspaces cannot reissue after uncertain dispatch through another provider',async t=>{
 const {path,fence}=await setup(t),a=fixture(fence.claim,()=>{throw Error('unknown transport');}),b=fixture((await openLocalInvocationFence(path)).claim);
 const p=await prepareAuthorizedProviderTask(a.config),q=await prepareAuthorizedProviderTask({...b.config,routes:[b.config.routes[1]]});
 assert.equal(p.plan.dispatchPolicy,'HOST_GUARDED');await assert.rejects(dispatch(p));await assert.rejects(dispatch(q),e=>e.code==='DUPLICATE_DISPATCH');
 assert.deepEqual(a.seen,['local']);assert.deepEqual(b.seen,[]);assert.equal(b.workspace.budgetSnapshot().outcomes['closed-unreconciled'],1);
});
for(const [label,guard,code] of [['duplicate',async()=>false,'DUPLICATE_DISPATCH'],['throw',async()=>{throw Error('private guard failure');},'DISPATCH_GUARD_UNKNOWN'],['undefined',async()=>undefined,'DISPATCH_GUARD_UNKNOWN'],['object',async()=>({ok:true}),'DISPATCH_GUARD_UNKNOWN']])test('guard '+label+' prevents contact and fallback',async()=>{
 const f=fixture(guard),p=await prepareAuthorizedProviderTask(f.config);await assert.rejects(dispatch(p),e=>e.code===code&&!e.message.includes('private guard failure'));assert.deepEqual(f.seen,[]);assert.equal(f.workspace.budgetSnapshot().global.used.calls,1);assert.equal(f.workspace.budgetSnapshot().outcomes['closed-unreconciled'],1);
});
test('guarded workspace refuses unscoped execution',async()=>{const f=fixture(async()=>true);await assert.rejects(f.workspace.execute({handle:f.a.handle,model:'m',inputBytes:1,maxOutputTokens:32,operation:{q:'unscoped'}}),e=>e.code==='INVOCATION');assert.deepEqual(f.seen,[]);});
for(const mode of ['stale','credential','cancel','expired'])test(mode+' during guard blocks contact',async()=>{
 let release,entered;const began=new Promise(r=>entered=r),hold=new Promise(r=>release=r);let current=true,tick=0;
 const controller=new AbortController(),f=fixture(async()=>{entered();return hold;},undefined,()=>tick);
 const p=await prepareAuthorizedProviderTask({...f.config,assertCurrent:()=>{if(!current)throw Error('stale');}});
 const pending=p.execute({approvedPlanPin:p.planPin,consentInspector:consent(),signal:controller.signal});await began;
 if(mode==='stale')current=false;if(mode==='credential')f.workspace.removeProfile(f.a.handle);if(mode==='cancel')controller.abort();if(mode==='expired')tick=5;
 release(true);await assert.rejects(pending);assert.deepEqual(f.seen,[]);assert.equal(f.workspace.budgetSnapshot().global.used.calls,1);
});
test('denied consent never claims; valid consent claims before contact',async()=>{
 let claims=0;const f=fixture(async input=>{claims++;assert.deepEqual(input,key);return true;},()=>{assert.equal(claims,1);return {status:200,bodyText:JSON.stringify(response)}});
 const p=await prepareAuthorizedProviderTask(f.config);await assert.rejects(p.execute({approvedPlanPin:p.planPin,consentInspector:createDisclosureConsentInspector({decide:()=> 'deny'})}),e=>e.code==='CONSENT_DENIED');assert.equal(claims,0);
 const q=await prepareAuthorizedProviderTask(f.config);assert.equal((await dispatch(q)).status,'completed');assert.equal(claims,1);assert.deepEqual(f.seen,['local']);
});
