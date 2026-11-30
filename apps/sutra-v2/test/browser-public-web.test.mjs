import test from 'node:test';
import assert from 'node:assert/strict';
import {acquireBrowserPublicUrl,searchBrowserWikipedia,readBrowserWikipedia,BROWSER_PUBLIC_WEB_CAPABILITIES,previewBrowserWebContact} from '../src/browser-public-web.js';
import {prepareBrowserWebSourceCandidate} from '../src/browser-web-source-handoff.js';

const json=(value,url='')=>{const r=new Response(JSON.stringify(value),{status:200,headers:{'Content-Type':'application/json'}});Object.defineProperty(r,'url',{value:url});return r;};
test('exact browser acquisition is bounded, credentialless, redirect-refusing and separates raw/extracted digests',async()=>{
 const calls=[];const fetchImpl=async(url,init)=>{calls.push({url,init});return new Response('<html><body><h1>Public report</h1><script>throw 1</script><p>Measured value 42.</p></body></html>',{status:200,headers:{'Content-Type':'text/html'}});};
 const r=await acquireBrowserPublicUrl('https://data.example.org/report',{fetchImpl});
 assert.match(r.text,/Public report/);assert.match(r.text,/Measured value 42/);assert.doesNotMatch(r.text,/throw 1/);
 assert.match(r.rawDigest,/^sha256:[a-f0-9]{64}$/);assert.match(r.textDigest,/^sha256:[a-f0-9]{64}$/);assert.notEqual(r.rawDigest,r.textDigest);
 assert.equal(r.truthStatus,'unverified');assert.equal(calls[0].init.credentials,'omit');assert.equal(calls[0].init.redirect,'error');assert.equal(calls[0].init.referrerPolicy,'no-referrer');
});
test('exact browser acquisition rejects private-looking URLs, unsupported content and oversized streams',async()=>{
 for(const u of ['http://example.org/a','https://127.0.0.1/a','https://foo.local/a','https://user@example.org/a'])await assert.rejects(()=>acquireBrowserPublicUrl(u,{fetchImpl:fetch}),e=>e.code==='BROWSER_WEB_URL');
 await assert.rejects(()=>acquireBrowserPublicUrl('https://example.org/a',{fetchImpl:async()=>new Response(new Uint8Array([1,2]),{headers:{'Content-Type':'application/octet-stream'}})}),e=>e.code==='BROWSER_WEB_CONTENT_TYPE');
 await assert.rejects(()=>acquireBrowserPublicUrl('https://example.org/a',{fetchImpl:async()=>new Response(new Uint8Array(524289),{headers:{'Content-Type':'text/plain'}})}),e=>e.code==='BROWSER_WEB_SIZE');
 const redirected=new Response('moved',{headers:{'Content-Type':'text/plain'}});Object.defineProperty(redirected,'url',{value:'https://other.example.org/a'});
 await assert.rejects(()=>acquireBrowserPublicUrl('https://example.org/a',{fetchImpl:async()=>redirected}),e=>e.code==='BROWSER_WEB_REDIRECT');
});
test('Wikipedia discovery is explicitly limited-domain and read requires a discovered page identity',async()=>{
 const calls=[];const fetchImpl=async(url,init)=>{calls.push({url,init});const u=new URL(url);assert.equal(u.origin,'https://en.wikipedia.org');assert.equal(u.searchParams.get('origin'),'*');
  if(u.searchParams.get('list')==='search')return json({query:{search:[{pageid:42,title:'Sutra',snippet:'A <span>knowledge</span> system'}]}},url);
  if(u.searchParams.get('prop')==='extracts|info')return json({query:{pages:[{pageid:42,title:'Sutra',fullurl:'https://en.wikipedia.org/wiki/Sutra',extract:'A source claim about Sutra.'}]}},url);
  throw Error('unexpected');
 };
 const d=await searchBrowserWikipedia('sutra',{fetchImpl});assert.match(d.coverage,/not general web search/i);assert.equal(d.results[0].sourceId,'wikipedia:42');assert.equal(d.truthStatus,'unverified');
 const r=await readBrowserWikipedia(d.results[0],{fetchImpl});assert.equal(r.text,'A source claim about Sutra.');assert.equal(r.verification,'retrieved_source_claim');assert.equal(calls.length,2);
 await assert.rejects(()=>readBrowserWikipedia({...d.results[0],pageId:43,url:'https://127.0.0.1/x'},{fetchImpl}),e=>e.code==='BROWSER_WEB_SOURCE');
});
test('browser capability descriptor never claims comprehensive search or credentials',()=>{
 assert.equal(BROWSER_PUBLIC_WEB_CAPABILITIES.credentials,'none');assert.equal(BROWSER_PUBLIC_WEB_CAPABILITIES.discovery[0].generalWeb,false);assert.equal(BROWSER_PUBLIC_WEB_CAPABILITIES.authority,'NONE');
});

test('browser source handoff retains exact acquisition provenance without admitting a claim',async()=>{
 const fetchImpl=async()=>new Response('Measured public value: 42',{status:200,headers:{'Content-Type':'text/plain'}});
 const source=await acquireBrowserPublicUrl('https://data.example.org/value.txt',{fetchImpl});
 const candidate=await prepareBrowserWebSourceCandidate(source);
 assert.equal(candidate.text,source.text);assert.equal(candidate.sourceDigest,source.textDigest);assert.equal(candidate.provenance.rawDigest,source.rawDigest);
 assert.equal(candidate.provenance.requestedUrl,source.requestedUrl);assert.equal(candidate.provenance.finalUrl,source.finalUrl);
 assert.equal(candidate.truthStatus,'UNVERIFIED');assert.equal(candidate.adoption,'NONE');assert.equal(candidate.lineage,'unverified_external');
 assert.match(candidate.reportPin,/^sha256:[a-f0-9]{64}$/);
});
test('contact previews bind exact destination and distinguish limited discovery from source read',()=>{
 const s=previewBrowserWebContact({operation:'search',resource:'sutra knowledge'});
 assert.equal(s.destination,'https://en.wikipedia.org');assert.equal(new URL(s.resource).searchParams.get('origin'),'*');assert.match(s.disclosure,/not general web/i);
 const r=previewBrowserWebContact({operation:'read',source:{provider:'wikipedia',pageId:42,url:'https://en.wikipedia.org/wiki/Sutra'}});
 assert.match(r.resource,/pageids=42/);
 const f=previewBrowserWebContact({operation:'fetch',resource:'https://example.org/data.json'});
 assert.equal(f.destination,'https://example.org');assert.equal(f.resource,'https://example.org/data.json');
});
