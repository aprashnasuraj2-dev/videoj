// Explicit browser-local retention of the existing checkpoint wire format.
// No startup storage access, automatic persistence, credentials or restored authority.
import {openWorkspaceCheckpoint} from '../../../packages/sutra-knowledge/workspace-checkpoint.js';
import {parseUniqueJson} from '../../../packages/sutra-consent/strict-json.js';
export const CHECKPOINT_LIBRARY_SLOTS=Object.freeze(['1','2','3','4']);
const prefix='sutra-checkpoint-library/v1/';
const max=262144,wireMax=2*max+1024,bytes=x=>new TextEncoder().encode(x).byteLength;
const key=slot=>{if(!CHECKPOINT_LIBRARY_SLOTS.includes(slot))throw Error('LIBRARY_SLOT');return prefix+slot;};
const fail=()=>{throw Error('LIBRARY_REFUSED');};
export function createCheckpointLibrary(getStorage=()=>globalThis.localStorage){
 return Object.freeze({
  async retain(slot,checkpoint){
   const k=key(slot),text=checkpoint?.text,pin=checkpoint?.pin;
   if(typeof text!=='string'||bytes(text)>max)fail();
   const p=await openWorkspaceCheckpoint(text,pin);
   const wire=JSON.stringify({text:p.text,pin:p.pin});if(bytes(wire)>wireMax)fail();
   // Explicit replacement of one named slot; do not claim persistence if quota denied.
   const storage=getStorage();storage.setItem(k,wire);
   if(storage.getItem(k)!==wire)fail();
   return p;
  },
  async inspect(slot){
   const raw=getStorage().getItem(key(slot));
   if(raw===null)return null;
   if(typeof raw!=='string'||bytes(raw)>wireMax)fail();
   const x=parseUniqueJson(raw,{maxChars:wireMax,maxDepth:3});
   if(!x||Object.keys(x).length!==2||typeof x.text!=='string'||typeof x.pin!=='string'||bytes(x.text)>max)fail();
   return openWorkspaceCheckpoint(x.text,x.pin);
  },
  forget(slot){getStorage().removeItem(key(slot));}
 });
}
