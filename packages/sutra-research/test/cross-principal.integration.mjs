// Disposable loopback PostgreSQL plus process-local authority/cache boundaries.
import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import pg from 'pg';
import {createPostgresResearchStore} from '../storage/postgres-store.js';
import {admitManifest} from '../research-session.js';
import {createAuthorityLifecycle} from '../../sutra-consent/authority-lifecycle.js';
import {createConsentInspector} from '../../sutra-consent/index.js';
import {createVerifier} from '../../sutra-knowledge/index.js';
const url=process.env.SUTRA_TEST_POSTGRES;
if(!url||new URL(url).pathname!=='/sutra_ci'||!['127.0.0.1','localhost'].includes(new URL(url).hostname))throw Error('Disposable loopback sutra_ci required');
const pin=x=>'sha256:'+x.repeat(64);
const graph=JSON.stringify({schemaVersion:1,nodes:[{id:'a',kind:'input',value:'1',dimension:[0,0,0],basis:'fixture'},{id:'b',kind:'input',value:'2',dimension:[0,0,0],basis:'fixture'},{id:'sum',kind:'derive',op:'add',args:['a','b']}]});
const manifestText=JSON.stringify({schema:'sutra-autonomous-research/v1',objective:'Principal isolation fixture',scope:{publicWeb:true,queryDisclosureAllowed:true,allowPrivateNetworks:false,allowAuthentication:false,allowExternalWrites:false,privateEvidenceDisclosureAllowed:false},budget:{maxSearches:2,maxDocuments:1,maxLinkDepth:0,maxDurationSeconds:60,maxDownloadBytes:1048576,maxCostMicros:1000},providers:[{id:'brave',estimatedMaxCostMicros:1000}]});
const approval={manifestText,approvedPlanPin:admitManifest(manifestText).planPin,approvePublicContact:true,approveEstimatedCost:true};
test('simultaneous principals cannot reuse storage, approvals, capabilities or in-process caches',async()=>{
 const pool=new pg.Pool({connectionString:url,max:8});try{
  await pool.query(await readFile(new URL('../storage/postgres-schema.sql',import.meta.url),'utf8'));
  await pool.query('TRUNCATE sutra_research.events,sutra_research.sessions,sutra_research.daily_reservations');
  await pool.query("INSERT INTO sutra_research.tenant_limits VALUES ('iso-tenant',20,100000,100000),('other-tenant',20,100000,100000) ON CONFLICT(tenant_id) DO UPDATE SET max_active=EXCLUDED.max_active,max_session_cost_micros=EXCLUDED.max_session_cost_micros,max_daily_cost_micros=EXCLUDED.max_daily_cost_micros");
  const store=createPostgresResearchStore(pool,{leaseSeconds:10,maxWorkers:4}),alice={tenantId:'iso-tenant',ownerId:'alice'},bob={tenantId:'iso-tenant',ownerId:'bob'},other={tenantId:'other-tenant',ownerId:'alice'};
  const [as,bs]=await Promise.all([store.enqueue(alice,approval),store.enqueue(bob,approval)]);assert.notEqual(as.sessionId,bs.sessionId);
  assert.equal(await store.read(bob,as.sessionId),null);assert.equal(await store.read(other,as.sessionId),null);assert.deepEqual(await store.events(bob,as.sessionId),[]);assert.equal(await store.report(other,as.sessionId),null);
  assert.equal(await store.cancel(bob,as.sessionId),null);assert.ok(await store.read(alice,as.sessionId));

  let now=100;const authorityA=createAuthorityLifecycle({now:()=>now}),authorityB=createAuthorityLifecycle({now:()=>now});
  const capabilityA=authorityA.issue({purpose:'provider_dispatch',binding:pin('a'),expiresAt:200});
  assert.equal(authorityA.assertCurrent(capabilityA).generation,1);assert.throws(()=>authorityB.assertCurrent(capabilityA),e=>e.code==='CAPABILITY');

  let decisionsA=0,decisionsB=0,effectsA=0,effectsB=0;
  const contact={origin:'https://peer.example',kind:'peer_manifest',purpose:'Read fixture',disclosure:['network name'],network:'fixture'};
  const consentA=createConsentInspector({decide:()=>{decisionsA++;return {decision:'allow',scope:'session'};}});
  const consentB=createConsentInspector({decide:()=>{decisionsB++;return {decision:'deny',scope:'once'};}});
  await consentA.perform(contact,async()=>{effectsA++;});await consentA.perform(contact,async()=>{effectsA++;});
  await assert.rejects(consentB.perform(contact,async()=>{effectsB++;}),e=>e.code==='CONSENT_DENIED');
  assert.equal(decisionsA,1);assert.equal(effectsA,2);assert.equal(decisionsB,1);assert.equal(effectsB,0);

  const cacheA=createVerifier(),cacheB=createVerifier();
  const a1=await cacheA.evaluate(graph),a2=await cacheA.evaluate(graph),b1=await cacheB.evaluate(graph);
  assert.deepEqual(a1.stats.executed,['a','b','sum']);assert.deepEqual(a2.stats.reused,['a','b','sum']);
  assert.deepEqual(b1.stats.executed,['a','b','sum'],'separate session must not inherit another verifier cache');
 }finally{await pool.query('TRUNCATE sutra_research.events,sutra_research.sessions,sutra_research.daily_reservations').catch(()=>{});await pool.end();}
});

