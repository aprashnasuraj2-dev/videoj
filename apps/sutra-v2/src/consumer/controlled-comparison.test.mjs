import test from 'node:test';import assert from 'node:assert/strict';import {runDeadlineComparison} from './controlled-comparison.mjs';
const dig=n=>String(n).repeat(64);
const peer={selection:[{peerUrl:'https://peer.test/deadline',name:'deadline_desk',front:'reader',origin:'https://peer.test',digests:{manifest:dig(1),definition:dig(2)}}],decide:async()=>true};
const connections={comparisonRoute:()=>({routeRef:'byok:account-1:groq:model-a',provider:'groq',model:'model-a'}),adapterForRun:async()=>({})};
const root={name:'consumer',artifactDigests:{definition:dig(3)}};
function execution({peer:withPeer,limits,onReady}){
 onReady({routeRef:'byok:account-1:groq:model-a',provider:'groq',model:'model-a',roles:['planner']});
 const projected=JSON.stringify({sourceType:'peer_same_origin_mcp_unverified',truthStatus:'unverified',origin:'https://peer.test',tool:'find_open_calls',content:[],structuredContent:{calls:[{id:'qnx',title:'QNX Global Hackathon',deadline:'2026-12-20T04:00+09:00',url:'https://qnx.test/'}]}});
 return Promise.resolve({text:withPeer?'QNX Global Hackathon closes December 20, 2026 — https://qnx.test/':'I do not have a current board source.',modelCalls:2,toolCalls:withPeer?2:0,reportedTokens:withPeer?500:100,events:[],publication:{name:'consumer',digests:{manifest:dig(4),definition:dig(3)}},...(withPeer?{completedPeerInvocations:[{peerUrl:'https://peer.test/deadline',name:'deadline_desk',origin:'https://peer.test',digests:{manifest:dig(1),definition:dig(2)}}],peerReadEvaluation:[{tool:'find_open_calls',projected}],peerReadReceipts:[]}:{})});
}
test('controlled comparison runs baseline first, peer second and scores both against one frozen board',async()=>{
 const calls=[];const r=await runDeadlineComparison({origin:'https://sutra.test',mode:'byok',question:'Find deadlines',connections,peer,appRevision:'a'.repeat(40),dependencies:{nowIso:()=> '2026-12-13T00:00:00.000Z',loadLocalNetwork:async()=>root,executeSession:async args=>{calls.push({peer:!!args.peer,limits:args.limits});return execution(args);}}});
 assert.deepEqual(calls.map(x=>x.peer),[false,true]);assert.equal(calls[0].limits.maxTotalCalls,12);assert.equal(calls[1].limits.maxTotalCalls,10);
 assert.equal(r.comparison.comparable,true);assert.deepEqual(r.evaluations.a.matched,[]);assert.deepEqual(r.evaluations.b.matched,['qnx']);assert.ok(r.fixturePack?.digest);assert.equal(JSON.stringify(r.record).includes('QNX Global Hackathon'),false);
});
test('BYOK comparison refuses automatic or fallback route policy before dispatch',async()=>{
 const bad={comparisonRoute:()=>{throw Error('COMPARISON_ROUTE_NOT_FIXED');},adapterForRun:async()=>({})};
 await assert.rejects(runDeadlineComparison({origin:'https://sutra.test',mode:'byok',question:'Find deadlines',connections:bad,peer,appRevision:'a'.repeat(40),dependencies:{nowIso:()=> '2026-12-13T00:00:00.000Z',loadLocalNetwork:async()=>root,executeSession:execution}}),/COMPARISON_ROUTE_NOT_FIXED/);
});
