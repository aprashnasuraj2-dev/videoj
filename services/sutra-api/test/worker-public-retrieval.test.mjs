import test from 'node:test';
import assert from 'node:assert/strict';
import {admitPublicResearchUrl} from '../public-url-policy.js';
import {retrieveWithWorkerFetch,WORKER_FETCH_LIMITS} from '../worker-public-retrieval.js';

const html=(body,headers={})=>new Response(body,{status:200,headers:{'content-type':'text/html; charset=utf-8',...headers}});
const robots=(body='User-agent: *\nAllow: /\n',headers={})=>new Response(body,{status:200,headers:{'content-type':'text/plain; charset=utf-8',...headers}});
const withRobots=handler=>async(url,init)=>String(url).endsWith('/robots.txt')?robots():handler(url,init);

test('shared public URL policy is HTTPS/domain-only and strips fragments',()=>{
 assert.equal(admitPublicResearchUrl('https://www.example.org/a?q=ok#frag'),'https://www.example.org/a?q=ok');
 for(const raw of ['http://www.example.org/','https://127.0.0.1/','https://[::1]/','https://localhost/','https://a.internal/','https://user:pass@www.example.org/','https://www.example.org:8443/','https://www.example.org/?token=sk-proj-abcdefghijklmnopqrstuvwxyz0123456789'])assert.throws(()=>admitPublicResearchUrl(raw),e=>e.code==='PUBLIC_URL',raw);
});

test('public URL policy refuses encoded credential names, short tokens and secret-like encoded paths before contact',async()=>{
 for(const raw of ['https://www.example.org/?access_token=short','https://www.example.org/?api%5Fkey=short','https://www.example.org/?X-Amz-Signature=short','https://www.example.org/%73%6b-proj-abcdefghijklmnopqrstuvwxyz0123456789','https://www.example.org/%ZZ']){
  assert.throws(()=>admitPublicResearchUrl(raw),e=>e.code==='PUBLIC_URL',raw);
  let contacts=0;
  await assert.rejects(retrieveWithWorkerFetch(raw,{fetchImpl:async()=>{contacts++;return html('no');}}),e=>e.code==='PUBLIC_URL');
  assert.equal(contacts,0);
 }
});

test('static Worker retrieval checks robots, reads actual body, strips executable/raw blocks and records byte/text provenance',async()=>{
 const body='<!doctype html><html><head><title>Source title</title><meta name="author" content="Ada"></head><body><h1>Evidence</h1><script>secret()</script><p>Public source text.</p><a href="/next">Next</a><a href="https://other.example.org/">Other</a></body></html>';
 const calls=[];const out=await retrieveWithWorkerFetch('https://www.example.org/report',{fetchImpl:async(url,init)=>{
  calls.push({url:String(url),init});
  if(String(url).endsWith('/robots.txt'))return robots();
  return html(body,{'content-length':String(new TextEncoder().encode(body).byteLength)});
 }});
 assert.equal(calls.length,2);assert.equal(calls[0].url,'https://www.example.org/robots.txt');assert.equal(calls[1].url,'https://www.example.org/report');
 assert.ok(calls.every(x=>x.init.redirect==='manual'&&x.init.cache==='no-store'));
 assert.equal(out.requestedUrl,'https://www.example.org/report');assert.equal(out.finalUrl,out.requestedUrl);assert.equal(out.retrievalMode,'worker_public_fetch');assert.equal(out.rendered,false);
 assert.match(out.text,/Evidence/);assert.match(out.text,/Public source text/);assert.doesNotMatch(out.text,/secret/);
 assert.deepEqual(out.links,['https://www.example.org/next']);assert.equal(out.metadata.author,'Ada');assert.equal(out.metadata.title,'Source title');
 assert.equal(out.textTruncated,false);assert.equal(out.fullTextDigest,out.textDigest);assert.match(out.rawDigest,/^sha256:[a-f0-9]{64}$/);assert.equal(out.rawDigestKind,'retrieved_response_body');
 assert.equal(out.robotsStatus,200);assert.ok(out.policyBytes>0);
 assert.equal(out.evidenceStatus,'RETRIEVED_UNVERIFIED');assert.equal(out.authority,'NONE');assert.equal(out.egressPolicy.publicInternetOnly,true);
});

