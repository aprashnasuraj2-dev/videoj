import test from 'node:test';import assert from 'node:assert/strict';
import {createSharedResourceAuthority} from '../shared-resource-authority.js';
const pin=c=>'sha256:'+c.repeat(64),op=c=>'op_'+c.repeat(32);
const limits=(r,c,b,t,a)=>({maxReservations:r,maxCostMicros:c,maxInputBytes:b,maxOutputTokens:t,maxConcurrent:a});
let tick=0,seed=1;
const make=(overrides={})=>createSharedResourceAuthority({
 globalLimits:limits(8,100,1000,100,2),
 providerPolicies:[{providerId:'provider-a',limits:limits(4,80,800,80,2),defaultCostMicros:10},{providerId:'provider-b',limits:limits(4,80,800,80,2),defaultCostMicros:10}],
 investigationLimits:limits(4,60,600,60,2),operationLimits:limits(1,40,400,40,1),leaseTicks:10,
 randomBytes:n=>new Uint8Array(n).fill(seed++),clock:()=>tick,...overrides
});
test('global, provider, investigation and operation quotas are simultaneous authorities',()=>{
 tick=0;seed=1;const a=make();
 const x=a.reserve({providerId:'provider-a',investigationId:pin('a'),operationId:op('1'),inputBytes:100,maxOutputTokens:10,estimatedCostMicros:30});a.settle(x.leaseId,{actualCostMicros:30});
 const y=a.reserve({providerId:'provider-b',investigationId:pin('a'),operationId:op('2'),inputBytes:100,maxOutputTokens:10,estimatedCostMicros:30});a.settle(y.leaseId,{actualCostMicros:30});
 assert.throws(()=>a.reserve({providerId:'provider-a',investigationId:pin('a'),operationId:op('3'),inputBytes:1,maxOutputTokens:1,estimatedCostMicros:1}),e=>e.code==='QUOTA','investigation cost is exhausted even though provider/global remain');
});
test('unknown operation cannot silently retry against another recipient and holds concurrency until expiry',()=>{
 tick=0;seed=1;const a=make({globalLimits:limits(8,100,1000,100,1),providerPolicies:[{providerId:'provider-a',limits:limits(4,80,800,80,1),defaultCostMicros:10},{providerId:'provider-b',limits:limits(4,80,800,80,1),defaultCostMicros:10}],investigationLimits:limits(8,100,1000,100,1)});
 const x=a.reserve({providerId:'provider-a',investigationId:pin('b'),operationId:op('a'),inputBytes:10,maxOutputTokens:5});a.markUnknown(x.leaseId);
 assert.throws(()=>a.reserve({providerId:'provider-b',investigationId:pin('b'),operationId:op('a'),inputBytes:10,maxOutputTokens:5}),e=>e.code==='OUTCOME_UNKNOWN');
 assert.throws(()=>a.reserve({providerId:'provider-b',investigationId:pin('c'),operationId:op('b'),inputBytes:10,maxOutputTokens:5}),e=>e.code==='QUOTA');
 tick=10;a.prune();const y=a.reserve({providerId:'provider-b',investigationId:pin('c'),operationId:op('b'),inputBytes:10,maxOutputTokens:5});assert.equal(y.state,'active');
 const s=a.snapshot();assert.equal(s.global.used.reservations,2);assert.equal(s.global.used.reservedCostMicros,20);assert.equal(s.states['unknown-expired'],1);
});
test('settlement overrun is recorded rather than hidden or refunded',()=>{
 tick=0;seed=1;const a=make();const x=a.reserve({providerId:'provider-a',investigationId:pin('c'),operationId:op('c'),inputBytes:10,maxOutputTokens:5,estimatedCostMicros:10});
 const settled=a.settle(x.leaseId,{actualCostMicros:25});assert.equal(settled.state,'settled-overrun');const s=a.snapshot();assert.equal(s.global.used.reservedCostMicros,10);assert.equal(s.global.used.actualCostMicros,25);assert.equal(s.global.used.overrunCostMicros,15);assert.equal(s.global.used.committedCostMicros,25);
 assert.throws(()=>a.settle(x.leaseId,{actualCostMicros:24}),e=>e.code==='SETTLEMENT_CONFLICT');
});

test('known response with unknown invoice cost settles concurrency without pretending cost precision',()=>{
 tick=0;seed=1;const a=make();const x=a.reserve({providerId:'provider-a',investigationId:pin('7'),operationId:op('7'),inputBytes:11,maxOutputTokens:5,estimatedCostMicros:12});
 const settled=a.settle(x.leaseId);assert.equal(settled.state,'settled-cost-unknown');assert.equal(settled.actualCostMicros,null);
 const s=a.snapshot();assert.equal(s.global.used.active,0);assert.equal(s.global.used.reservedCostMicros,12);assert.equal(s.global.used.actualCostMicros,0);assert.equal(s.global.used.committedCostMicros,12);
});