import {createPostgresRecoveryStore,recoveryPrincipalPin} from '../storage/postgres-recovery-store.mjs';
import {runTaskGraph} from '../../sutra-runtime/investigation-tasks.js';
import {createTaskRecoveryCheckpoint} from '../../sutra-runtime/execution-recovery.js';
import {sealRoleArtifact} from '../../sutra-knowledge/role-artifact-provenance.js';
test('encrypted scoped recovery storage preserves owner isolation, integrity, single consumption and bounded retention',async t=>{
 const pool=new pg.Pool({connectionString:url,max:8}),alice={tenantId:'recovery-tenant',ownerId:'alice'},bob={tenantId:'recovery-tenant',ownerId:'bob'},other={tenantId:'other-recovery-tenant',ownerId:'alice'};
 const key=Buffer.alloc(32,23),version=pin('f'),recoveryProfile='storage-fixture/v1',principalPin=recoveryPrincipalPin(alice);
 const tasks=[{id:'first',kind:'compute',agentId:'local',dependsOn:[]},{id:'second',kind:'compute',agentId:'local',dependsOn:['first']}];
 const handlers={compute:{execute:({task,inputs})=>({versionDigest:version,kind:task.kind,decisionAuthority:'NONE',value:inputs.length?inputs[0].value.value+1:1,privateValue:'PRIVATE_RECOVERY_CANARY'}),admit:v=>v}};
 const runArgs={tasks,handlers,version,executionOrigin:'deterministic',recoveryProfile,recoveryPrincipalPin:principalPin,sealArtifact:sealRoleArtifact};
 async function checkpoint(id){const events=[],result=await runTaskGraph({...runArgs,runId:id,maxNewTasks:1,onExecutionEvent:e=>events.push(e)});return createTaskRecoveryCheckpoint({result,events,recoveryProfile});}
 try{
  await pool.query(await readFile(new URL('../storage/postgres-schema.sql',import.meta.url),'utf8'));await pool.query(await readFile(new URL('../storage/postgres-recovery-schema.sql',import.meta.url),'utf8'));
  await pool.query("DELETE FROM sutra_research.recovery_artifacts WHERE tenant_id IN ('recovery-tenant','other-recovery-tenant')");
  await pool.query("INSERT INTO sutra_research.tenant_limits VALUES ('recovery-tenant',20,100000,100000),('other-recovery-tenant',20,100000,100000) ON CONFLICT DO NOTHING");
  const store=createPostgresRecoveryStore(pool,{encryptionKey:key,maxArtifactsPerTenant:3}),cp=await checkpoint('stored_first'),request={pin:cp.pin,version,recoveryProfile};
  await t.test('authenticated owner binding rejects forged tenant/owner and unscoped uploads',async()=>{
   assert.notEqual(principalPin,recoveryPrincipalPin(bob));assert.notEqual(principalPin,recoveryPrincipalPin(other));
   await assert.rejects(store.save(bob,cp),e=>e.code==='PRINCIPAL');await assert.rejects(store.save(other,cp),e=>e.code==='PRINCIPAL');
   const row=await store.save(alice,cp);assert.equal(row.state,'available');
   assert.equal(await store.inspect(bob,cp.pin),null);assert.equal(await store.claim(other,request),null);assert.equal(await store.discard(bob,cp.pin),false);
  });
  await t.test('stored private values are authenticated ciphertext and metadata never exports them',async()=>{
   const {rows:[row]}=await pool.query("SELECT ciphertext,nonce FROM sutra_research.recovery_artifacts WHERE tenant_id=$1 AND owner_id=$2 AND checkpoint_pin=$3",[alice.tenantId,alice.ownerId,cp.pin]);
   assert.equal(row.nonce.length,12);assert.equal(row.ciphertext.includes(Buffer.from('PRIVATE_RECOVERY_CANARY')),false);
   assert.equal(JSON.stringify(await store.inspect(alice,cp.pin)).includes('PRIVATE_RECOVERY_CANARY'),false);
   const wrong=createPostgresRecoveryStore(pool,{encryptionKey:Buffer.alloc(32,24)});
   await assert.rejects(wrong.claim(alice,request),e=>e.code==='INTEGRITY');
   assert.equal((await store.inspect(alice,cp.pin)).state,'available');
  });
  await t.test('tampered ciphertext fails closed without consuming valid checkpoint identity',async()=>{
   const args=[alice.tenantId,alice.ownerId,cp.pin],{rows:[row]}=await pool.query('SELECT ciphertext FROM sutra_research.recovery_artifacts WHERE tenant_id=$1 AND owner_id=$2 AND checkpoint_pin=$3',args);
   const corrupt=Buffer.from(row.ciphertext);corrupt[0]^=1;
   await pool.query('UPDATE sutra_research.recovery_artifacts SET ciphertext=$4 WHERE tenant_id=$1 AND owner_id=$2 AND checkpoint_pin=$3',[...args,corrupt]);
   await assert.rejects(store.claim(alice,request),e=>e.code==='INTEGRITY');
   await pool.query('UPDATE sutra_research.recovery_artifacts SET ciphertext=$4 WHERE tenant_id=$1 AND owner_id=$2 AND checkpoint_pin=$3',[...args,row.ciphertext]);
  });
  await t.test('two independent store instances race for exactly one durable claim and resume',async()=>{
   const restarted=createPostgresRecoveryStore(pool,{encryptionKey:key,maxArtifactsPerTenant:3}),claims=await Promise.all([store.claim(alice,request),restarted.claim(alice,request)]);
   assert.equal(claims.filter(Boolean).length,1);const result=await runTaskGraph({...runArgs,runId:'stored_resume',recovery:claims.find(Boolean)});
   assert.equal(result.status,'completed');assert.equal(result.artifacts[1].value.value,2);
   assert.equal(await restarted.claim(alice,request),null);assert.equal((await store.inspect(alice,cp.pin)).state,'consumed');
   await assert.rejects(store.save(alice,cp),e=>e.code==='DUPLICATE');
  });
  await t.test('expired and discarded records erase ciphertext while retaining replay tombstones',async()=>{
   const expired=await checkpoint('stored_expired'),discarded=await checkpoint('stored_discarded');
   await store.save(alice,expired);await store.save(alice,discarded);
   await pool.query("UPDATE sutra_research.recovery_artifacts SET expires_at=clock_timestamp()-interval '1 second' WHERE tenant_id=$1 AND owner_id=$2 AND checkpoint_pin=$3",[alice.tenantId,alice.ownerId,expired.pin]);
   assert.equal(await store.claim(alice,{pin:expired.pin,version,recoveryProfile}),null);assert.equal((await store.inspect(alice,expired.pin)).state,'expired');
   assert.equal(await store.discard(alice,discarded.pin),true);assert.equal((await store.inspect(alice,discarded.pin)).state,'discarded');
   const {rows:[row]}=await pool.query("SELECT count(*)::int AS n FROM sutra_research.recovery_artifacts WHERE tenant_id=$1 AND ciphertext IS NOT NULL",[alice.tenantId]);assert.equal(row.n,0);
  });
  await t.test('tenant capacity includes tombstones and cannot be reset by discarding',async()=>{
   const next=await checkpoint('stored_overflow');await assert.rejects(store.save(alice,next),e=>e.code==='CAPACITY');
   assert.equal(await store.expire(bob),0);
  });
 }finally{await pool.query("DELETE FROM sutra_research.recovery_artifacts WHERE tenant_id IN ('recovery-tenant','other-recovery-tenant')").catch(()=>{});await pool.end();}
});
