import test from 'node:test';
import assert from 'node:assert/strict';
import {createProviderBudgetLedger,BudgetLedgerError} from '../budget-ledger.js';
import {createEphemeralCredentialVault} from '../credential-vault.js';

const catalog=[
 {id:'provider-a',label:'Provider A',models:['alpha']},
 {id:'provider-b',label:'Provider B',models:['beta']}
];
let seed=1;
const randomBytes=length=>{const out=new Uint8Array(length);out.fill(seed++);return out;};
const profiles=()=>{
 seed=1;
 const vault=createEphemeralCredentialVault({catalog,randomBytes});
 const a=vault.addProfile({providerId:'provider-a',label:'A',credential:'SECRET_ALPHA_123'});
 const b=vault.addProfile({providerId:'provider-b',label:'B',credential:'SECRET_BETA_456'});
 return {vault,a,b};
};
const make=(ids,overrides={})=>createProviderBudgetLedger({
 global:{maxCalls:4,maxInputBytes:1000,maxOutputTokens:400,maxConcurrent:2},
 profiles:ids.map(profileId=>({profileId,limits:{maxCalls:3,maxInputBytes:800,maxOutputTokens:300,maxConcurrent:1}})),
 leaseTicks:10,randomBytes,
 ...overrides
});

test('multiple opaque profiles reserve independently under one global ceiling',()=>{
 const {vault,a,b}=profiles(),ledger=make([a.profile.profileId,b.profile.profileId]);
 const l1=ledger.reserve({profileId:a.profile.profileId,inputBytes:100,maxOutputTokens:100,now:0});
 const l2=ledger.reserve({profileId:b.profile.profileId,inputBytes:100,maxOutputTokens:100,now:0});
 assert.equal(l1.state,'active');assert.equal(l2.state,'active');
 assert.throws(()=>ledger.reserve({profileId:a.profile.profileId,inputBytes:50,maxOutputTokens:50,now:0}),e=>e.code==='QUOTA','per-profile concurrency');
 assert.throws(()=>ledger.reserve({profileId:b.profile.profileId,inputBytes:50,maxOutputTokens:50,now:0}),e=>e.code==='QUOTA','per-profile concurrency');
 const snap=ledger.snapshot();
 assert.equal(snap.global.used.calls,2);assert.equal(snap.global.used.active,2);
 assert.deepEqual(snap.profiles.map(x=>x.used.calls),[1,1]);
 assert.equal(JSON.stringify(snap).includes('SECRET_ALPHA_123'),false);
 assert.equal(JSON.stringify(snap).includes('SECRET_BETA_456'),false);
 assert.equal(JSON.stringify(vault.exportMetadata()).includes('SECRET_'),false);
});

test('completion records actual use but never refunds admitted daily reservation',()=>{
 const {a,b}=profiles(),ledger=make([a.profile.profileId,b.profile.profileId]);
 const l=ledger.reserve({profileId:a.profile.profileId,inputBytes:200,maxOutputTokens:120,now:1});
 const settled=ledger.settle(l.leaseId,{actualInputBytes:150,actualOutputTokens:40,now:2});
 assert.equal(settled.state,'settled');
 let snap=ledger.snapshot();
 assert.deepEqual(snap.global.used,{calls:1,inputBytes:200,outputTokens:120,actualInputBytes:150,actualOutputTokens:40,active:0,unknown:0});
 assert.deepEqual(snap.profiles[0].used,snap.global.used);
 // Same settlement is idempotent; conflicting usage is not.
 assert.equal(ledger.settle(l.leaseId,{actualInputBytes:150,actualOutputTokens:40,now:3}).state,'settled');
 assert.throws(()=>ledger.settle(l.leaseId,{actualInputBytes:151,actualOutputTokens:40,now:3}),e=>e.code==='SETTLEMENT_CONFLICT');
 // Lower actual usage did not restore reserved counters.
 ledger.reserve({profileId:a.profile.profileId,inputBytes:300,maxOutputTokens:100,now:3});
 snap=ledger.snapshot();assert.equal(snap.profiles[0].used.inputBytes,500);assert.equal(snap.profiles[0].used.outputTokens,220);
});

