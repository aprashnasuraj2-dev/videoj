// Same-account service binding only. No public URL proxy, fallback or automatic retry.
const methods = new Map([['/api/status','GET'],['/api/reviews/start','POST'],['/api/reviews/status','POST'],['/api/reviews/delete','POST'],['/api/infer','POST'],['/api/v1/chat/completions','POST'],['/api/source-tools','POST'],['/api/research/web/capabilities','GET'],['/api/research/web/auto/start','POST'],['/api/research/web/preview','POST'],['/api/research/web/start','POST']]);
const canonicalOrigin='https://sutra-c70.pages.dev';
const publicOrigin='https://sutra-agentic-web.pages.dev';
const exactOrigin=value=>typeof value==='string'&&/^https:\/\/[^/]+$/.test(value)?value:null;
const error=(code,status,extra={})=>Response.json({error:{code}},{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",...extra}});
function serviceRequest(request,url,env){
 const preview=url.origin===publicOrigin?publicOrigin:exactOrigin(env?.SUTRA_PREVIEW_SOURCE_ORIGIN);
 if(!preview)return {request,expectedUrl:url.href};
 if(url.origin!==preview)return {error:error('PREVIEW_ORIGIN',403)};
 const headers=new Headers(request.headers);
 const suppliedOrigin=headers.get('Origin');
 if(suppliedOrigin!==null&&suppliedOrigin!==preview)return {error:error('PREVIEW_ORIGIN',403)};
 if(suppliedOrigin===preview)headers.set('Origin',canonicalOrigin);
 const target=new URL(url.pathname,canonicalOrigin);
 const init={method:request.method,headers,signal:request.signal,redirect:'manual'};
 if(request.method!=='GET'&&request.method!=='HEAD'){init.body=request.body;init.duplex='half';}
 return {request:new Request(target,init),expectedUrl:target.href};
}
export async function onRequest({request,env}){
 const url=new URL(request.url), method=methods.get(url.pathname);
 if(!method||url.search)return error('NOT_FOUND',404);
 if(request.method!==method)return error('METHOD',405,{Allow:method});
 if(request.signal.aborted)return error('CANCELLED',499);
 if(typeof env?.SUTRA_API?.fetch!=='function')return error('BINDING_UNAVAILABLE',503);
 const service=serviceRequest(request,url,env);if(service.error)return service.error;
 let response,received,finished=false,abort;
 const dispose=value=>{try{void Promise.resolve(value?.body?.cancel()).catch(()=>{});}catch{}};
 const stopped=new Promise((_,reject)=>{abort=()=>reject(Error('Request cancelled'));request.signal.addEventListener('abort',abort,{once:true});if(request.signal.aborted)abort();});stopped.catch(()=>{});
 try{
  // The legacy origin passes through unchanged. The new public origin and
  // an explicitly configured immutable preview origin may be translated only
  // to the canonical same-account Worker origin; arbitrary forwarding headers
  // and caller-selected destinations are never trusted.
  const incoming=Promise.resolve().then(()=>{request.signal.throwIfAborted();return env.SUTRA_API.fetch(service.request);}).then(value=>{if(finished||request.signal.aborted){dispose(value);throw Error('Cancelled service response');}received=value;return value;});
  response=await Promise.race([incoming,stopped]);request.signal.throwIfAborted();
  if(!(response instanceof Response)||response.redirected||response.url&&response.url!==service.expectedUrl||response.status>=300&&response.status<400){dispose(response);return error('BINDING_UNAVAILABLE',502);}
  const headers=new Headers(response.headers);headers.set('Cache-Control','no-store');
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
 }catch{dispose(response??received);return error(request.signal.aborted?'CANCELLED':'BINDING_UNAVAILABLE',request.signal.aborted?499:502);}
 finally{finished=true;request.signal.removeEventListener('abort',abort);}
}
