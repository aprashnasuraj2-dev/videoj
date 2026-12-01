// Generated pin is injected by build.mjs. Raw development worker refuses install.
// Cache only exact release bytes, scoped to this service-worker registration.
const RELEASE=null; // BUILD_OFFLINE_PIN
const scope=new URL(self.registration.scope);
const PREFIX='sutra-orbit-static-v3:'+encodeURIComponent(scope.pathname)+':';
const CACHE=PREFIX+(RELEASE?.pin??'unbuilt');
const offline=new URL('offline.html',scope).href;
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const cancel=body=>{try{void Promise.resolve(body?.cancel()).catch(()=>{});}catch{}};
function descriptor(url){if(url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname)||url.search)return null;const p=url.pathname.slice(scope.pathname.length);return RELEASE&&Object.hasOwn(RELEASE.files,p)?RELEASE.files[p]:null;}
async function verify(response,entry){
 if(!response||!response.ok||response.status!==200||response.redirected||!response.body||response.headers.has('content-range')){cancel(response?.body);return null;}
 if(!entry||!Number.isInteger(entry.bytes)||entry.bytes<1||entry.bytes>25*1024*1024){cancel(response.body);return null;}
 const reader=response.body.getReader(),bytes=new Uint8Array(entry.bytes);let size=0;
 try{for(;;){const {value,done}=await reader.read();if(done)break;if(!(value instanceof Uint8Array)||value.byteLength>bytes.length-size)return null;bytes.set(value,size);size+=value.byteLength;}}
 catch{return null;}finally{cancel(reader);try{reader.releaseLock();}catch{}}
 if(size!==entry.bytes||await digest(bytes)!==entry.sha256)return null;
 const headers=new Headers(response.headers);headers.delete('content-encoding');headers.delete('content-length');headers.delete('transfer-encoding');
 return new Response(bytes,{status:200,headers});
}
async function exact(url,entry){try{return await verify(await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error'}),entry);}catch{return null;}}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 if(!RELEASE)throw Error('Unbuilt offline worker');
 const response=await exact(offline,RELEASE.files['offline.html']);if(!response)throw Error('Offline shell pin mismatch');
 const cache=await caches.open(CACHE);await cache.put(offline,response);
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key!==CACHE&&(key.startsWith(PREFIX)||(scope.pathname==='/'&&key==='sutra-orbit-static-v2')))await caches.delete(key);
})()));
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(!RELEASE||request.method!=='GET'||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
 if(request.mode==='navigate'){
  event.respondWith(fetch(request,{cache:'no-store'}).catch(async()=>{const cache=await caches.open(CACHE);return await verify(await cache.match(offline),RELEASE.files['offline.html'])||Response.error();}));return;
 }
 // No API, graph, mutable entry, query, credential-bearing or partial response cache.
 if(request.headers.has('authorization')||request.headers.has('range')||request.cache==='no-store')return;
 const entry=descriptor(url);if(!entry||url.href===offline)return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE),hit=await cache.match(request),valid=await verify(hit,entry);
  if(valid)return valid;
  if(hit)await cache.delete(request);
  const response=await exact(url.href,entry);if(!response)return Response.error();
  try{await cache.put(request,response.clone());}catch{/* Cache quota must not suppress a verified online response. */}
  return response;
 })());
});