test('pre-effect refusal releases only concurrency, never cumulative reservation',()=>{
 tick=0;seed=1;const a=make({globalLimits:limits(2,20,100,20,1),investigationLimits:limits(2,20,100,20,1),providerPolicies:[{providerId:'provider-a',limits:limits(2,20,100,20,1),defaultCostMicros:10}],operationLimits:limits(1,10,50,10,1)});
 const x=a.reserve({providerId:'provider-a',investigationId:pin('d'),operationId:op('d'),inputBytes:10,maxOutputTokens:5});a.releaseBeforeEffect(x.leaseId);const s=a.snapshot();assert.equal(s.global.used.active,0);assert.equal(s.global.used.reservations,1);assert.equal(s.global.used.reservedCostMicros,10);
 assert.throws(()=>a.reserve({providerId:'provider-a',investigationId:pin('d'),operationId:op('d'),inputBytes:1,maxOutputTokens:1}),e=>e.code==='DUPLICATE_OPERATION');
});
test('parallel reservations cannot oversubscribe a one-slot global concurrency limit',async()=>{
 tick=0;seed=1;const a=make({globalLimits:limits(8,100,1000,100,1),providerPolicies:[{providerId:'provider-a',limits:limits(4,80,800,80,1),defaultCostMicros:10},{providerId:'provider-b',limits:limits(4,80,800,80,1),defaultCostMicros:10}],investigationLimits:limits(8,100,1000,100,1)});
 const jobs=[op('1'),op('2')].map(operationId=>Promise.resolve().then(()=>a.reserve({providerId:'provider-a',investigationId:pin('e'),operationId,inputBytes:10,maxOutputTokens:5})));
 const settled=await Promise.allSettled(jobs);assert.equal(settled.filter(x=>x.status==='fulfilled').length,1);assert.equal(settled.filter(x=>x.status==='rejected'&&x.reason.code==='QUOTA').length,1);assert.equal(a.snapshot().global.used.active,1);
});
test('snapshot is metadata-only and exposes bounded state/cleanup limits',()=>{
 tick=0;seed=1;const a=make();const x=a.reserve({providerId:'provider-a',investigationId:pin('f'),operationId:op('f'),inputBytes:12,maxOutputTokens:6});a.markUnknown(x.leaseId);const text=JSON.stringify(a.snapshot());
 assert.match(text,/sutra-shared-resource-authority\/v1/);assert.doesNotMatch(text,/credential|disclosedValue|secret/i);assert.equal(a.snapshot().limits.maxOperations,10000);assert.equal(a.snapshot().limits.maxLeases,20000);
});

test('cleanup cursor preserves expiry order when later leases settle before an earlier active lease',()=>{
 tick=0;seed=1;const a=make({globalLimits:limits(4,100,1000,100,2),investigationLimits:limits(4,100,1000,100,2),providerPolicies:[{providerId:'provider-a',limits:limits(4,100,1000,100,2),defaultCostMicros:1}]});
 const first=a.reserve({providerId:'provider-a',investigationId:pin('8'),operationId:op('8'),inputBytes:1,maxOutputTokens:1});
 const second=a.reserve({providerId:'provider-a',investigationId:pin('8'),operationId:op('9'),inputBytes:1,maxOutputTokens:1});
 a.settle(second.leaseId);assert.equal(a.snapshot().cleanup.cursor,0);
 a.settle(first.leaseId);const s=a.snapshot();assert.equal(s.cleanup.cursor,2);assert.equal(s.cleanup.pendingFromCursor,0);assert.equal(s.global.used.active,0);
});
test('full 10000-operation bound advances cleanup amortized without retaining a scan frontier',()=>{
 let counter=1;const randomBytes=n=>{const b=new Uint8Array(n);let v=counter++;for(let i=0;i<6;i++){b[n-1-i]=v&255;v=Math.floor(v/256);}return b;};
 const total=10000,a=createSharedResourceAuthority({
  globalLimits:limits(total,total,total,total,1),
  providerPolicies:[{providerId:'provider-a',limits:limits(total,total,total,total,1),defaultCostMicros:1}],
  investigationLimits:limits(total,total,total,total,1),operationLimits:limits(1,1,1,1,1),leaseTicks:1000000,randomBytes,clock:()=>0
 });
 for(let i=0;i<total;i++){const id='op_'+i.toString(16).padStart(32,'0'),lease=a.reserve({providerId:'provider-a',investigationId:pin('9'),operationId:id,inputBytes:1,maxOutputTokens:1});a.settle(lease.leaseId);}
 const s=a.snapshot();assert.equal(s.operations.length,total);assert.equal(s.cleanup.queuedLeases,total);assert.equal(s.cleanup.cursor,total);assert.equal(s.cleanup.pendingFromCursor,0);assert.equal(s.cleanup.worstCaseRetainedEntries,20000);assert.equal(s.global.used.reservations,total);
});