test('unknown and abandoned work retain daily charge while concurrency expires deterministically',()=>{
 const {a,b}=profiles(),ledger=make([a.profile.profileId,b.profile.profileId]);
 const a1=ledger.reserve({profileId:a.profile.profileId,inputBytes:100,maxOutputTokens:100,now:5});
 assert.equal(ledger.markUnknown(a1.leaseId,{now:6}).state,'unknown');
 assert.equal(ledger.snapshot().global.used.unknown,1);
 // Same profile remains concurrency-blocked until logical expiry.
 assert.throws(()=>ledger.reserve({profileId:a.profile.profileId,inputBytes:10,maxOutputTokens:10,now:14}),e=>e.code==='QUOTA');
 assert.equal(ledger.prune(15),1);
 const after=ledger.snapshot();
 assert.equal(after.global.used.active,0);assert.equal(after.global.used.unknown,0);
 assert.equal(after.global.used.calls,1);assert.equal(after.global.used.outputTokens,100);
 const a2=ledger.reserve({profileId:a.profile.profileId,inputBytes:100,maxOutputTokens:100,now:15});
 assert.equal(ledger.abandonKnown(a2.leaseId,{now:16}).state,'closed-unreconciled');
 const snap=ledger.snapshot();assert.equal(snap.global.used.calls,2);assert.equal(snap.global.used.inputBytes,200);assert.equal(snap.global.used.active,0);
});

test('all active leases expire for concurrency even when caller dies before marking unknown',()=>{
 const {a,b}=profiles(),ledger=make([a.profile.profileId,b.profile.profileId]);
 const l=ledger.reserve({profileId:a.profile.profileId,inputBytes:100,maxOutputTokens:100,now:0});
 assert.equal(ledger.snapshot().global.used.active,1);
 assert.equal(ledger.prune(9),0);assert.equal(ledger.prune(10),1);
 assert.equal(ledger.inspectLease(l.leaseId).state,'lease-expired');
 assert.equal(ledger.snapshot().global.used.calls,1,'expiry is not a refund');
 ledger.reserve({profileId:a.profile.profileId,inputBytes:100,maxOutputTokens:100,now:10});
});

test('malicious or inconsistent usage reports cannot widen a reservation',()=>{
 const {a,b}=profiles(),ledger=make([a.profile.profileId,b.profile.profileId]);
 const l=ledger.reserve({profileId:a.profile.profileId,inputBytes:100,maxOutputTokens:80,now:0});
 for(const report of [
  {actualInputBytes:101,actualOutputTokens:1,now:1},
  {actualInputBytes:1,actualOutputTokens:81,now:1},
  {actualInputBytes:-1,actualOutputTokens:1,now:1},
  {actualInputBytes:1.5,actualOutputTokens:1,now:1}
 ])assert.throws(()=>ledger.settle(l.leaseId,report),e=>e.code==='USAGE');
 assert.equal(ledger.inspectLease(l.leaseId).state,'active');
 ledger.settle(l.leaseId,{actualInputBytes:100,actualOutputTokens:80,now:1});
});

test('global resource and call ceilings remain authoritative across profiles',()=>{
 const {a,b}=profiles();
 const ledger=createProviderBudgetLedger({
  global:{maxCalls:2,maxInputBytes:250,maxOutputTokens:150,maxConcurrent:2},
  profiles:[
   {profileId:a.profile.profileId,limits:{maxCalls:2,maxInputBytes:250,maxOutputTokens:150,maxConcurrent:1}},
   {profileId:b.profile.profileId,limits:{maxCalls:2,maxInputBytes:250,maxOutputTokens:150,maxConcurrent:1}}
  ],
  leaseTicks:5,randomBytes
 });
 const x=ledger.reserve({profileId:a.profile.profileId,inputBytes:100,maxOutputTokens:75,now:0});
 const y=ledger.reserve({profileId:b.profile.profileId,inputBytes:100,maxOutputTokens:75,now:0});
 assert.throws(()=>ledger.reserve({profileId:a.profile.profileId,inputBytes:1,maxOutputTokens:1,now:5}),e=>e.code==='QUOTA','daily call cap survives lease expiry');
 // reserve() prunes expired concurrency before evaluating the still-retained
 // daily call/resource charge, so an explicit second prune is idempotent.
 assert.equal(ledger.prune(5),0);assert.equal(ledger.snapshot().global.used.active,0);
 assert.equal(ledger.snapshot().global.used.calls,2);
 assert.equal(ledger.inspectLease(x.leaseId).state,'lease-expired');assert.equal(ledger.inspectLease(y.leaseId).state,'lease-expired');
});

