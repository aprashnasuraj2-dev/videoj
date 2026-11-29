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
const manifestText=JSON.stringify({schema:'sutra-autonomous-research/v1',objective:'Principal isolation fixture',scope:{publicWeb:true,queryDisclosureAllowed:true,allowPrivateNetworks:false,allowAuthentication:false,allowExternalWrites:false,privateEvidenceDisclosureAllowed:false},budget:{maxSearches:1,maxDocuments:1,maxLinkDepth:0,maxDurationSeconds:60,maxDownloadBytes:1048576,maxCostMicros:1000},providers:[{id:'brave',estimatedMaxCostMicros:1000}]});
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
