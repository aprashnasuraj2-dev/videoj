import test from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,stat,copyFile,writeFile,symlink,readdir,chmod} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createCheckpointWriter,inspectCheckpoint,consumeCheckpointFile} from '../research-checkpoint.js';
test('atomic checkpoint binds digest and carries no restart authorization',async()=>{
 const parent=await mkdtemp(join(tmpdir(),'sutra-research-')),dir=join(parent,'session');
 try{
  const write=await createCheckpointWriter(dir),s={schema:'sutra-autonomous-research-checkpoint/v1',authority:'NONE',sessionId:'s1',sequence:1,pending:{state:'dispatch_unknown'}};
  await write(s);await write({...s,sequence:2});const path=join(dir,'checkpoint.json'),raw=await readFile(path,'utf8'),e=JSON.parse(raw);
  const restored=inspectCheckpoint(raw,e.digest);assert.equal(restored.checkpoint.sequence,2);assert.equal(restored.canAutomaticallyResume,false);
  assert.throws(()=>inspectCheckpoint(raw,'wrong'),/DIGEST/);assert.throws(()=>inspectCheckpoint(JSON.stringify({...e,payload:e.payload+' '}),e.digest),/DIGEST/);
  await assert.rejects(write({...s,sequence:1}),/STATE/);assert.equal((await stat(path)).mode&0o777,0o600);
  await assert.rejects(createCheckpointWriter(dir));
 }finally{await rm(parent,{recursive:true,force:true});}
});

test('same checkpoint file and digest can be consumed by at most one local operator',async()=>{
 const parent=await mkdtemp(join(tmpdir(),'sutra-research-')),dir=join(parent,'session');
 try{
  const write=await createCheckpointWriter(dir),pin=await write({schema:'sutra-autonomous-research-checkpoint/v1',authority:'NONE',sessionId:'s1',sequence:1,pending:null,state:'paused'});
  const path=join(dir,'checkpoint.json'),results=await Promise.allSettled([consumeCheckpointFile(path,pin),consumeCheckpointFile(path,pin)]);
  assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
  await assert.rejects(consumeCheckpointFile(path,pin));
 }finally{await rm(parent,{recursive:true,force:true});}
});