test('configuration is closed, forged leases fail and random collisions are bounded',()=>{
 const {a,b}=profiles();
 assert.throws(()=>createProviderBudgetLedger({
  global:{maxCalls:2,maxInputBytes:10,maxOutputTokens:10,maxConcurrent:1,usd:1},
  profiles:[{profileId:a.profile.profileId,limits:{maxCalls:1,maxInputBytes:10,maxOutputTokens:10,maxConcurrent:1}}]
 }),e=>e.code==='LIMITS');
 const ledger=make([a.profile.profileId,b.profile.profileId]);
 assert.throws(()=>ledger.inspectLease('0'.repeat(32)),e=>e.code==='LEASE');
 assert.throws(()=>ledger.reserve({profileId:'f'.repeat(32),inputBytes:1,maxOutputTokens:1,now:0}),e=>e.code==='REQUEST');
 const fixed=()=>new Uint8Array(16).fill(9);
 const collision=createProviderBudgetLedger({
  global:{maxCalls:3,maxInputBytes:100,maxOutputTokens:100,maxConcurrent:2},
  profiles:[
   {profileId:a.profile.profileId,limits:{maxCalls:3,maxInputBytes:100,maxOutputTokens:100,maxConcurrent:2}},
   {profileId:b.profile.profileId,limits:{maxCalls:3,maxInputBytes:100,maxOutputTokens:100,maxConcurrent:2}}
  ],leaseTicks:10,randomBytes:fixed
 });
 collision.reserve({profileId:a.profile.profileId,inputBytes:1,maxOutputTokens:1,now:0});
 assert.throws(()=>collision.reserve({profileId:b.profile.profileId,inputBytes:1,maxOutputTokens:1,now:0}),e=>e.code==='RANDOM_COLLISION');
});

test('budget errors and snapshots carry no provider credential or billing claim',()=>{
 const {a,b}=profiles(),ledger=make([a.profile.profileId,b.profile.profileId]);
 try{ledger.reserve({profileId:a.profile.profileId,inputBytes:2_000_000,maxOutputTokens:1,now:0});assert.fail();}
 catch(error){assert.equal(error.message.includes('SECRET'),false);}
 const text=JSON.stringify(ledger.snapshot());
 assert.equal(text.includes('credential'),false);
 assert.equal(text.includes('usd'),false);
 assert.equal(text.includes('price'),false);
});


test('profiles can be registered and disabled dynamically without erasing prior reservations',()=>{
 const {a,b}=profiles();
 const ledger=createProviderBudgetLedger({
  global:{maxCalls:4,maxInputBytes:1000,maxOutputTokens:400,maxConcurrent:2},
  profiles:[],leaseTicks:10,randomBytes
 });
 assert.equal(ledger.snapshot().profiles.length,0);
 const limit={maxCalls:3,maxInputBytes:800,maxOutputTokens:300,maxConcurrent:1};
 assert.equal(ledger.registerProfile({profileId:a.profile.profileId,limits:limit}).enabled,true);
 assert.equal(ledger.registerProfile({profileId:b.profile.profileId,limits:limit}).enabled,true);
 assert.throws(()=>ledger.registerProfile({profileId:a.profile.profileId,limits:limit}),e=>e.code==='PROFILE');
 const active=ledger.reserve({profileId:a.profile.profileId,inputBytes:100,maxOutputTokens:100,now:0});
 const disabled=ledger.disableProfile(a.profile.profileId);assert.equal(disabled.enabled,false);assert.equal(disabled.used.calls,1);
 assert.throws(()=>ledger.reserve({profileId:a.profile.profileId,inputBytes:1,maxOutputTokens:1,now:1}),e=>e.code==='PROFILE_DISABLED');
 // Disabling future admission does not discard or rewrite a previously admitted
 // provider contact; its actual usage can still be reconciled.
 ledger.settle(active.leaseId,{actualInputBytes:50,actualOutputTokens:20,now:1});
 const snap=ledger.snapshot(),aRow=snap.profiles.find(x=>x.profileId===a.profile.profileId);
 assert.equal(aRow.enabled,false);assert.equal(aRow.used.calls,1);assert.equal(aRow.used.actualOutputTokens,20);
 assert.throws(()=>ledger.registerProfile({profileId:a.profile.profileId,limits:limit}),e=>e.code==='PROFILE','disabled IDs remain reserved for audit history');
 assert.equal(JSON.stringify(snap).includes('SECRET_'),false);
});

