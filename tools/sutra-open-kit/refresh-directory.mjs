// Explicit operator audit, never run on a visitor's behalf. Public GETs only;
// no inference, credentials, redirects, or contacts outside organizer-listed origins.
import fs from 'node:fs/promises';
import {discoverPeerDirectory,inspectPeer} from '../../apps/sutra-v2/src/consumer/peer.mjs';
const [mapFile,outFile]=process.argv.slice(2);
if(!mapFile||!outFile)throw Error('Usage: node --use-env-proxy --use-system-ca refresh-directory.mjs map.json output.json');
const map=JSON.parse(await fs.readFile(mapFile,'utf8'));
const ORIGIN='https://sutra-agentic-web.pages.dev';
const checkedAt=new Date().toISOString();
const publicUrl=value=>{
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&!/^(?:localhost|\d|\[)/i.test(u.hostname)&&u.hostname.includes('.')&&!/\.(?:local|internal|localhost|test|invalid)$/i.test(u.hostname)?u:null;}catch{return null;}
};
const entries=Object.entries(map.entries).slice(0,100);
const rows=[];
const snapshot=()=>JSON.stringify({profile:'sutra-directory/v1',source:'https://worldwideagenticweb.org/connections-map/',sourceUpdatedAt:map.updated_at,checkedAt,qualification:'Public declarations inspected through SUTRA loader with canonical browser Origin. No inference or specialist output tested. Availability changes; inspect again before running.',entries:[...rows].sort((a,b)=>a.title.localeCompare(b.title))},null,2)+'\n';
let cursor=0;
const code=e=>/^[A-Z_]{1,80}$/.test(e?.code??e?.message??'')?(e.code??e.message):'UNAVAILABLE';
async function audit([id,entry]){
 const site=publicUrl(entry.site);if(!site)return null;
 if(!site.pathname.endsWith('/'))site.pathname+='/';
 const row={id,title:String(entry.title).slice(0,160),site:site.href,tags:(map.tags?.[id]??[]).map(String).slice(0,12),status:'listed',networks:[]};
 const fetchImpl=async(url,init)=>{
  const target=publicUrl(String(url));if(!target||target.origin!==site.origin)throw Error('AUDIT_DESTINATION');
  const headers=new Headers(init?.headers);headers.set('Origin',ORIGIN);
  const result=await fetch(target,{...init,headers,redirect:'manual',credentials:'omit',signal:AbortSignal.any([...(init?.signal?[init.signal]:[]),AbortSignal.timeout(8000)])});
  if(result.headers.get('access-control-allow-origin')!=='*'&&result.headers.get('access-control-allow-origin')!==ORIGIN){await result.body?.cancel();throw Error('AUDIT_CORS');}
  return result;
 };
 const decide=async contact=>contact.origin===site.origin?'allow':'deny';
 for(const path of ['agents/agent-manifest.json','agent-manifest.json']){
  const manifest=new URL(path,site).href;
  try{
   const d=await discoverPeerDirectory({url:manifest,decide,fetchImpl});
   row.manifest=manifest;row.status='manifest-checked';row.manifestDigest=d.sha256;
   // Inspect up to two graph definitions per site; others are metadata-only.
   row.networks=d.networks.slice(0,16).map(n=>({...n,status:'manifest-checked'}));
   for(const n of row.networks.slice(0,2)){
    try{
     const p=await inspectPeer({url:n.peerUrl,decide,fetchImpl,signal:AbortSignal.timeout(18000)});
     n.status='graph-checked';n.digests=p.digests;n.agents=p.agents.length;n.compatibility=p.compatibility;
     row.status='graph-checked';
    }catch(e){n.status='graph-unavailable';n.reason=code(e);}
   }
   return row;
  }catch(e){row.reason=code(e);}
 }
 row.status='manifest-unavailable';return row;
}
await Promise.all(Array.from({length:12},async()=>{while(cursor<entries.length){const item=entries[cursor++];try{const row=await audit(item);if(row){rows.push(row);await fs.writeFile(outFile,snapshot());console.log(row.title,row.status,row.networks.map(n=>n.status).join(','));}}catch(e){console.log(item[0],code(e));}}}));
rows.sort((a,b)=>a.title.localeCompare(b.title));
await fs.writeFile(outFile,JSON.stringify({profile:'sutra-directory/v1',source:'https://worldwideagenticweb.org/connections-map/',sourceUpdatedAt:map.updated_at,checkedAt,qualification:'Public declarations inspected through SUTRA loader with canonical browser Origin. No inference or specialist output tested. Availability changes; inspect again before running.',entries:rows},null,2)+'\n');
