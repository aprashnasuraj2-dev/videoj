// Durable local snapshots. Exact retained pins carry no authority.
import {constants} from 'node:fs';
import {mkdir,open,rename,unlink,lstat,opendir} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {randomUUID} from 'node:crypto';
import {digest} from './research-session.js';
import {decodeCheckpointEnvelope,MAX_CHECKPOINT_BYTES} from './checkpoint-wire.js';
const fail=c=>{throw Object.assign(Error('CHECKPOINT_'+c),{code:'CHECKPOINT_'+c});};
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
async function syncDir(path){const d=await open(path,constants.O_RDONLY|constants.O_DIRECTORY|constants.O_NOFOLLOW);try{await d.sync();}finally{await d.close();}}
async function privateDir(dir){
 const s=await lstat(dir);if(!s.isDirectory()||s.isSymbolicLink()||(s.mode&0o077)!==0||typeof process.getuid==='function'&&s.uid!==process.getuid())fail('DIRECTORY');return s;
}
async function checkDir(dir,identity){const s=await privateDir(dir);if(s.dev!==identity.dev||s.ino!==identity.ino)fail('DIRECTORY_CHANGED');}
async function readExact(path){
 const f=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const s=await f.stat();if(!s.isFile()||s.size<1||s.size>MAX_CHECKPOINT_BYTES)fail('SIZE');
  const b=Buffer.alloc(s.size+1);let n=0;
  while(n<b.length){const r=await f.read(b,n,b.length-n,null);if(!r.bytesRead)break;n+=r.bytesRead;}
  if(n!==s.size)fail('SIZE');
  return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b.subarray(0,n));
 }finally{await f.close();}
}
function snapshotData(value){
 let nodes=0,chars=0;const active=new Set();
 function copy(x,depth){
  if(++nodes>250000||depth>40)fail('STATE');
  if(x===null||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x))return x;
  if(typeof x==='string'){chars+=x.length;if(chars>MAX_CHECKPOINT_BYTES||/[\ud800-\udfff]/u.test(x))fail('SIZE');return x;}
  if(!x||typeof x!=='object'||active.has(x))fail('STATE');active.add(x);
  let out;
  if(Array.isArray(x)){
   if(Object.getPrototypeOf(x)!==Array.prototype||x.length>250000||Reflect.ownKeys(x).length!==x.length+1)fail('STATE');
   out=[];for(let i=0;i<x.length;i++){const d=Object.getOwnPropertyDescriptor(x,String(i));if(!d?.enumerable||!Object.hasOwn(d,'value'))fail('STATE');out.push(copy(d.value,depth+1));}
  }else{
   if(![Object.prototype,null].includes(Object.getPrototypeOf(x)))fail('STATE');out=Object.create(null);
   for(const k of Reflect.ownKeys(x)){const d=Object.getOwnPropertyDescriptor(x,k);if(typeof k!=='string'||['__proto__','constructor','prototype','toJSON'].includes(k)||!d?.enumerable||!Object.hasOwn(d,'value'))fail('STATE');chars+=k.length;if(chars>MAX_CHECKPOINT_BYTES)fail('SIZE');out[k]=copy(d.value,depth+1);}
  }
  active.delete(x);return out;
 }
 return copy(value,0);
}
export async function createCheckpointWriter(directory){
 if(typeof directory!=='string'||!directory.trim())fail('DIRECTORY');
 const dir=resolve(directory);await mkdir(dir,{mode:0o700});const identity=await privateDir(dir);await syncDir(dir);await syncDir(dirname(dir));
 let last=-1,sessionId,planPin,active=false,uncertain=false;
 return async snapshot=>{
  if(active||uncertain)fail('STATE');active=true;
  let fd,tmp,published=false;
  try{
   const data=snapshotData(snapshot);
   if(data?.schema!=='sutra-autonomous-research-checkpoint/v1'||data.authority!=='NONE'||typeof data.sessionId!=='string'||!data.sessionId||!Number.isSafeInteger(data.sequence)||data.sequence<0||data.sequence<last||sessionId!==undefined&&(data.sessionId!==sessionId||data.planPin!==planPin))fail('STATE');
   const payload=JSON.stringify(data),pin=digest(payload),envelope=JSON.stringify({schema:'sutra-checkpoint-envelope/v1',digest:pin,payload})+'\n';
   if(Buffer.byteLength(envelope)>MAX_CHECKPOINT_BYTES)fail('SIZE');
   await checkDir(dir,identity);tmp=join(dir,'checkpoint.tmp-'+randomUUID());
   fd=await open(tmp,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);await fd.writeFile(envelope,'utf8');await fd.sync();await fd.close();fd=undefined;
   await checkDir(dir,identity);
   // Any rename attempt can be ambiguous if the host loses the acknowledgement.
   published=true;await rename(tmp,join(dir,'checkpoint.json'));await syncDir(dir);await checkDir(dir,identity);
   last=data.sequence;sessionId=data.sessionId;planPin=data.planPin;return pin;
  }catch(e){if(published)uncertain=true;throw e;}
  finally{try{if(fd)await fd.close();if(tmp)await unlink(tmp).catch(()=>{});}finally{active=false;}}
 };
}
export function inspectCheckpoint(text,expectedDigest){
 const p=decodeCheckpointEnvelope(text,expectedDigest);
 return freeze({checkpoint:p,authority:'NONE',canAutomaticallyResume:false,eligibleForFreshApproval:p.state==='paused'&&p.pending===null});
}
// Same private directory, same exact pin, regardless of filename. Different
// directories or external rollback remain outside this local fence.
export async function consumeCheckpointFile(file,expectedDigest){
 if(typeof file!=='string'||!file.trim()||typeof expectedDigest!=='string'||!/^sha256:[0-9a-f]{64}$/.test(expectedDigest))throw Error('RESUME_PIN');
 const source=resolve(file),dir=dirname(source),identity=await privateDir(dir),pin=expectedDigest.slice(7),marker=join(dir,'.'+pin+'.consumed');
 const inspected=inspectCheckpoint(await readExact(source),expectedDigest);
 if(!inspected.eligibleForFreshApproval)fail('STATE');
 // Preserve compatibility with all old basename-bound markers in this
 // directory; refuse excessive directories rather than skip the scan.
 const entries=await opendir(dir);let count=0;
 for await(const entry of entries){if(++count>10000)fail('DIRECTORY_LIMIT');if(entry.name.endsWith('.'+pin+'.consumed'))fail('CONSUMED');}
 await checkDir(dir,identity);
 const fd=await open(marker,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
 try{await fd.writeFile(expectedDigest+'\n','utf8');await fd.sync();}finally{await fd.close();}
 await syncDir(dir);await checkDir(dir,identity);
 return Object.freeze({kind:'sutra-local-checkpoint-consumed/v1'});
}