test('dynamic profile cardinality is bounded and closed configuration rejects hidden fields',()=>{
 const global={maxCalls:20,maxInputBytes:10000,maxOutputTokens:10000,maxConcurrent:8};
 const ledger=createProviderBudgetLedger({global,profiles:[],leaseTicks:10,randomBytes});
 const limit={maxCalls:2,maxInputBytes:1000,maxOutputTokens:1000,maxConcurrent:1};
 for(let i=1;i<=8;i++)ledger.registerProfile({profileId:i.toString(16).padStart(32,'0'),limits:limit});
 assert.throws(()=>ledger.registerProfile({profileId:'f'.repeat(32),limits:limit}),e=>e.code==='PROFILE');
 const hidden={profileId:'e'.repeat(32),limits:limit};
 Object.defineProperty(hidden,'secret',{value:'not allowed',enumerable:false});
 const fresh=createProviderBudgetLedger({global,profiles:[],leaseTicks:10,randomBytes});
 assert.throws(()=>fresh.registerProfile(hidden),e=>e.code==='PROFILE');
});


test('lease expiry arithmetic refuses unsafe clock overflow before any reservation',()=>{
 const {a,b}=profiles(),ledger=make([a.profile.profileId,b.profile.profileId]);
 assert.throws(()=>ledger.reserve({
  profileId:a.profile.profileId,inputBytes:1,maxOutputTokens:1,now:Number.MAX_SAFE_INTEGER-5
 }),e=>e.code==='CLOCK');
 const snap=ledger.snapshot();assert.equal(snap.global.used.calls,0);assert.equal(snap.global.used.active,0);
});


test('budget clock is monotonic so callers cannot move time backward to manipulate lease state',()=>{
 const {a,b}=profiles(),ledger=make([a.profile.profileId,b.profile.profileId]);
 ledger.reserve({profileId:a.profile.profileId,inputBytes:10,maxOutputTokens:10,now:100});
 assert.throws(()=>ledger.prune(99),e=>e.code==='CLOCK');
 assert.throws(()=>ledger.reserve({profileId:b.profile.profileId,inputBytes:10,maxOutputTokens:10,now:50}),e=>e.code==='CLOCK');
 const snap=ledger.snapshot();assert.equal(snap.global.used.calls,1);assert.equal(snap.global.used.active,1);
 assert.equal(ledger.prune(110),1);assert.equal(ledger.snapshot().global.used.active,0);
});

test('delayed failure after logical lease expiry retains unknown outcome and reservation',()=>{
 const {a,b}=profiles(),ledger=make([a.profile.profileId,b.profile.profileId]);
 const lease=ledger.reserve({profileId:a.profile.profileId,inputBytes:100,maxOutputTokens:80,now:0});
 assert.equal(ledger.markUnknown(lease.leaseId,{now:10}).state,'unknown-expired');
 assert.equal(ledger.markUnknown(lease.leaseId,{now:11}).state,'unknown-expired');
 assert.equal(ledger.abandonKnown(lease.leaseId,{now:11}).state,'unknown-expired');
 const snap=ledger.snapshot();
 assert.equal(snap.outcomes['unknown-expired'],1);
 assert.equal(snap.global.used.unknown,0,'active unknown is distinct from expired unknown');
 assert.equal(snap.global.used.active,0);
 assert.equal(snap.global.used.outputTokens,80);
 assert.ok(Object.isFrozen(snap.outcomes));
 const replacement=ledger.reserve({profileId:a.profile.profileId,inputBytes:50,maxOutputTokens:40,now:11});
 assert.equal(ledger.settle(lease.leaseId,{actualInputBytes:50,actualOutputTokens:10,now:12}).state,'settled');
 assert.equal(ledger.snapshot().global.used.active,1,'late settlement cannot release replacement');
 assert.equal(ledger.snapshot().outcomes['unknown-expired'],0);
 assert.equal(ledger.snapshot().outcomes.settled,1);
 assert.equal(ledger.inspectLease(replacement.leaseId).state,'active');
 assert.equal(ledger.snapshot().global.used.outputTokens,120,'no refund');
});

