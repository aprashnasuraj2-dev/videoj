import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:https';
import {readFile} from 'node:fs/promises';
import {createProductionObscuraRenderer,createLinuxNamespaceObscuraRunner} from '../obscura-production.mjs';

const binary=process.env.SUTRA_OBSCURA_BINARY,expected=process.env.SUTRA_OBSCURA_BINARY_SHA,certPath=process.env.SUTRA_OBSCURA_CERT,keyPath=process.env.SUTRA_OBSCURA_KEY;
const enabled=[binary,expected,certPath,keyPath].every(Boolean);
test('pinned Rust Obscura executes inside proxy-only Linux sandbox with measured resources',{skip:!enabled,timeout:120000},async t=>{
 assert.match(expected,/^[a-f0-9]{64}$/);
 const cert=await readFile(certPath),key=await readFile(keyPath),requests=[];
 const server=createServer({cert,key},(req,res)=>{
  requests.push(req.url);
  if(req.url==='/robots.txt'){res.writeHead(200,{'content-type':'text/plain'});return res.end('User-agent: *\nAllow: /\n');}
  const body='<!doctype html><html><body><div id="state">Loading</div><script src="https://blocked.public.org/blocked.js"></script><script>document.getElementById("state").textContent="Rendered in isolated Obscura";</script></body></html>';
  res.writeHead(200,{'content-type':'text/html','content-length':Buffer.byteLength(body)});res.end(body);
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(443,'8.8.8.8',resolve);});
 t.after(()=>new Promise(resolve=>server.close(()=>resolve())));
 const runner=createLinuxNamespaceObscuraRunner({caBundlePath:certPath,maxAddressSpaceBytes:2*1024*1024*1024,maxCpuSeconds:30,maxTransferredBytes:8*1024*1024});
 const renderer=createProductionObscuraRenderer({binaryPath:binary,binarySha256:expected,runSandbox:runner,timeoutMs:20000});
 const out=await renderer.render('https://fixture.public.org/');
 assert.match(out.html,/Rendered in isolated Obscura/);
 assert.equal(out.binaryAttestation,'sha256_runtime_match');assert.equal(out.subresourceBytesMetered,true);
 assert.equal(out.isolation,'linux-netns+bubblewrap+prlimit');assert.equal(out.egressPolicy,'exact-host-pinned-connect-proxy/v1');
 assert.ok(out.network.connections>=1);assert.ok(out.network.denied>=1,'blocked external script must reach the egress deny boundary');
 assert.ok(out.network.totalTransferredBytes>0&&out.network.totalTransferredBytes<=out.network.maxTransferredBytes);
 assert.ok(out.resourceMetrics.maxRssKiB>0);assert.ok(out.resourceMetrics.userSeconds>=0);assert.ok(out.resourceMetrics.systemSeconds>=0);
 assert.ok(out.network.pinned.some(x=>x.hostname==='fixture.public.org'&&x.address==='8.8.8.8'));
 assert.ok(requests.includes('/'));assert.ok(requests.includes('/robots.txt'));
});