test('same-host document redirects are bounded while cross-host redirects require a new approval',async()=>{
 const seen=[];const same=await retrieveWithWorkerFetch('https://www.example.org/start',{fetchImpl:async url=>{
  const s=String(url);seen.push(s);
  if(s.endsWith('/robots.txt'))return robots();
  return s.endsWith('/start')?new Response('',{status:302,headers:{location:'/final'}}):html('<main>Final source</main>');
 }});
 assert.deepEqual(seen,['https://www.example.org/robots.txt','https://www.example.org/start','https://www.example.org/final']);assert.equal(same.finalUrl,'https://www.example.org/final');assert.equal(same.redirects,1);
 let calls=0;
 await assert.rejects(retrieveWithWorkerFetch('https://www.example.org/start',{fetchImpl:async url=>{calls++;return String(url).endsWith('/robots.txt')?robots():new Response('',{status:302,headers:{location:'https://other.example.org/final'}});}}),e=>e.code==='STATIC_REDIRECT_SCOPE');
 assert.equal(calls,2);

 let redirectedContacts=0;
 await assert.rejects(retrieveWithWorkerFetch('https://www.example.org/start',{fetchImpl:async url=>{
  const s=String(url);
  if(s.endsWith('/robots.txt'))return robots('User-agent: *\nAllow: /start\nDisallow: /private\n');
  redirectedContacts++;
  return s.endsWith('/start')?new Response('',{status:302,headers:{location:'/private/final'}}):html('<main>must not contact</main>');
 }}),e=>e.code==='STATIC_ROBOTS');
 assert.equal(redirectedContacts,1,'redirect target must be robots-checked before its network contact');
});

test('robots policy fails closed before source contact on disallow, crawl-delay, malformed or oversized policy',async()=>{
 for(const policy of [
  'User-agent: *\nDisallow: /private\n',
  'User-agent: *\nCrawl-delay: 10\n',
  'not-a-directive',
  'x'.repeat(WORKER_FETCH_LIMITS.maxPolicyBytes+1)
 ]){
  let sourceCalls=0;
  await assert.rejects(retrieveWithWorkerFetch('https://www.example.org/private/report',{fetchImpl:async url=>{
   if(String(url).endsWith('/robots.txt'))return robots(policy);
   sourceCalls++;return html('<main>must not read</main>');
  }}),e=>/^STATIC_(?:ROBOTS|BODY_LIMIT)$/.test(e.code));
  assert.equal(sourceCalls,0);
 }
});

test('robots 200 response requires an explicit text/plain media type',async()=>{
 let sourceCalls=0;
 await assert.rejects(retrieveWithWorkerFetch('https://www.example.org/report',{fetchImpl:async url=>{
  if(String(url).endsWith('/robots.txt'))return new Response(new TextEncoder().encode('User-agent: *\nAllow: /\n'),{status:200});
  sourceCalls++;return html('<main>must not read</main>');
 }}),e=>e.code==='STATIC_ROBOTS_MEDIA');
 assert.equal(sourceCalls,0);
});

test('missing robots policy is permissive but policy redirects may not change origin',async()=>{
 let calls=0;const out=await retrieveWithWorkerFetch('https://www.example.org/report',{fetchImpl:async url=>{
  calls++;return String(url).endsWith('/robots.txt')?new Response('',{status:404}):html('<main>Public source</main>');
 }});
 assert.equal(out.robotsStatus,404);assert.equal(out.policyBytes,0);assert.equal(calls,2);
 await assert.rejects(retrieveWithWorkerFetch('https://www.example.org/report',{fetchImpl:async url=>String(url).endsWith('/robots.txt')?new Response('',{status:302,headers:{location:'https://other.example.org/robots.txt'}}):html('never')}),e=>e.code==='STATIC_ROBOTS_REDIRECT_SCOPE');
});

test('static retrieval rejects oversized, unsupported and malformed responses without fabricating text',async()=>{
 await assert.rejects(retrieveWithWorkerFetch('https://www.example.org/large',{fetchImpl:withRobots(async()=>html('x',{'content-length':String(WORKER_FETCH_LIMITS.maxBodyBytes+1)}))}),e=>e.code==='STATIC_BODY_LIMIT');
 await assert.rejects(retrieveWithWorkerFetch('https://www.example.org/pdf',{fetchImpl:withRobots(async()=>new Response('%PDF',{status:200,headers:{'content-type':'application/pdf'}}))}),e=>e.code==='STATIC_MEDIA');
 const stream=new ReadableStream({start(controller){controller.enqueue(new Uint8Array(WORKER_FETCH_LIMITS.maxBodyBytes));controller.enqueue(Uint8Array.of(1));controller.close();}});
 await assert.rejects(retrieveWithWorkerFetch('https://www.example.org/stream',{fetchImpl:withRobots(async()=>new Response(stream,{status:200,headers:{'content-type':'text/plain'}}))}),e=>e.code==='STATIC_BODY_LIMIT');
 await assert.rejects(retrieveWithWorkerFetch('https://www.example.org/bad',{fetchImpl:withRobots(async()=>html('<script>never closes'))}),e=>e.code==='STATIC_EXTRACTION');
});

test('invalid/private-like targets fail before robots or source fetch',async()=>{
 let calls=0;for(const raw of ['https://localhost/x','https://10.0.0.1/x','https://name.local/x']){
  await assert.rejects(retrieveWithWorkerFetch(raw,{fetchImpl:async()=>{calls++;return html('no');}}),e=>e.code==='PUBLIC_URL');
 }
 assert.equal(calls,0);
});
