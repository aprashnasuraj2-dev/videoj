// Trusted local host only; never imported by the portable browser.
// Marker presence consumes a logical invocation forever within this directory.
import {constants} from 'node:fs';
import {mkdir,lstat,open,statfs} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
const PIN=/^sha256:[a-f0-9]{64}$/,CALL=/^call_[a-f0-9]{32}$/,PROFILE='sutra-local-invocation-fence/v1';
const fail=c=>{const e=Error('Invocation fence refused ('+c+').');e.code=c;throw e;};
const own=(x,k)=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value');};
function key(input){
 if(!input||typeof input!=='object'||![Object.prototype,null].includes(Object.getPrototypeOf(input))||Reflect.ownKeys(input).length!==2||!['version','invocationId'].every(k=>own(input,k)))fail('CLAIM_SHAPE');
 const {version,invocationId}=input;
 if(typeof version!=='string'||!PIN.test(version)||typeof invocationId!=='string'||!CALL.test(invocationId))fail('CLAIM_ID');
 return 'claim-'+version.slice(7)+'-'+invocationId.slice(5);
}
const pathOf=directory=>{
 if(process.platform!=='linux'||typeof directory!=='string'||!directory.trim())fail('PLATFORM_OR_PATH');
 return resolve(directory);
};
async function syncDir(dir){
 const f=await open(dir,constants.O_RDONLY|constants.O_DIRECTORY|constants.O_NOFOLLOW);
 try{await f.sync();}finally{await f.close();}
}
async function verifyDirectory(dir){
 const s=await lstat(dir);
 if(!s.isDirectory()||s.isSymbolicLink()||(s.mode&0o077)!==0||s.uid!==process.getuid())fail('PRIVATE_DIRECTORY');
 const fs=await statfs(dir);
 if((BigInt(fs.type)&0xffffffffn)!==0xef53n)fail('FILESYSTEM');
 return s;
}
export async function createLocalInvocationFence(directory){
 const dir=pathOf(directory);await mkdir(dir,{mode:0o700});await verifyDirectory(dir);
 await syncDir(dir);await syncDir(dirname(dir));return openLocalInvocationFence(dir);
}
export async function openLocalInvocationFence(directory){
 const dir=pathOf(directory),identity=await verifyDirectory(dir);
 const check=async()=>{const s=await verifyDirectory(dir);if(s.dev!==identity.dev||s.ino!==identity.ino)fail('DIRECTORY_CHANGED');};
 return Object.freeze({profile:PROFILE,
  async claim(input){
   const name=key(input);await check();let fd;
   try{fd=await open(join(dir,name),constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);}
   catch(e){if(e?.code==='EEXIST')return false;throw e;}
   // Empty/partial marker after process death is consumed, not repaired.
   try{await fd.writeFile(PROFILE+'\n','ascii');await fd.sync();}finally{await fd.close();}
   await syncDir(dir);await check();return true;
  },
  async inspect(input){
   const name=key(input);await check();
   try{await lstat(join(dir,name));return Object.freeze({state:'CONSUMED_OR_UNKNOWN',authority:'NONE'});}
   catch(e){if(e?.code==='ENOENT')return Object.freeze({state:'NOT_FOUND',authority:'NONE'});throw e;}
  }
 });
}
