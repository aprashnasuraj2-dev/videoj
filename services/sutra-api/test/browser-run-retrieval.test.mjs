import test from 'node:test';
import assert from 'node:assert/strict';
import {admitBrowserRunUrl,browserRunConfigured,retrieveWithBrowserRun,BROWSER_RUN_LIMITS} from '../browser-run-retrieval.js';

function binding(result,{status=200}={}){
 const calls={acquire:[],script:[],close:[]};
 return {calls,
  async acquire(options){calls.acquire.push(options);return {sessionId:'browser-session-1'};},
  async script(code,options){calls.script.push({code,options});return Response.json(status===200?{success:true,result}:{success:false,errors:[{code:2000,message:'failed'}]},{status});},
  async closeSession(id){calls.close.push(id);return 'closed';}
 };
}
const ok={finalUrl:'https://www.example.org/article?id=7',mediaType:'text/html',text:'Rendered source text',textTruncated:false,links:['https://www.example.org/next'],metadata:{title:'Example'},observedNetworkBytes:2048,measuredEntries:2,status:200,requests:7,blockedRequests:3};

test('Browser Run URL admission is HTTPS/domain-only and strips fragments',()=>{
 assert.equal(admitBrowserRunUrl('https://www.example.org/article?id=7#section'),'https://www.example.org/article?id=7');
 for(const raw of ['http://www.example.org/','https://127.0.0.1/','https://localhost/','https://host.internal/','https://user:pass@www.example.org/','https://www.example.org:8443/','https://www.example.org/?api_key=sk-proj-abcdefghijklmnopqrstuvwxyz0123456789']){
  assert.throws(()=>admitBrowserRunUrl(raw),e=>e.code==='BROWSER_URL',raw);
 }
});

test('Browser Run capability requires explicit flag and typed binding methods',()=>{
 const good={acquire(){},script(){},closeSession(){}};
 assert.equal(browserRunConfigured({SUTRA_ENABLE_BROWSER_RETRIEVAL:'true',SUTRA_BROWSER:good}),true);
 assert.equal(browserRunConfigured({SUTRA_ENABLE_BROWSER_RETRIEVAL:'false',SUTRA_BROWSER:good}),false);
 assert.equal(browserRunConfigured({SUTRA_ENABLE_BROWSER_RETRIEVAL:'true',SUTRA_BROWSER:{acquire(){}}}),false);
});

test('retrieval acquires exact-host guardrail, runs fixed Playwright extraction, preserves unverified provenance and closes session',async()=>{
 const b=binding(ok),out=await retrieveWithBrowserRun('https://www.example.org/article?id=7',{binding:b});
 assert.deepEqual(b.calls.acquire,[{keepAlive:BROWSER_RUN_LIMITS.keepAliveMs,guardrails:{allowedDomains:['www.example.org']},targets:true}]);
 assert.equal(b.calls.script.length,1);assert.equal(b.calls.script[0].options.sessionId,'browser-session-1');assert.equal(b.calls.script[0].options.library,'playwright');
 assert.match(b.calls.script[0].code,/page\.route/);assert.match(b.calls.script[0].code,/download\.cancel/);assert.match(b.calls.script[0].code,/domcontentloaded/);
 assert.deepEqual(b.calls.close,['browser-session-1']);
 assert.equal(out.requestedUrl,'https://www.example.org/article?id=7');assert.equal(out.finalUrl,ok.finalUrl);assert.equal(out.retrievalMode,'cloudflare_browser_run');
 assert.equal(out.rendered,true);assert.equal(out.evidenceStatus,'RETRIEVED_UNVERIFIED');assert.equal(out.authority,'NONE');assert.match(out.extractedTextDigest,/^sha256:[a-f0-9]{64}$/);
 assert.equal(out.egressPolicy.dnsIpPinning,false);assert.equal(out.sourceBytes,2048);
});

test('private/invalid target is refused before browser acquisition',async()=>{
 const b=binding(ok);
 await assert.rejects(retrieveWithBrowserRun('https://127.0.0.1/',{binding:b}),e=>e.code==='BROWSER_URL');
 assert.equal(b.calls.acquire.length,0);
});

test('cross-host final URL is refused and browser is still closed',async()=>{
 const b=binding({...ok,finalUrl:'https://other.example.org/article'});
 await assert.rejects(retrieveWithBrowserRun('https://www.example.org/article',{binding:b}),e=>e.code==='BROWSER_REDIRECT_SCOPE');
 assert.deepEqual(b.calls.close,['browser-session-1']);
});

test('HTTP/oversized observed network result is never converted into evidence',async()=>{
 const badStatus=binding({...ok,status:503});
 await assert.rejects(retrieveWithBrowserRun('https://www.example.org/article',{binding:badStatus}),e=>e.code==='BROWSER_HTTP');
 const tooLarge=binding({...ok,observedNetworkBytes:BROWSER_RUN_LIMITS.maxObservedNetworkBytes+1});
 await assert.rejects(retrieveWithBrowserRun('https://www.example.org/article',{binding:tooLarge}),e=>e.code==='BROWSER_NETWORK_LIMIT');
});
