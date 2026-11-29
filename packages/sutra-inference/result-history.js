// Private protocol-workspace retention, explicitly enabled by its trusted host.
// Local custody and byte identity only. No provider authenticity, historical
// truth, credential persistence, network authority or automatic replay.
import {parseUniqueJson} from '../sutra-consent/strict-json.js';
const bytes=s=>new TextEncoder().encode(s).length;
const pin=async s=>'sha256:'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const fail=c=>{throw Object.assign(Error('Provider result history refused ('+c+').'),{code:c});};
export function createPrivateResultHistory(){
 const historyId='history_'+crypto.randomUUID().replaceAll('-',''),entries=[],pending=new Set();let tip=null,usedBytes=0,tail=Promise.resolve();
 const envelope=()=>({schema:'sutra-provider-result-history/v1',historyId,entries:entries.map(e=>({...e})),tip,authority:'NONE',qualification:'Explicit private retention of host-declared protocol response bytes. Hash linkage is relative to a separately retained pin, not provider authentication, empirical truth, completeness or execution authority.'});
 return Object.freeze({
  reserve(){if(entries.length+pending.size>=32||usedBytes+(pending.size+1)*65536>240000)fail('HISTORY_LIMIT');const token=Object.freeze({});pending.add(token);return token;},
  release(token){pending.delete(token);},
  append(token,row){
   if(!pending.has(token))fail('HISTORY_RESERVATION');
   // A queue serializes only sealing, never provider contact. Concurrent
   // completions cannot fork the private chain or overwrite an earlier entry.
   const work=tail.then(async()=>{
    if(!pending.has(token))fail('HISTORY_RESERVATION');
    const record={schema:'sutra-provider-result-entry/v1',historyId,sequence:entries.length+1,previousEntryPin:tip,...row,authority:'NONE'},entryText=JSON.stringify(record);
    if(bytes(entryText)>50000)fail('HISTORY_ENTRY_LIMIT');
    const entryPin=await pin(entryText),entry=Object.freeze({entryText,entryPin});if(bytes(JSON.stringify(entry))+1>65536)fail('HISTORY_ENTRY_LIMIT');const next=JSON.stringify({...envelope(),entries:[...entries,entry],tip:entryPin});
    if(bytes(next)>262144)fail('HISTORY_LIMIT');
    entries.push(entry);tip=entryPin;usedBytes=bytes(next);pending.delete(token);return entry;
   });tail=work.catch(()=>{});return work;
  },
  async snapshot(){const count=entries.length,historyText=JSON.stringify(envelope()),historyPin=await pin(historyText);parseUniqueJson(historyText,{maxChars:262144,maxDepth:4});return Object.freeze({historyText,historyPin,entries:count,authority:'NONE'});}
 });
}
