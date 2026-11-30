import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PassThrough} from 'node:stream';
import {connect} from 'node:net';
import {createObscuraEgressProxy} from '../obscura-egress-proxy.mjs';
import {createProductionObscuraRenderer} from '../obscura-production.mjs';
import {createObscuraEnhancedReader} from '../obscura-adapter.js';
import {admitManifest,authorizeResearch} from '../research-session.js';
import {extractDocument} from '../document-reader.js';

const sha=b=>createHash('sha256').update(b).digest('hex');
async function fixture(t){
 const dir=await mkdtemp(join(tmpdir(),'sutra-obscura-prod-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=join(dir,'obscura'),bytes=Buffer.from('pinned-rust-binary-fixture');await writeFile(file,bytes,{mode:0o555});
 return {file,digest:sha(bytes)};
}
test('production renderer requires exact binary digest and returns isolation/resource evidence',async t=>{
 const f=await fixture(t),seen=[];
 const renderer=createProductionObscuraRenderer({binaryPath:f.file,binarySha256:f.digest,allowedSubresourceHosts:['cdn.public.org'],runSandbox:async request=>{
  seen.push(request);return {stdout:Buffer.from(JSON.stringify({url:'https://news.public.org/',html:'<html><body>rendered</body></html>'})),
   metrics:{userSeconds:.1,systemSeconds:.02,maxRssKiB:12345,exitCode:0,addressSpaceLimitBytes:1073741824,cpuLimitSeconds:15},
   network:{schema:'sutra-obscura-egress/v1',allowedHosts:request.allowedHosts,connections:2,denied:1,totalTransferredBytes:4096,maxTransferredBytes:33554432}};
 }});
 const out=await renderer.render('https://news.public.org/');
 assert.equal(out.binaryAttestation,'sha256_runtime_match');assert.equal(out.binaryDigest,'sha256:'+f.digest);
 assert.equal(out.subresourceBytesMetered,true);assert.equal(out.isolation,'linux-netns+bubblewrap+prlimit');assert.equal(out.network.totalTransferredBytes,4096);
 assert.deepEqual(seen[0].allowedHosts,['news.public.org','cdn.public.org']);assert.ok(seen[0].args.includes('--obey-robots'));
});
test('binary mismatch refuses before sandbox execution',async t=>{
 const f=await fixture(t);let runs=0;
 const renderer=createProductionObscuraRenderer({binaryPath:f.file,binarySha256:'0'.repeat(64),runSandbox:async()=>{runs++;}});
 await assert.rejects(renderer.render('https://news.public.org/'),e=>e.code==='BINARY_ATTESTATION');assert.equal(runs,0);
});
function grant(){
 const raw=JSON.stringify({schema:'sutra-autonomous-research/v1',objective:'Rendered evidence fixture',scope:{publicWeb:true,queryDisclosureAllowed:true,allowPrivateNetworks:false,allowAuthentication:false,allowExternalWrites:false,privateEvidenceDisclosureAllowed:false,allowJsRendering:true,allowRedirects:true,allowCrossOriginLinks:true},budget:{maxSearches:2,maxDocuments:5,maxLinkDepth:1,maxDurationSeconds:60,maxDownloadBytes:2097152,maxCostMicros:10000},providers:[{id:'brave',estimatedMaxCostMicros:1000}]});
 return authorizeResearch(raw,{approvedPlanPin:admitManifest(raw).planPin,approvePublicContact:true,approveEstimatedCost:true});
}
test('enhanced reader preserves production egress and resource receipt',async()=>{
 const a=grant(),d=extractDocument(Buffer.from('<html><main>Loading...</main></html>'),'text/html','https://news.public.org/');
 try{
  const read=createObscuraEnhancedReader({authorization:a,readDocument:async()=>d,renderer:{render:async()=>({url:d.url,html:'<html><body><article>Material rendered public evidence text.</article></body></html>',engine:'obscura-production',upstreamCommit:'efe1c95962b33935fe9c53851566211074efe147',renderedDomDigest:'sha256:'+'1'.repeat(64),binaryAttestation:'sha256_runtime_match',binaryDigest:'sha256:'+'2'.repeat(64),subresourceBytesMetered:true,isolation:'linux-netns+bubblewrap+prlimit',egressPolicy:'exact-host-pinned-connect-proxy/v1',network:{totalTransferredBytes:1234},resourceMetrics:{maxRssKiB:10000},retrievedAt:'2026-11-29T00:00:00Z'})}});
  const out=await read(d.url);assert.equal(out.render.subresourceBytesMetered,true);assert.equal(out.render.network.totalTransferredBytes,1234);assert.equal(out.render.resourceMetrics.maxRssKiB,10000);assert.equal(out.render.binaryAttestation,'sha256_runtime_match');
 }finally{a.close();}
});
async function tunnel(port,host){
 const s=connect({host:'127.0.0.1',port});await new Promise((resolve,reject)=>{s.once('connect',resolve);s.once('error',reject);});
 s.write('CONNECT '+host+':443 HTTP/1.1\r\nHost: '+host+'\r\n\r\n');
 const first=await new Promise((resolve,reject)=>{let raw='';const timer=setTimeout(()=>reject(Error('timeout')),2000);s.on('data',b=>{raw+=b;if(raw.includes('\r\n\r\n')){clearTimeout(timer);resolve(raw);}});s.once('error',reject);});
 return {s,first};
}
test('egress proxy pins one public address and refuses unlisted host before dial',async t=>{
 let resolutions=0,dials=0;
 const proxy=createObscuraEgressProxy({allowedHosts:['allowed.public.org'],resolveAll:async host=>{resolutions++;assert.equal(host,'allowed.public.org');return [{address:'8.8.8.8',family:4}];},dial:opts=>{dials++;assert.equal(opts.host,'8.8.8.8');const p=new PassThrough();queueMicrotask(()=>p.emit('connect'));return p;}});
 const port=await proxy.listen('127.0.0.1');t.after(()=>proxy.close());
 const a=await tunnel(port,'allowed.public.org');assert.match(a.first,/200 Connection Established/);a.s.destroy();
 const b=await tunnel(port,'allowed.public.org');assert.match(b.first,/200 Connection Established/);b.s.destroy();
 const denied=await tunnel(port,'evil.public.org');assert.match(denied.first,/403 Forbidden/);denied.s.destroy();
 assert.equal(resolutions,1,'session DNS pin is reused');assert.equal(dials,2);assert.equal(proxy.snapshot().denied,1);
});
test('mixed/private DNS answer refuses tunnel with zero upstream dial',async t=>{
 let dials=0;const proxy=createObscuraEgressProxy({allowedHosts:['allowed.public.org'],resolveAll:async()=>[{address:'8.8.8.8',family:4},{address:'127.0.0.1',family:4}],dial:()=>{dials++;return new PassThrough();}});
 const port=await proxy.listen('127.0.0.1');t.after(()=>proxy.close());
 const x=await tunnel(port,'allowed.public.org');assert.match(x.first,/502 Bad Gateway/);x.s.destroy();assert.equal(dials,0);
});