test('abandon cannot relabel an uncertain active lease or release its logical capacity',()=>{
 const {a,b}=profiles(),ledger=make([a.profile.profileId,b.profile.profileId]);
 const lease=ledger.reserve({profileId:a.profile.profileId,inputBytes:20,maxOutputTokens:20,now:0});
 ledger.markUnknown(lease.leaseId,{now:1});
 assert.equal(ledger.abandonKnown(lease.leaseId,{now:2}).state,'unknown');
 assert.throws(()=>ledger.reserve({profileId:a.profile.profileId,inputBytes:1,maxOutputTokens:1,now:2}),e=>e.code==='QUOTA');
 ledger.prune(10);
 assert.equal(ledger.abandonKnown(lease.leaseId,{now:11}).state,'unknown-expired');
 assert.equal(ledger.snapshot().outcomes['unknown-expired'],1);
 assert.equal(ledger.snapshot().global.used.calls,1);
});

test('atomic four-level accounting preserves distinct provider groups and version budgets through failure and late reconciliation',()=>{
 const a='a'.repeat(32),b='b'.repeat(32),c='c'.repeat(32),v='sha256:'+'1'.repeat(64),w='sha256:'+'2'.repeat(64);
 const global={maxCalls:8,maxInputBytes:1000,maxOutputTokens:1000,maxConcurrent:4};
 const group={maxCalls:3,maxInputBytes:600,maxOutputTokens:600,maxConcurrent:1};
 const scope={maxCalls:2,maxInputBytes:300,maxOutputTokens:300,maxConcurrent:2};
 const ledger=createProviderBudgetLedger({global,providers:[{providerId:'same',limits:group},{providerId:'other',limits:global}],profiles:[{profileId:a,providerId:'same',limits:global},{profileId:b,providerId:'same',limits:global},{profileId:c,providerId:'other',limits:global}],leaseTicks:5,randomBytes});
 ledger.ensureInvestigation(v,scope);ledger.ensureInvestigation(w,scope);
 const reserve=(profileId,investigationVersion,now)=>ledger.reserve({profileId,investigationVersion,inputBytes:100,maxOutputTokens:100,now});
 const one=reserve(a,v,0);
 assert.throws(()=>reserve(b,w,0),e=>e.code==='QUOTA','provider group is shared across credentials and investigations');
 const two=reserve(c,v,0);
 assert.throws(()=>reserve(c,v,0),e=>e.code==='QUOTA','investigation call cap across providers');
 ledger.markUnknown(one.leaseId,{now:1});ledger.settle(two.leaseId,{actualInputBytes:75,actualOutputTokens:20,now:1});
 ledger.prune(5);
 const three=reserve(b,w,5);
 ledger.settle(one.leaseId,{actualInputBytes:80,actualOutputTokens:10,now:6});
 const snapshot=ledger.snapshot(),same=snapshot.providerGroups[0].used,first=snapshot.investigations[0].used;
 assert.deepEqual([same.calls,same.active,same.actualOutputTokens],[2,1,10]);
 assert.deepEqual([first.calls,first.active,first.unknown,first.actualOutputTokens],[2,0,0,30]);
 assert.deepEqual([snapshot.global.used.calls,snapshot.global.used.active,snapshot.global.used.outputTokens],[3,1,300]);
 assert.equal(ledger.inspectLease(three.leaseId).state,'active');
 assert.throws(()=>reserve(c,v,6),e=>e.code==='QUOTA','settlement never replenishes call budget');
 assert.throws(()=>ledger.ensureInvestigation(v,global),e=>e.code==='INVESTIGATION_CONFLICT');
 assert.equal(ledger.ensureInvestigation(v).used.calls,2);
 assert.throws(()=>reserve(c,'sha256:'+'3'.repeat(64),6),e=>e.code==='INVESTIGATION');
 assert.equal(ledger.snapshot().global.used.calls,3);
});

