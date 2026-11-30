import test from 'node:test';
import assert from 'node:assert/strict';
import {admitPublicResearchUrl} from '../public-url-policy.js';
import {retrieveWithWorkerFetch,WORKER_FETCH_LIMITS} from '../worker-public-retrieval.js';

const html=(body,headers={})=>new Response(body,{status:200,headers:{'content-type':'text/html; charset=utf-8',...headers}});
test('shared public URL policy is HTTPS/domain-only and strips fragments',()=>{
 assert.equal(admitPublicResearchUrl('https://www.example.org/a?q=ok#frag'),'https://www.example.org/a?q=ok');
 for(const raw of ['http://www.example.org/','https://127.0.0.1/','https://[::1]/','https://localhost/','https://a.internal/','https://user:pass@www.example.org/','https://www.example.org:8443/','https://www.example.org/?token=sk-proj-abcdefghijklmnopqrstuvwxyz0123456789'])assert.throws(()=>admitPublicResearchUrl(raw),e=>e.code==='PUBLIC_URL',raw);
});

test('static Worker retrieval reads actual body, strips executable/raw blocks and records byte/text provenance',async()=>{
 const body='<!doctype html><html><head><title>Source title</title><meta name="author" content="Ada"></head><body><h1>Evidence</h1><script>secret()</script><p>Public source text.</p><a href="/next">Next</a><a href="https://other.example.org/">Other</a></body></html>';
 const calls=[];const out=await retrieveWithWorkerFetch('https://www.example.org/report',{fetchImpl:async(url,init)=>{calls.push({url:String(url),init});return html(body,{'content-length':String(new TextEncoder().encode(body).byteLength)});}});
 assert.equal(calls.length,1);assert.equal(calls[0].init.redirect,'manual');assert.equal(calls[0].init.cache,'no-store');
 assert.equal(out.requestedUrl,'https://www.example.org/report');assert.equal(out.finalUrl,out.requestedUrl);assert.equal(out.retrievalMode,'worker_public_fetch');assert.equal(out.rendered,false);
 assert.match(out.text,/Evidence/);assert.match(out.text,/Public source text/);assert.doesNotMatch(out.text,/secret/);
 assert.deepEqual(out.links,['https://www.example.org/next']);assert.equal(out.metadata.author,'Ada');assert.equal(out.metadata.title,'Source title');
 assert.equal(out.textTruncated,false);assert.equal(out.fullTextDigest,out.textDigest);assert.match(out.rawDigest,/^sha256:[a-f0-9]{64}$/);assert.equal(out.rawDigestKind,'retrieved_response_body');
 assert.equal(out.evidenceStatus,'RETRIEVED_UNVERIFIED');assert.equal(out.authority,'NONE');assert.equal(out.egressPolicy.publicInternetOnly,true);
});

test('same-host redirects are bounded while cross-host redirects require a new approval',async()=>{
 const seen=[];const same=await retrieveWithWorkerFetch('https://www.example.org/start',{fetchImpl:async url=>{
  seen.push(String(url));return seen.length===1?new Response('',{status:302,headers:{location:'/final'}}):html('<main>Final source</main>');
 }});
 assert.deepEqual(seen,['https://www.example.org/start','https://www.example.org/final']);assert.equal(same.finalUrl,'https://www.example.org/final');assert.equal(same.redirects,1);
 let calls=0;
 await assert.rejects(retrieveWithWorkerFetch('https://www.example.org/start',{fetchImpl:async()=>{calls++;return new Response('',{status:302,headers:{location:'https://other.example.org/final'}});}}),e=>e.code==='STATIC_REDIRECT_SCOPE');
 assert.equal(calls,1);
});

test('static retrieval rejects oversized, unsupported and malformed responses without fabricating text',async()=>{
 await assert.rejects(retrieveWithWorkerFetch('https://www.example.org/large',{fetchImpl:async()=>html('x',{'content-length':String(WORKER_FETCH_LIMITS.maxBodyBytes+1)})}),e=>e.code==='STATIC_BODY_LIMIT');
 await assert.rejects(retrieveWithWorkerFetch('https://www.example.org/pdf',{fetchImpl:async()=>new Response('%PDF',{status:200,headers:{'content-type':'application/pdf'}})}),e=>e.code==='STATIC_MEDIA');
 const stream=new ReadableStream({start(controller){controller.enqueue(new Uint8Array(WORKER_FETCH_LIMITS.maxBodyBytes));controller.enqueue(Uint8Array.of(1));controller.close();}});
 await assert.rejects(retrieveWithWorkerFetch('https://www.example.org/stream',{fetchImpl:async()=>new Response(stream,{status:200,headers:{'content-type':'text/plain'}})}),e=>e.code==='STATIC_BODY_LIMIT');
 await assert.rejects(retrieveWithWorkerFetch('https://www.example.org/bad',{fetchImpl:async()=>html('<script>never closes')}),e=>e.code==='STATIC_EXTRACTION');
});

test('invalid/private-like targets fail before any outbound fetch',async()=>{
 let calls=0;for(const raw of ['https://localhost/x','https://10.0.0.1/x','https://name.local/x']){
  await assert.rejects(retrieveWithWorkerFetch(raw,{fetchImpl:async()=>{calls++;return html('no');}}),e=>e.code==='PUBLIC_URL');
 }
 assert.equal(calls,0);
});