test('entropy callback cannot reenter resource authority',()=>{
 tick=0;seed=1;let a,attempted=0;
 const req={providerId:'provider-a',investigationId:pin('a'),operationId:op('1'),inputBytes:10,maxOutputTokens:5};
 a=make({randomBytes:n=>{if(++attempted===1)assert.throws(()=>a.reserve({...req,operationId:op('2')}),e=>e.code==='REENTRANT');return new Uint8Array(n).fill(seed++);}});
 a.reserve(req);assert.equal(attempted,1);assert.equal(a.snapshot().global.used.reservations,1);
});
test('denied unique scope requests do not exhaust retained registries',()=>{
 tick=0;seed=1;const a=make();
 for(let i=0;i<1100;i++)assert.throws(()=>a.reserve({providerId:'provider-a',investigationId:'sha256:'+i.toString(16).padStart(64,'0'),operationId:op('1'),inputBytes:401,maxOutputTokens:1}),e=>e.code==='QUOTA');
 assert.equal(a.snapshot().investigations.length,0);assert.equal(a.snapshot().operations.length,0);
 a.reserve({providerId:'provider-a',investigationId:pin('a'),operationId:op('1'),inputBytes:1,maxOutputTokens:1});assert.equal(a.snapshot().operations.length,1);
});
test('contradictory late contact after local refusal is conservatively unknown',()=>{
 tick=0;seed=1;const a=make(),r={providerId:'provider-a',investigationId:pin('a'),operationId:op('1'),inputBytes:1,maxOutputTokens:1};
 const x=a.reserve(r);a.releaseBeforeEffect(x.leaseId);assert.equal(a.markUnknown(x.leaseId).state,'unknown-expired');
 assert.throws(()=>a.reserve({...r,providerId:'provider-b'}),e=>e.code==='OUTCOME_UNKNOWN');
});
test('settlement rejects accessors without executing supplied getter',()=>{
 tick=0;seed=1;const a=make(),x=a.reserve({providerId:'provider-a',investigationId:pin('a'),operationId:op('1'),inputBytes:1,maxOutputTokens:1});let reads=0;
 assert.throws(()=>a.settle(x.leaseId,{get actualCostMicros(){reads++;return 0;}}),e=>e.code==='USAGE');assert.equal(reads,0);assert.equal(a.inspectLease(x.leaseId).active,true);
 a.settle(x.leaseId,{actualCostMicros:0});assert.equal(a.inspectLease(x.leaseId).active,false);
});
test('late invoice sum stays exact beyond safe integer range',()=>{
 const total=9010;let t=0,counter=1;
 const a=createSharedResourceAuthority({globalLimits:limits(total+1,1,total+1,total+1,1),providerPolicies:[{providerId:'provider-a',limits:limits(total+1,1,total+1,total+1,1),defaultCostMicros:0}],investigationLimits:limits(total+1,1,total+1,total+1,1),operationLimits:limits(1,1,1,1,1),leaseTicks:1,randomBytes:n=>{const b=new Uint8Array(n);b[0]=counter&255;b[1]=(counter++>>8)&255;return b;},clock:()=>t});
 const ids=[];for(let i=0;i<total;i++){ids.push(a.reserve({providerId:'provider-a',investigationId:pin('a'),operationId:'op_'+i.toString(16).padStart(32,'0'),inputBytes:1,maxOutputTokens:1}).leaseId);t++;}
 for(const id of ids)a.settle(id,{actualCostMicros:1000000000000});
 const s=a.snapshot().global.used;assert.equal(s.costOverflow,true);assert.equal(s.exactCostMicros.actual,'9010000000000000');assert.equal(s.committedCostMicros,Number.MAX_SAFE_INTEGER);assert.doesNotThrow(()=>JSON.stringify(a.snapshot()));
 assert.throws(()=>a.reserve({providerId:'provider-a',investigationId:pin('a'),operationId:op('f'),inputBytes:1,maxOutputTokens:1}),e=>e.code==='QUOTA');
});

test('late invoice reconciles unknown cost at every accounting scope exactly once without a new dispatch',()=>{tick=0;seed=1;const a=make(),request={providerId:'provider-a',investigationId:pin('a'),operationId:op('1'),inputBytes:1,maxOutputTokens:1,estimatedCostMicros:10},lease=a.reserve(request);a.settle(lease.leaseId);let x=a.snapshot();for(const used of [x.global.used,x.providers[0].used,x.investigations[0].used,x.operations[0].used])assert.equal(used.unknownInvoiceCount,1);assert.equal(a.reconcileInvoice(lease.leaseId,{actualCostMicros:25}).state,'settled-overrun');a.reconcileInvoice(lease.leaseId,{actualCostMicros:25});x=a.snapshot();for(const used of [x.global.used,x.providers[0].used,x.investigations[0].used,x.operations[0].used]){assert.equal(used.unknownInvoiceCount,0);assert.equal(used.actualCostMicros,25);assert.equal(used.committedCostMicros,25);assert.equal(used.reservations,1);}assert.throws(()=>a.reconcileInvoice(lease.leaseId,{actualCostMicros:24}),e=>e.code==='SETTLEMENT_CONFLICT');assert.throws(()=>a.reserve(request),e=>e.code==='DUPLICATE_OPERATION');});