test('scope limits are immutable, scoped input and output caps are independent, and version cardinality is bounded',()=>{
 const a='a'.repeat(32),global={maxCalls:10,maxInputBytes:1000,maxOutputTokens:1000,maxConcurrent:4},ledger=createProviderBudgetLedger({global,profiles:[{profileId:a,limits:global}],randomBytes});
 const v='sha256:'+'0'.repeat(64),cap={maxCalls:5,maxInputBytes:100,maxOutputTokens:40,maxConcurrent:2};
 const row=ledger.ensureInvestigation(v,cap);cap.maxInputBytes=999;
 assert.equal(row.limits.maxInputBytes,100);assert.ok(Object.isFrozen(row.limits));
 assert.throws(()=>ledger.reserve({profileId:a,investigationVersion:v,inputBytes:101,maxOutputTokens:1,now:0}),e=>e.code==='QUOTA');
 assert.throws(()=>ledger.reserve({profileId:a,investigationVersion:v,inputBytes:1,maxOutputTokens:41,now:0}),e=>e.code==='QUOTA');
 for(let i=1;i<256;i++)ledger.ensureInvestigation('sha256:'+i.toString(16).padStart(64,'0'));
 assert.throws(()=>ledger.ensureInvestigation('sha256:'+'f'.repeat(64)),e=>e.code==='INVESTIGATION_LIMIT');
 assert.equal(ledger.snapshot().global.used.calls,0);
});

test('invocation reservations are single-use across profiles, expiry and unknown outcomes',()=>{
 const a='a'.repeat(32),b='b'.repeat(32),v='sha256:'+'a'.repeat(64),w='sha256:'+'b'.repeat(64),id='call_'+'1'.repeat(32);
 const global={maxCalls:5,maxInputBytes:1000,maxOutputTokens:1000,maxConcurrent:2};
 const ledger=createProviderBudgetLedger({global,profiles:[{profileId:a,limits:global},{profileId:b,limits:global}],leaseTicks:5,randomBytes});
 ledger.ensureInvestigation(v);ledger.ensureInvestigation(w);
 const reserve=(profileId,investigationVersion,now)=>ledger.reserve({profileId,investigationVersion,invocationId:id,inputBytes:10,maxOutputTokens:10,now});
 assert.equal(ledger.hasDispatched(v,id),false);const x=reserve(a,v,0);assert.equal(x.invocationId,id);
 assert.throws(()=>reserve(b,v,0),e=>e.code==='DUPLICATE_DISPATCH');
 ledger.markUnknown(x.leaseId,{now:1});ledger.prune(5);
 assert.throws(()=>reserve(b,v,5),e=>e.code==='DUPLICATE_DISPATCH');
 assert.equal(ledger.hasDispatched(v,id),true);assert.equal(ledger.hasDispatched(w,id),false);
 assert.equal(reserve(b,w,5).state,'active');assert.equal(ledger.snapshot().global.used.calls,2);
});

test('reentrant entropy cannot oversubscribe a one-slot global budget or mutate profile policy',()=>{const id='a'.repeat(32),req={profileId:id,inputBytes:10,maxOutputTokens:10,now:0};let ledger,entered=0;ledger=make([id],{global:{maxCalls:1,maxInputBytes:100,maxOutputTokens:100,maxConcurrent:1},profiles:[{profileId:id,limits:{maxCalls:1,maxInputBytes:100,maxOutputTokens:100,maxConcurrent:1}}],randomBytes:n=>{entered++;assert.throws(()=>ledger.reserve(req),e=>e.code==='REENTRANT');assert.throws(()=>ledger.disableProfile(id),e=>e.code==='REENTRANT');return new Uint8Array(n).fill(1);}});ledger.reserve(req);assert.equal(entered,1);assert.equal(ledger.snapshot().global.used.active,1);assert.equal(ledger.snapshot().global.used.calls,1);});
