// Production-only Obscura boundary for Linux. The Rust renderer runs inside a
// dedicated network namespace with no default route. Its only permitted TCP
// destination is the host-side metering proxy on the veth link.
import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,isAbsolute} from 'node:path';
import {createHash,randomBytes} from 'node:crypto';
import {admitDocumentURL} from './dynamic-public-route-policy.js';
import {digest} from './research-session.js';
import {createObscuraEgressProxy} from './obscura-egress-proxy.mjs';
import {OBSCURA_UPSTREAM_COMMIT} from './obscura-adapter.js';

const exec=promisify(execFile),CAPTURE='JSON.stringify({url:location.href,html:document.documentElement.outerHTML})';
const MAX_STDOUT=393216,MAX_DOM=262144;
const fail=code=>{throw Object.assign(Error('Production Obscura refused ('+code+').'),{code});};
const path=x=>typeof x==='string'&&isAbsolute(x)&&x.length<=1024&&!/[\u0000-\u001f\u007f]/.test(x);
const digestRe=/^[a-f0-9]{64}$/;
const hostRe=/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const cleanHosts=x=>{if(!Array.isArray(x)||x.length>31)return fail('HOSTS');const out=[];for(const h of x){const v=String(h).toLowerCase();if(!hostRe.test(v)||out.includes(v))fail('HOSTS');out.push(v);}return Object.freeze(out);};
const sha256=async file=>'sha256:'+createHash('sha256').update(await readFile(file)).digest('hex');
function privilege(exe,args){
 if(typeof process.getuid==='function'&&process.getuid()===0)return {exe,args};
 return {exe:'/usr/bin/sudo',args:['-n',exe,...args]};
}
async function command(exe,args,timeout=5000){
 const p=privilege(exe,args);try{return await exec(p.exe,p.args,{timeout,windowsHide:true,maxBuffer:65536,env:{PATH:'/usr/sbin:/usr/bin:/sbin:/bin',LANG:'C.UTF-8'}});}catch(e){const x=Error('SANDBOX_SETUP');x.code='SANDBOX_SETUP';x.cause=e;throw x;}
}
function parseTime(text){
 const p=String(text).trim().split('\t');if(p.length!==4)fail('RESOURCE_METRICS');
 const userSeconds=Number(p[0]),systemSeconds=Number(p[1]),maxRssKiB=Number(p[2]),exitCode=Number(p[3]);
 if(![userSeconds,systemSeconds,maxRssKiB,exitCode].every(Number.isFinite)||userSeconds<0||systemSeconds<0||maxRssKiB<0||!Number.isInteger(exitCode))fail('RESOURCE_METRICS');
 return Object.freeze({userSeconds,systemSeconds,maxRssKiB,exitCode});
}
export function createLinuxNamespaceObscuraRunner({maxAddressSpaceBytes=1073741824,maxCpuSeconds=15,maxTransferredBytes=32*1024*1024,caBundlePath}={}){
 if(!Number.isSafeInteger(maxAddressSpaceBytes)||maxAddressSpaceBytes<268435456||maxAddressSpaceBytes>8589934592||!Number.isSafeInteger(maxCpuSeconds)||maxCpuSeconds<2||maxCpuSeconds>60||!Number.isSafeInteger(maxTransferredBytes)||maxTransferredBytes<65536||maxTransferredBytes>268435456||caBundlePath!==undefined&&!path(caBundlePath))fail('SANDBOX_CONFIG');
 return async function run({binaryPath,args,allowedHosts,timeoutMs,signal}={}){
  if(!path(binaryPath)||!Array.isArray(args)||!Array.isArray(allowedHosts)||!Number.isSafeInteger(timeoutMs)||timeoutMs<1000||timeoutMs>20000)fail('SANDBOX_REQUEST');
  if(signal?.aborted)fail('CANCELLED');
  const tag=randomBytes(4).toString('hex'),ns='sutrao-'+tag,hostIf='soh'+tag.slice(0,8),nsIf='son'+tag.slice(0,8),octet=32+(randomBytes(1)[0]%190);
  const hostIp='198.18.'+octet+'.1',nsIp='198.18.'+octet+'.2',dir=await mkdtemp(join(tmpdir(),'sutra-obscura-')),timeFile=join(dir,'time.tsv');
  let proxy=null,configured=false;
  try{
   await command('/usr/sbin/ip',['netns','add',ns]);
   await command('/usr/sbin/ip',['link','add',hostIf,'type','veth','peer','name',nsIf]);
   await command('/usr/sbin/ip',['link','set',nsIf,'netns',ns]);
   await command('/usr/sbin/ip',['addr','add',hostIp+'/30','dev',hostIf]);
   await command('/usr/sbin/ip',['link','set',hostIf,'up']);
   await command('/usr/sbin/ip',['netns','exec',ns,'ip','addr','add',nsIp+'/30','dev',nsIf]);
   await command('/usr/sbin/ip',['netns','exec',ns,'ip','link','set','lo','up']);
   await command('/usr/sbin/ip',['netns','exec',ns,'ip','link','set',nsIf,'up']);
   proxy=createObscuraEgressProxy({allowedHosts,maxTransferredBytes});
   const proxyPort=await proxy.listen(hostIp);
   await command('/usr/sbin/ip',['netns','exec',ns,'iptables','-P','OUTPUT','DROP']);
   await command('/usr/sbin/ip',['netns','exec',ns,'iptables','-A','OUTPUT','-o','lo','-j','ACCEPT']);
   await command('/usr/sbin/ip',['netns','exec',ns,'iptables','-A','OUTPUT','-m','conntrack','--ctstate','ESTABLISHED,RELATED','-j','ACCEPT']);
   await command('/usr/sbin/ip',['netns','exec',ns,'iptables','-A','OUTPUT','-d',hostIp+'/32','-p','tcp','--dport',String(proxyPort),'-j','ACCEPT']);
   configured=true;
   const bwrap=[
    '--unshare-pid','--unshare-ipc','--unshare-uts','--die-with-parent','--new-session','--uid','65534','--gid','65534',
    '--ro-bind','/usr','/usr','--ro-bind-try','/lib','/lib','--ro-bind-try','/lib64','/lib64','--ro-bind-try','/etc/ssl','/etc/ssl',
    '--proc','/proc','--dev','/dev','--tmpfs','/tmp','--dir','/home','--chdir','/tmp',
    '--ro-bind',binaryPath,'/opt/sutra/obscura',
    ...(caBundlePath?['--ro-bind',caBundlePath,'/etc/sutra-ca.pem']:[]),
    '--setenv','HOME','/home','--setenv','PATH','/usr/bin:/bin','--setenv','LANG','C.UTF-8',
    '--setenv','OBSCURA_ALLOW_PRIVATE_NETWORK','0','--setenv','OBSCURA_SCRIPT_DEADLINE_MS','4000',
    ...(caBundlePath?['--setenv','SSL_CERT_FILE','/etc/sutra-ca.pem']:[]),
    '/usr/bin/prlimit','--as='+maxAddressSpaceBytes,'--cpu='+maxCpuSeconds,'--nofile=128','--nproc=32','--',
    '/opt/sutra/obscura',...args,'--proxy','http://'+hostIp+':'+proxyPort
   ];
   const netCmd=['netns','exec',ns,'/usr/bin/time','-f','%U\t%S\t%M\t%x','-o',timeFile,'/usr/bin/bwrap',...bwrap];
   const p=privilege('/usr/sbin/ip',netCmd);
   const stdout=await new Promise((resolve,reject)=>{
    let child;try{child=spawn(p.exe,p.args,{shell:false,stdio:['ignore','pipe','ignore'],windowsHide:true,env:{PATH:'/usr/sbin:/usr/bin:/sbin:/bin',LANG:'C.UTF-8'}});}catch{return reject(Object.assign(Error('spawn'),{code:'OBSCURA_SPAWN'}));}
    let done=false,total=0,chunks=[];const finish=(e,v)=>{if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);e?reject(e):resolve(v);};
    const kill=code=>{try{child.kill('SIGKILL');}catch{}finish(Object.assign(Error(code),{code}));};
    const abort=()=>kill('CANCELLED'),timer=setTimeout(()=>kill('OBSCURA_TIMEOUT'),timeoutMs+1500);timer.unref?.();
    signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)return abort();
    child.on('error',()=>finish(Object.assign(Error('spawn'),{code:'OBSCURA_SPAWN'})));
    child.stdout.on('data',b=>{total+=b.length;if(total>MAX_STDOUT)return kill('OBSCURA_OUTPUT_LIMIT');chunks.push(b);});
    child.on('close',(code,sig)=>{if(done)return;if(code!==0||sig)return finish(Object.assign(Error('exit'),{code:'OBSCURA_EXIT'}));finish(null,Buffer.concat(chunks,total));});
   });
   const metrics=parseTime(await readFile(timeFile,'utf8')),network=proxy.snapshot();
   return Object.freeze({stdout,metrics:Object.freeze({...metrics,addressSpaceLimitBytes:maxAddressSpaceBytes,cpuLimitSeconds:maxCpuSeconds}),network});
  }finally{
   try{await proxy?.close();}catch{}
   if(configured||proxy)try{await command('/usr/sbin/ip',['netns','del',ns]);}catch{}
   else try{await command('/usr/sbin/ip',['netns','del',ns]);}catch{}
   await rm(dir,{recursive:true,force:true}).catch(()=>{});
  }
 };
}
export function createProductionObscuraRenderer({binaryPath,binarySha256,allowedSubresourceHosts=[],runSandbox=createLinuxNamespaceObscuraRunner(),timeoutMs=12000}={}){
 if(!path(binaryPath)||typeof binarySha256!=='string'||!digestRe.test(binarySha256)||typeof runSandbox!=='function'||!Number.isSafeInteger(timeoutMs)||timeoutMs<1000||timeoutMs>20000)fail('OBSCURA_CONFIG');
 const extra=cleanHosts(allowedSubresourceHosts);let active=false;
 return Object.freeze({async render(raw,{signal,allowQuery=false}={}){
  const began=performance.now(),url=admitDocumentURL(raw,{allowQuery});if(signal?.aborted)fail('CANCELLED');if(active)fail('OBSCURA_BUSY');active=true;
  try{
   const actual=await sha256(binaryPath);if(actual!=='sha256:'+binarySha256)fail('BINARY_ATTESTATION');
   const u=new URL(url),allowedHosts=Object.freeze([u.hostname.toLowerCase(),...extra.filter(x=>x!==u.hostname.toLowerCase())]);
   const seconds=Math.max(1,Math.ceil(timeoutMs/1000)),args=['--obey-robots','fetch',url,'--wait-until','domcontentloaded','--timeout',String(seconds),'--wait','1','--eval',CAPTURE,'--quiet'];
   const result=await runSandbox({binaryPath,args,url,allowedHosts,timeoutMs,signal});
   let decoded;try{decoded=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(result.stdout).trim());}catch{fail('OBSCURA_OUTPUT');}
   if(!decoded||decoded.url!==url||typeof decoded.html!=='string')fail('OBSCURA_NAVIGATION');
   const n=Buffer.byteLength(decoded.html);if(n<1||n>MAX_DOM||!/^<html(?:\s|>)/i.test(decoded.html.trimStart()))fail('OBSCURA_DOM_LIMIT');
   if(signal?.aborted)fail('CANCELLED');
   return Object.freeze({url,html:decoded.html,renderedDomDigest:digest(decoded.html),engine:'obscura-production',upstreamCommit:OBSCURA_UPSTREAM_COMMIT,
    binaryAttestation:'sha256_runtime_match',binaryDigest:actual,isolation:'linux-netns+bubblewrap+prlimit',egressPolicy:'exact-host-pinned-connect-proxy/v1',
    subresourceBytesMetered:true,network:result.network,resourceMetrics:result.metrics,durationMs:Math.max(0,Math.round(performance.now()-began)),retrievedAt:new Date().toISOString()});
  }finally{active=false;}
 }});
}
