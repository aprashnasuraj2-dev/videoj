// Explicit durable reviewed-merge host profile. The store validates every
// imported snapshot and append-only relation under the real writer lock.
import {openLocalReviewedMergeStore,createFlockedReviewedMergeStore} from './local-history-store.mjs';
import {openReviewedMergeHistory,createReviewedMergeHistory} from './reviewed-merge-history.js';
async function bind(store){
 async function open(expected){const s=await store.read(expected);return openReviewedMergeHistory(s.historyText,s.digest);}
 async function mutate(expected,op){
  const h=await open(expected),next=await op(h);
  return store.append({expectedHead:expected,nextText:next.historyText,nextPin:next.digest});
 }
 return Object.freeze({
  async initializePrimary({historyText,historyPin}={}){
   const h=await createReviewedMergeHistory(historyText,historyPin),s=h.snapshot();return store.initialize(s.historyText,s.digest);
  },
  async initializeSnapshot({historyText,historyPin}={}){return store.initialize(historyText,historyPin);},
  async appendSnapshot({expectedHistoryPin,historyText,historyPin}={}){return store.append({expectedHead:expectedHistoryPin,nextText:historyText,nextPin:historyPin});},
  read:expected=>store.read(expected),
  async restore({expectedHistoryPin,versionPin}={}){return (await open(expectedHistoryPin)).restore(versionPin);},
  async compareAncestry(input={}){return (await open(input.expectedHistoryPin)).compareAncestry(input);},
  async prepareMerge(input={}){return (await open(input.expectedHistoryPin)).prepareMerge(input);},
  async appendReviewedMerge(input={}){return mutate(input.expectedHistoryPin,h=>h.appendReviewedMerge(input));},
  async append(input={}){return mutate(input.expectedHistoryPin,h=>h.append(input));},
  async fork(input={}){return mutate(input.expectedHistoryPin,h=>h.fork(input));}
 });
}
export async function createDurableReviewedMergeHistory(directory,options){return bind(await createFlockedReviewedMergeStore(directory,options));}
export async function openDurableReviewedMergeHistory(directory,options){return bind(await openLocalReviewedMergeStore(directory,options));}
