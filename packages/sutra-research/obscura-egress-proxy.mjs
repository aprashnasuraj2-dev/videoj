// Host-side HTTPS CONNECT allowlisting proxy for the isolated Obscura process.
// The browser namespace has no default route; this proxy is its sole permitted
// network destination. TLS remains end-to-end with the requested public host.
import {createServer} from 'node:http';
import {connect as netConnect} from 'node:net';
import {lookup} from 'node:dns/promises';
import {publicAddress} from '../sutra-inference/public-route-policy.js';

const fail=code=>{throw Object.assign(Error('Obscura egress proxy refused ('+code+').'),{code});};
const HOST=/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const dense=(x,max)=>Array.isArray(x)&&x.length>0&&x.length<=max&&Object.getPrototypeOf(x)===Array.prototype&&Reflect.ownKeys(x).length===x.length+1;
function hosts(xs){
 if(!dense(xs,32))fail('HOSTS');const out=[];
 for(const raw of xs){if(typeof raw!=='string')fail('HOSTS');const x=raw.toLowerCase();if(!HOST.test(x)||out.includes(x))fail('HOSTS');out.push(x);}
 return Object.freeze(out);
}
function answers(raw){
 if(!Array.isArray(raw)||raw.length<1||raw.length>16)fail('DNS');
 const rows=[];
 for(const r of raw){if(!r||typeof r.address!=='string'||![4,6].includes(r.family)||!publicAddress(r.address))fail('DNS_ADDRESS');rows.push({address:r.address,family:r.family});}
 rows.sort((a,b)=>a.family-b.family||(a.address<b.address?-1:a.address>b.address?1:0));
 return rows;
}
export function createObscuraEgressProxy({allowedHosts,resolveAll=host=>lookup(host,{all:true,verbatim:true}),dial=netConnect,maxConnections=64,maxTransferredBytes=32*1024*1024}={}){
 const allow=new Set(hosts(allowedHosts));
 if(typeof resolveAll!=='function'||typeof dial!=='function'||!Number.isSafeInteger(maxConnections)||maxConnections<1||maxConnections>256||!Number.isSafeInteger(maxTransferredBytes)||maxTransferredBytes<65536||maxTransferredBytes>268435456)fail('CONFIG');
 const pinned=new Map(),sockets=new Set();let connections=0,denied=0,up=0,down=0,closed=false;
 const server=createServer((req,res)=>{denied++;res.writeHead(405,{'connection':'close'});res.end();});
 server.on('connect',async(req,client,head)=>{
  if(closed){client.destroy();return;}
  const raw=req.url??'',cut=raw.lastIndexOf(':'),host=cut>0?raw.slice(0,cut).toLowerCase():'',port=Number(raw.slice(cut+1));
  if(!allow.has(host)||port!==443||connections>=maxConnections){denied++;client.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');return;}
  let selected=pinned.get(host);
  try{
   if(!selected){const resolved=answers(await resolveAll(host));selected=Object.freeze(resolved[0]);pinned.set(host,selected);}
  }catch{denied++;client.end('HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n');return;}
  let upstream;try{upstream=dial({host:selected.address,port:443,family:selected.family});}catch{denied++;client.destroy();return;}
  connections++;sockets.add(client);sockets.add(upstream);
  let terminated=false;
  const stop=()=>{if(terminated)return;terminated=true;try{client.destroy();}catch{}try{upstream.destroy();}catch{}sockets.delete(client);sockets.delete(upstream);};
  const charge=(kind,n)=>{if(!Number.isSafeInteger(n)||n<0)return stop();if(kind==='up')up+=n;else down+=n;if(up+down>maxTransferredBytes)stop();};
  client.on('data',b=>charge('up',b.length));upstream.on('data',b=>charge('down',b.length));
  client.once('error',stop);upstream.once('error',stop);client.once('close',stop);upstream.once('close',stop);
  upstream.once('connect',()=>{
   if(terminated)return;
   client.write('HTTP/1.1 200 Connection Established\r\nProxy-Agent: sutra-obscura-egress\r\n\r\n');
   if(head?.length){charge('up',head.length);if(!terminated)upstream.write(head);}
   if(!terminated){client.pipe(upstream);upstream.pipe(client);}
  });
 });
 async function listen(host){
  if(closed||typeof host!=='string')fail('LISTEN');
  await new Promise((resolve,reject)=>{const onError=e=>{server.off('listening',onListen);reject(e);},onListen=()=>{server.off('error',onError);resolve();};server.once('error',onError);server.once('listening',onListen);server.listen(0,host);});
  return server.address().port;
 }
 async function close(){
  if(closed)return;closed=true;for(const s of sockets)try{s.destroy();}catch{}
  await new Promise(resolve=>server.close(()=>resolve()));
 }
 function snapshot(){return Object.freeze({schema:'sutra-obscura-egress/v1',allowedHosts:Object.freeze([...allow]),pinned:Object.freeze([...pinned].map(([hostname,v])=>Object.freeze({hostname,...v}))),connections,denied,upstreamBytes:up,downstreamBytes:down,totalTransferredBytes:up+down,maxTransferredBytes,closed});}
 return Object.freeze({listen,close,snapshot});
}
