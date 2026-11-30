import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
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
 assert.match(b.calls.script[0].code,/context\.route\(/);assert.match(b.calls.script[0].code,/context\.routeWebSocket/);assert.match(b.calls.script[0].code,/download\.cancel/);assert.match(b.calls.script[0].code,/domcontentloaded/);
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

test('fixed rendered script refuses non-read methods, cross-origin traffic, credentials and sockets in a dedicated context',async()=>{
 const b=binding(ok);
 await retrieveWithBrowserRun('https://www.example.org/article?id=7',{binding:b});
 const run=runInNewContext('('+b.calls.script[0].code+')',{URL});
 const target='https://www.example.org/article?id=7',allowed=[],denied=[];
 let routeHandler,socketHandler,requestHandler,contextOptions,closed=false,socketClosed=false;
 const fakeRequest=(url,method='GET',type='document',headers={},redirected=false)=>({
  url:()=>url,method:()=>method,resourceType:()=>type,allHeaders:async()=>headers,redirectedFrom:()=>redirected?{}:null
 });
 const requests=[
  fakeRequest(target),fakeRequest('https://www.example.org/site.js','GET','script'),
  fakeRequest('https://www.example.org/style.css','GET','stylesheet'),
  fakeRequest('https://www.example.org/write','POST','fetch'),
  fakeRequest('https://other.example.org/script.js','GET','script'),
  fakeRequest('https://www.example.org:8443/data','GET','xhr'),
  fakeRequest('http://www.example.org/','GET','document'),
  fakeRequest('https://www.example.org/data','GET','xhr',{authorization:'Bearer synthetic'}),
  fakeRequest('https://www.example.org/data','GET','xhr',{cookie:'session=synthetic'}),
  fakeRequest('https://www.example.org/image.png','GET','image'),
  fakeRequest('https://www.example.org/events','GET','eventsource')
 ];
 const page={
  setDefaultNavigationTimeout(){},setDefaultTimeout(){},on(){},
  async goto(){
   for(const req of requests)await routeHandler({request:()=>req,abort:async()=>denied.push(req.url()),continue:async()=>allowed.push(req.url())});
   await socketHandler({close:async()=>{socketClosed=true;}});
   requestHandler(fakeRequest('http://www.example.org/','GET','document',{},true));
   return {status:()=>200};
  },
  async evaluate(){return {...ok};}
 };
 const context={
  on(event,fn){if(event==='request')requestHandler=fn;},
  async routeWebSocket(_pattern,fn){socketHandler=fn;},
  async route(_pattern,fn){routeHandler=fn;},
  async newPage(){return page;},
  async close(){closed=true;}
 };
 const result=await run({browser:{async newContext(options){contextOptions=options;return context;}}});
 assert.equal(contextOptions.serviceWorkers,'block');assert.equal(contextOptions.acceptDownloads,false);
 assert.deepEqual(allowed,[target,'https://www.example.org/site.js','https://www.example.org/style.css']);
 assert.equal(denied.length,8);assert.equal(result.requests,11);assert.equal(result.blockedRequests,8);
 assert.equal(result.redirectScopeViolation,true);assert.equal(socketClosed,true);assert.equal(closed,true);
 const redirected=binding({...ok,redirectScopeViolation:true});
 await assert.rejects(retrieveWithBrowserRun(target,{binding:redirected}),e=>e.code==='BROWSER_REDIRECT_SCOPE');
});

test('rendered retrieval rejects over-limit request counts and nonterminal redirects',async()=>{
 for(const result of [{...ok,requests:BROWSER_RUN_LIMITS.maxRequests+1},{...ok,status:302}]){
  const b=binding(result);
  await assert.rejects(retrieveWithBrowserRun('https://www.example.org/article',{binding:b}),e=>['BROWSER_OUTPUT','BROWSER_HTTP'].includes(e.code));
  assert.deepEqual(b.calls.close,['browser-session-1']);
 }
});
