import test from 'node:test';import assert from 'node:assert/strict';
import {createCheckpointLibrary} from '../src/checkpoint-library.js';
import {exportWorkspaceCheckpoint} from '../../../packages/sutra-knowledge/workspace-checkpoint.js';
const draft=q=>JSON.stringify({version:1,question:q,sources:[],bindings:[]});
test('explicit local checkpoint slots retain exact bytes, replay after reopen and reject tampering',async()=>{
 let accessed=0;const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const make=()=>createCheckpointLibrary(()=>{accessed++;return storage;});const library=make();assert.equal(accessed,0);
 const a=await exportWorkspaceCheckpoint({draftText:draft('Question A?')});const b=await exportWorkspaceCheckpoint({draftText:draft('Question B?')});
 await library.retain('1',a);await library.retain('2',b);assert.equal((await make().inspect('1')).pin,a.pin);assert.equal((await make().inspect('2')).pin,b.pin);
 const k=[...map.keys()][0],v=JSON.parse(map.get(k));v.text+=' ';map.set(k,JSON.stringify(v));await assert.rejects(make().inspect('1'));assert.equal((await make().inspect('2')).pin,b.pin);
 library.forget('1');assert.equal(await library.inspect('1'),null);await assert.rejects(library.inspect('../private'));
 const quota=createCheckpointLibrary(()=>({setItem(){throw Error('QuotaExceededError');}}));await assert.rejects(quota.retain('1',a));assert.equal((await library.inspect('2')).pin,b.pin);
});