const paused={schema:'sutra-autonomous-research-checkpoint/v1',authority:'NONE',sessionId:'s1',sequence:1,pending:null,state:'paused'};
const pack=payload=>{const pin='sha256:'+createHash('sha256').update(payload).digest('hex');return {pin,text:JSON.stringify({schema:'sutra-checkpoint-envelope/v1',digest:pin,payload})};};
const valid=JSON.stringify(paused);
for(const [name,payload] of [
 ['duplicate authority',valid.replace('"authority":"NONE"','"authority":"APPROVED","authority":"NONE"')],
 ['escaped duplicate',valid.replace('"authority":"NONE"','"auth\\u006frity":"NONE","authority":"NONE"')],
 ['nested duplicate',valid.replace('"pending":null','"pending":{"x":1,"x":2}')],
 ['prototype member',valid.replace('"pending":null','"pending":{"__proto__":{}}')],
 ['constructor member',valid.replace('"pending":null','"pending":{"constructor":{}}')],
 ['nonfinite number',valid.replace('"sequence":1','"sequence":1e999')],
 ['deep nesting',valid.replace('"pending":null','"pending":'+'['.repeat(43)+'0'+']'.repeat(43))],
 ['trailing value',valid+'{}'],
 ['bad escape',valid.replace('"s1"','"\\q"')],
 ['wrong schema',valid.replace('sutra-autonomous-research-checkpoint/v1','wrong')],
 ['wrong authority',valid.replace('"NONE"','"APPROVED"')],
 ['array root','[]'],
 ['null root','null']
])test('checkpoint refuses '+name,()=>{const {text,pin}=pack(payload);assert.throws(()=>inspectCheckpoint(text,pin));});
test('duplicate outer envelope key and undeclared envelope fields refuse',()=>{
 const {text,pin}=pack(valid);assert.throws(()=>inspectCheckpoint(text.replace('"digest":','"digest":"bad","digest":'),pin));
 assert.throws(()=>inspectCheckpoint(JSON.stringify({...JSON.parse(text),extra:true}),pin));
});
test('strict checkpoint view freezes nested data and never restores authority',()=>{const {text,pin}=pack(JSON.stringify({...paused,metadata:{value:[1,2]}}));const v=inspectCheckpoint(text,pin);assert.equal(v.canAutomaticallyResume,false);assert.ok(Object.isFrozen(v.checkpoint.metadata.value));});
async function setup(t){const parent=await mkdtemp(join(tmpdir(),'sutra-checkpoint-hardening-'));t.after(()=>rm(parent,{recursive:true,force:true}));const dir=join(parent,'session'),write=await createCheckpointWriter(dir);return {dir,write,path:join(dir,'checkpoint.json')};}
test('same pin renamed within one private directory remains consumed',async t=>{
 const {dir,write,path}=await setup(t),pin=await write(paused),alias=join(dir,'renamed.json');await copyFile(path,alias);
 const results=await Promise.allSettled([consumeCheckpointFile(path,pin),consumeCheckpointFile(alias,pin)]);assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
 await assert.rejects(consumeCheckpointFile(alias,pin));assert.equal((await readdir(dir)).filter(x=>x.endsWith('.consumed')).length,1);
});
test('legacy basename marker prevents resumed alias',async t=>{const {dir,write,path}=await setup(t),pin=await write(paused);await writeFile(join(dir,'.old.json.'+pin.slice(7)+'.consumed'),pin);await assert.rejects(consumeCheckpointFile(path,pin),/CONSUMED/);});
test('wrong pin or changed file cannot burn valid resume identity',async t=>{const {dir,write,path}=await setup(t),pin=await write(paused);await assert.rejects(consumeCheckpointFile(path,'sha256:'+'0'.repeat(64)));assert.equal((await readdir(dir)).length,1);const next=await write({...paused,sequence:2});await assert.rejects(consumeCheckpointFile(path,pin));await consumeCheckpointFile(path,next);});
for(const [name,change] of [['running',{state:'running'}],['closed',{state:'closed'}],['unknown',{pending:{state:'dispatch_unknown'}}]])test('cannot consume '+name+' checkpoint',async t=>{const {dir,write,path}=await setup(t),pin=await write({...paused,...change});await assert.rejects(consumeCheckpointFile(path,pin),/STATE/);assert.deepEqual(await readdir(dir),['checkpoint.json']);});
test('source symlink refuses without following target',async t=>{const {dir,write,path}=await setup(t),pin=await write(paused),alias=join(dir,'alias');await symlink(path,alias);await assert.rejects(consumeCheckpointFile(alias,pin));await consumeCheckpointFile(path,pin);});
test('public checkpoint directory refuses consumption',async t=>{const {dir,write,path}=await setup(t),pin=await write(paused);await chmod(dir,0o755);await assert.rejects(consumeCheckpointFile(path,pin),/DIRECTORY/);});
test('invalid snapshot does not wedge writer or adopt foreign session',async t=>{
 const {write,path}=await setup(t);let reads=0;const bad={...paused};Object.defineProperty(bad,'authority',{enumerable:true,get(){reads++;throw Error('getter');}});
 await assert.rejects(write(bad),/STATE/);assert.equal(reads,0);
 const pin=await write(paused);assert.equal(inspectCheckpoint(await readFile(path,'utf8'),pin).checkpoint.sessionId,'s1');
 await assert.rejects(write({...paused,sessionId:'s2'}),/STATE/);await write({...paused,sequence:2});
});
test('writer rejects cycles and serialization hooks before replacing durable bytes',async t=>{
 const {write,path}=await setup(t),pin=await write(paused);const cycle={...paused};cycle.self=cycle;
 for(const bad of [cycle,{...paused,toJSON(){throw Error('hook');}},{...paused,n:Infinity},{...paused,arr:Array(3)}])await assert.rejects(write(bad),/STATE/);
 assert.equal(inspectCheckpoint(await readFile(path,'utf8'),pin).checkpoint.sequence,1);
});
test('same sequence can capture a later legitimate state but plan identity cannot change',async t=>{
 const {write,path}=await setup(t),pin=await write({...paused,planPin:'one'}),next=await write({...paused,planPin:'one',state:'running'});
 assert.notEqual(pin,next);await assert.rejects(write({...paused,planPin:'two'}),/STATE/);assert.equal(inspectCheckpoint(await readFile(path,'utf8'),next).checkpoint.state,'running');
});
