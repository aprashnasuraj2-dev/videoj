// Only the two scripted demos may read these build-time copies. Live tasks and
// external publishers always use their own transport and consent checks.
const files=typeof __SUTRA_DEMO_FILES__==='undefined'?null:__SUTRA_DEMO_FILES__;
export function demoTransport(origin){
 if(!files)return undefined; // Unbundled runtime tests supply the original loader.
 if(origin!==globalThis.location.origin)throw Error('DEMO_ORIGIN');
 const resources=new Map(Object.entries(files).map(([name,data])=>[origin+'/agents/'+name,data]));
 return async (url,init)=>{
  init.signal?.throwIfAborted();
  if(init.method!=='GET'||!resources.has(url))throw Error('DEMO_RESOURCE');
  return new Response(resources.get(url),{headers:{'Content-Type':'application/json'}});
 };
}
