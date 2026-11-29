// Disposable PostgreSQL, existing autonomous research CI service.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import pg from 'pg';
import {createPostgresDispatchAuthority} from '../../sutra-inference/storage/postgres-dispatch-authority.mjs';
import {createProtocolWorkspace} from '../../sutra-inference/protocol-workspace.js';
import {prepareAuthorizedProviderTask} from '../../sutra-inference/authorized-routing.js';
import {createDisclosureConsentInspector} from '../../sutra-consent/index.js';
import {admitManifest,authorizeResearch} from '../research-session.js';
import {createResearchModelBroker} from '../model-broker.js';
const url=process.env.SUTRA_TEST_POSTGRES;
if(!url||new URL(url).pathname!=='/sutra_ci'||!['127.0.0.1','localhost'].includes(new URL(url).hostname))throw Error('Disposable loopback sutra_ci required');
const pool=new pg.Pool({connectionString:url,max:16}),version='sha256:'+'a'.repeat(64),v2='sha256:'+'b'.repeat(64),principalA='sha256:'+'1'.repeat(64),principalB='sha256:'+'2'.repeat(64);
const key=(n,v=version)=>({version:v,invocationId:'call_'+n.toString(16).padStart(32,'0')});
const resources=(providerId='local',inputBytes=10,maxOutputTokens=10)=>({providerId,inputBytes,maxOutputTokens});
const actual={actualInputBytes:5,actualOutputTokens:1};
let ns=0;
async function provision({global=[10,100000,1000,4],provider=[10,100000,1000,2],principal=[10,100000,1000,2],investigation=[10,100000,1000,2],providerIds=['local','remote'],investigationIds=[version,v2]}={}){
 const namespace='test-'+(++ns),rows=[['global','global',global],...providerIds.map(id=>['provider',id,provider]),['principal',principalA,principal],['principal',principalB,principal],...investigationIds.map(id=>['investigation',id,investigation])];
 for(const [kind,scope,limits] of rows)await pool.query('INSERT INTO sutra_inference.dispatch_scopes(namespace,kind,scope_key,max_calls,max_input_bytes,max_output_tokens,max_active) VALUES($1,$2,$3,$4,$5,$6,$7)',[namespace,kind,scope,...limits]);
 return namespace;
}
const view=async namespace=>(await pool.query('SELECT kind,scope_key,used_calls,used_input_bytes::int AS bytes,used_output_tokens::int AS tokens,reserved_cost_micros::text AS reserved_cost,overrun_cost_micros::text AS overrun_cost,actual_cost_micros::text AS actual_cost,active FROM sutra_inference.dispatch_scopes WHERE namespace=$1 ORDER BY kind,scope_key',[namespace])).rows;
const authority=(namespace,principalPin=principalA)=>createPostgresDispatchAuthority(pool,{namespace,principalPin});
test.before(async()=>{await pool.query(await readFile(new URL('../../sutra-inference/storage/postgres-dispatch-schema.sql',import.meta.url),'utf8'));await pool.query('TRUNCATE sutra_inference.dispatch_claims,sutra_inference.dispatch_scopes');});
test.after(()=>pool.end());
test('independent workers race on one version/invocation and reserve exactly once',async()=>{
 const ns=await provision(),authorities=Array.from({length:8},()=>authority(ns));
 const outcomes=await Promise.all(authorities.map(a=>a.claim(key(1),resources())));
 assert.equal(outcomes.filter(Boolean).length,1);const rows=await view(ns);assert.equal(rows.filter(r=>r.used_calls===1).length,4);
 assert.equal(await authority(ns).claim(key(1),resources('remote')),false);
});
test('provider concurrency ceiling rolls back other scopes atomically',async()=>{
 const ns=await provision({provider:[10,100000,1000,1]}),a=authority(ns),b=authority(ns);
 assert.equal(await a.claim(key(1),resources()),true);const old=await view(ns);
 await assert.rejects(b.claim(key(2,v2),resources()),e=>e.code==='QUOTA_OR_POLICY');assert.deepEqual(await view(ns),old);
 await a.reconcile(key(1),actual);assert.equal(await b.claim(key(2,v2),resources()),true);
});
test('investigation cap across different providers and global cap across versions',async()=>{
 const ns=await provision({global:[10,100000,1000,2],investigation:[10,100000,1000,1]}),a=authority(ns);
 await a.claim(key(1),resources());let old=await view(ns);
 await assert.rejects(a.claim(key(2),resources('remote')),e=>e.code==='QUOTA_OR_POLICY');assert.deepEqual(await view(ns),old);
 await a.claim(key(2,v2),resources('remote'));old=await view(ns);
 await assert.rejects(a.claim(key(3,v2),resources()),e=>e.code==='QUOTA_OR_POLICY');assert.deepEqual(await view(ns),old);
});
for(const [label,limits,resource] of [['bytes',[5,15,1000,4],resources('local',10,10)],['tokens',[5,1000,15,4],resources('local',10,10)],['calls',[1,1000,1000,1],resources()]])test('settlement does not refund persistent '+label,async()=>{
 const ns=await provision({global:limits}),a=authority(ns);
 await a.claim(key(1),resource);await a.reconcile(key(1),actual);const old=await view(ns);
 await assert.rejects(a.claim(key(2),resource),e=>e.code==='QUOTA_OR_POLICY');assert.deepEqual(await view(ns),old);
});
test('unknown provider or version policy rolls back all partial reservations',async()=>{
 const ns=await provision(),a=authority(ns),old=await view(ns);
 await assert.rejects(a.claim(key(1),resources('unknown')),e=>e.code==='QUOTA_OR_POLICY');
 await assert.rejects(a.claim(key(1,'sha256:'+'c'.repeat(64)),resources()),e=>e.code==='QUOTA_OR_POLICY');assert.deepEqual(await view(ns),old);
});
test('settlement is exact, idempotent, capability-bound and nonrefundable',async()=>{
 const ns=await provision(),a=authority(ns),b=authority(ns);
 await a.claim(key(1),resources());await assert.rejects(b.reconcile(key(1),actual),e=>e.code==='CLAIM_CAPABILITY');
 await assert.rejects(a.reconcile(key(1),{...actual,actualInputBytes:11}),e=>e.code==='USAGE');
 await Promise.all([a.reconcile(key(1),actual),a.reconcile(key(1),actual)]);
 const rows=await view(ns);assert.equal(rows.filter(r=>r.used_calls===1&&r.active===0&&r.bytes===10&&r.tokens===10).length,4);
 await assert.rejects(a.reconcile(key(1),{...actual,actualOutputTokens:2}),e=>e.code==='SETTLEMENT_CONFLICT');
});
test('namespace isolation and unknown outcome survive authority reconstruction',async()=>{
 const n=await provision({global:[10,100000,1000,1]}),other=await provision(),a=authority(n);
 await a.claim(key(1),resources());const restarted=authority(n);
 assert.equal(await restarted.claim(key(1),resources()),false);
 await assert.rejects(restarted.claim(key(2),resources()),e=>e.code==='QUOTA_OR_POLICY');
 assert.equal(await authority(other).claim(key(1),resources()),true);
});

test('principals with the same logical invocation remain isolated while sharing global/provider policy',async()=>{
 const ns=await provision({global:[4,100000,1000,4],provider:[4,100000,1000,4],principal:[2,100000,1000,1],investigation:[4,100000,1000,4]});
 const alice=authority(ns,principalA),bob=authority(ns,principalB);
 assert.equal(await alice.claim(key(1),resources()),true);
 assert.equal(await bob.claim(key(1),resources()),true,'same version/invocation is scoped by authenticated principal');
 const rows=await pool.query('SELECT principal_pin,state FROM sutra_inference.dispatch_claims WHERE namespace=$1 AND version=$2 AND invocation_id=$3 ORDER BY principal_pin',[ns,version,key(1).invocationId]);
 assert.deepEqual(rows.rows,[{principal_pin:principalA,state:'reserved'},{principal_pin:principalB,state:'reserved'}]);
 await assert.rejects(authority(ns,principalB).releaseUncontacted(key(1)),e=>e.code==='CLAIM_CAPABILITY');
 assert.equal((await view(ns)).find(r=>r.kind==='principal'&&r.scope_key===principalA).active,1);
 assert.equal((await view(ns)).find(r=>r.kind==='principal'&&r.scope_key===principalB).active,1);
 await alice.releaseUncontacted(key(1));await bob.releaseUncontacted(key(1));
 assert.equal((await view(ns)).filter(r=>r.kind==='principal'&&r.active===0&&r.used_calls===1).length,2);
});

function workspace(a,seen,unknown=false,seedStart=1){
 const limits={maxCalls:5,maxInputBytes:100000,maxOutputTokens:512,maxConcurrent:2};let seed=seedStart;
 const w=createProtocolWorkspace({connections:[{id:'local',label:'Local',protocol:'openai-compatible-json',endpoint:'http://127.0.0.1:11434/api',transportClass:'local',models:['m']}],exchange:async()=>{seen.push('contact');if(unknown)throw Error('unknown');return {status:200,bodyText:JSON.stringify({choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:'proposal'}}],usage:{completion_tokens:1}})};},dispatchGuard:a.claim,dispatchReconcile:a.reconcile,dispatchRelease:a.releaseUncontacted,globalLimits:limits,defaultProfileLimits:limits,randomBytes:n=>new Uint8Array(n).fill(seed++),clock:()=>0});
 const p=w.addProfile({providerId:'local',label:'Local',credential:'SYNTHETIC_PRIVATE_KEY'});
 return {workspace:w,routes:[{id:'local',handle:p.handle,model:'m',capabilities:['expression'],priority:0}],capability:'expression',operation:{q:'bounded question'},disclosure:['q'],version,maxOutputTokens:32};
}
const dispatch=p=>p.execute({approvedPlanPin:p.planPin,consentInspector:createDisclosureConsentInspector({decide:()=> 'allow'})});
test('actual authorized route reserves durable budget before contact and settles known response',async()=>{
 const ns=await provision({global:[2,100000,1000,1]}),seen=[],a=workspace(authority(ns),seen),b=workspace(authority(ns),seen);
 const p=await prepareAuthorizedProviderTask({...a,invocationId:key(1).invocationId});
 const q=await prepareAuthorizedProviderTask({...b,invocationId:key(2).invocationId});
 assert.equal((await dispatch(p)).status,'completed');assert.equal((await dispatch(q)).status,'completed');assert.deepEqual(seen,['contact','contact']);
 const row=(await view(ns)).find(x=>x.kind==='global');assert.equal(row.used_calls,2);assert.equal(row.active,0);
 const r=await prepareAuthorizedProviderTask({...b,invocationId:key(3).invocationId});await assert.rejects(dispatch(r));assert.equal(seen.length,2);
});
test('unknown transport retains durable active slot and forbids fresh duplicate or alternate invocation',async()=>{
 const ns=await provision({global:[5,100000,1000,1]}),seen=[],a=workspace(authority(ns),seen,true),b=workspace(authority(ns),seen);
 const p=await prepareAuthorizedProviderTask({...a,invocationId:key(1).invocationId});await assert.rejects(dispatch(p));
 for(const id of [1,2]){const q=await prepareAuthorizedProviderTask({...b,invocationId:key(id).invocationId});await assert.rejects(dispatch(q));}
 assert.deepEqual(seen,['contact']);const row=(await view(ns)).find(x=>x.kind==='global');assert.equal(row.used_calls,1);assert.equal(row.active,1);
});

async function requireProfile(ns,active=1){
 await pool.query("UPDATE sutra_inference.dispatch_scopes SET require_profile_scope=true WHERE namespace=$1 AND kind='global'",[ns]);
 for(const alias of ['primary','secondary'])await pool.query("INSERT INTO sutra_inference.dispatch_scopes(namespace,kind,scope_key,max_calls,max_input_bytes,max_output_tokens,max_active) VALUES($1,'profile',$2,5,100000,1000,$3)",[ns,'local:'+alias,active]);
}
const profileA='1'.repeat(32),profileB='2'.repeat(32),profileC='3'.repeat(32);
const scoped=(profileId,providerId='local')=>({...resources(providerId),profileId});
test('database policy refuses unbound ephemeral profiles across authority instances',async()=>{
 const ns=await provision(),a=authority(ns),b=authority(ns);await requireProfile(ns);
 const old=await view(ns);await assert.rejects(a.claim(key(1),resources()),e=>e.code==='PROFILE_BINDING');
 await assert.rejects(b.claim(key(1),scoped(profileA)),e=>e.code==='PROFILE_BINDING');assert.deepEqual(await view(ns),old);
});
test('different ephemeral handles mapped to one stable alias share persistent concurrency',async()=>{
 const ns=await provision(),a=authority(ns),b=authority(ns);await requireProfile(ns);
 a.bindProfile({profileId:profileA,providerId:'local',alias:'primary'});b.bindProfile({profileId:profileB,providerId:'local',alias:'primary'});
 await a.claim(key(1),scoped(profileA));const old=await view(ns);await assert.rejects(b.claim(key(2,v2),scoped(profileB)),e=>e.code==='QUOTA_OR_POLICY');assert.deepEqual(await view(ns),old);
 await a.reconcile(key(1),actual);assert.equal(await b.claim(key(2,v2),scoped(profileB)),true);
 const row=(await view(ns)).find(r=>r.scope_key==='local:primary');assert.equal(row.used_calls,2);assert.equal(row.active,1);
});
test('distinct stable aliases independently consume one provider ceiling',async()=>{
 const ns=await provision({provider:[10,100000,1000,2]}),a=authority(ns),b=authority(ns);await requireProfile(ns);
 a.bindProfile({profileId:profileA,providerId:'local',alias:'primary'});b.bindProfile({profileId:profileB,providerId:'local',alias:'secondary'});
 await a.claim(key(1),scoped(profileA));await b.claim(key(2,v2),scoped(profileB));
 const rows=await view(ns);assert.equal(rows.filter(r=>r.kind==='profile'&&r.active===1).length,2);
 assert.equal(rows.find(r=>r.kind==='provider'&&r.scope_key==='local').active,2);
});
test('profile binding is closed, immutable, provider-specific and requires a stable policy',async()=>{
 const ns=await provision(),a=authority(ns);await requireProfile(ns);
 const binding={profileId:profileA,providerId:'local',alias:'primary'};
 assert.equal(a.bindProfile(binding).profileKey,'local:primary');assert.equal(a.bindProfile(binding).profileKey,'local:primary');
 assert.throws(()=>a.bindProfile({...binding,alias:'secondary'}),e=>e.code==='PROFILE_BINDING');
 assert.throws(()=>a.bindProfile({...binding,extra:true}),e=>e.code==='PROFILE_BINDING');
 assert.throws(()=>a.bindProfile({...binding,profileId:profileC,alias:'../x'}),e=>e.code==='PROFILE_BINDING');
 const old=await view(ns);await assert.rejects(a.claim(key(1),scoped(profileA,'remote')),e=>e.code==='PROFILE_BINDING');
 a.bindProfile({profileId:profileC,providerId:'local',alias:'missing'});
 await assert.rejects(a.claim(key(2),scoped(profileC)),e=>e.code==='QUOTA_OR_POLICY');assert.deepEqual(await view(ns),old);
});

test('known precontact release frees only active capacity and remains capability-bound',async()=>{
 const ns=await provision({global:[3,100000,1000,1]}),a=authority(ns),b=authority(ns);await a.claim(key(1),resources());
 await assert.rejects(b.releaseUncontacted(key(1)),e=>e.code==='CLAIM_CAPABILITY');
 assert.equal((await a.releaseUncontacted(key(1))).status,'not_contacted');
 assert.equal((await a.releaseUncontacted(key(1))).status,'not_contacted');
 await assert.rejects(a.reconcile(key(1),actual),e=>e.code==='SETTLEMENT_CONFLICT');
 assert.equal(await b.claim(key(1),resources()),false);assert.equal(await b.claim(key(2),resources()),true);
 const row=(await view(ns)).find(r=>r.kind==='global');assert.equal(row.used_calls,2);assert.equal(row.active,1);assert.equal(row.bytes,20);
});
test('actual authorized stale precontact claim releases persistent active slot without refund',async()=>{
 const ns=await provision({global:[3,100000,1000,1]}),a=authority(ns),seen=[];let current=true;
 const adapter={...a,claim:async(...args)=>{const ok=await a.claim(...args);current=false;return ok;}};
 const f=workspace(adapter,seen),p=await prepareAuthorizedProviderTask({...f,invocationId:key(1).invocationId,assertCurrent:()=>{if(!current)throw Error('stale');}});
 await assert.rejects(dispatch(p));assert.deepEqual(seen,[]);
 let row=(await view(ns)).find(r=>r.kind==='global');assert.equal(row.active,0);assert.equal(row.used_calls,1);
 const g=workspace(authority(ns),seen),q=await prepareAuthorizedProviderTask({...g,invocationId:key(2).invocationId});
 assert.equal((await dispatch(q)).status,'completed');assert.deepEqual(seen,['contact']);row=(await view(ns)).find(r=>r.kind==='global');assert.equal(row.used_calls,2);
});
test('unknown guard acknowledgement keeps durable reservation; no automatic release or contact',async()=>{
 const ns=await provision({global:[3,100000,1000,1]}),a=authority(ns),seen=[];
 const adapter={...a,claim:async(...args)=>{await a.claim(...args);throw Error('lost acknowledgement');}};
 const f=workspace(adapter,seen),p=await prepareAuthorizedProviderTask({...f,invocationId:key(1).invocationId});
 await assert.rejects(dispatch(p));assert.deepEqual(seen,[]);
 const row=(await view(ns)).find(r=>r.kind==='global');assert.equal(row.active,1);assert.equal(row.used_calls,1);
 await assert.rejects(authority(ns).claim(key(2),resources()),e=>e.code==='QUOTA_OR_POLICY');
});
test('known response cannot later be relabelled as uncontacted',async()=>{
 const ns=await provision(),a=authority(ns);await a.claim(key(1),resources());await a.reconcile(key(1),actual);
 await assert.rejects(a.releaseUncontacted(key(1)),e=>e.code==='SETTLEMENT_CONFLICT');
});

function worker(namespace,identity,{hold=false}={}){
 const moduleUrl=new URL('../../sutra-inference/storage/postgres-dispatch-authority.mjs',import.meta.url).href;
 const script='import pg from '+JSON.stringify(import.meta.resolve('pg'))+';import {createPostgresDispatchAuthority} from '+JSON.stringify(moduleUrl)+';const pool=new pg.Pool({connectionString:process.env.SUTRA_TEST_POSTGRES});const a=createPostgresDispatchAuthority(pool,{namespace:process.argv[1],principalPin:'+JSON.stringify(principalA)+'});const admitted=await a.claim(JSON.parse(process.argv[2]),{providerId:"local",inputBytes:10,maxOutputTokens:10});console.log(admitted);if(process.argv[3]==="hold")setInterval(()=>{},1000);else await pool.end();';
 const p=spawn(process.execPath,['--input-type=module','-e',script,namespace,JSON.stringify(identity),hold?'hold':'exit'],{stdio:['ignore','pipe','pipe']});
 let out='',err='';
 let readyResolve,readyReject;
 const ready=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
 const exited=new Promise((resolve,reject)=>{
  p.on('error',e=>{readyReject(e);reject(e);});
  p.stdout.on('data',x=>{out+=x;if(out.includes('\n'))readyResolve(out.trim());});
  p.stderr.on('data',x=>err+=x);
  p.on('close',(code,signal)=>{if(!out.includes('\n'))readyReject(Error('worker exited before acknowledgement: '+err));resolve({code,signal});});
 });
 return {p,ready,exited};
}
test('separate operating-system workers share the same PostgreSQL invocation fence',{timeout:15000},async t=>{
 const ns=await provision(),children=Array.from({length:6},()=>worker(ns,key(1)));
 t.after(()=>{for(const w of children)if(w.p.exitCode===null&&w.p.signalCode===null)w.p.kill('SIGKILL');});
 const outcomes=await Promise.all(children.map(w=>w.ready));
 assert.equal(outcomes.filter(x=>x==='true').length,1);assert.equal(outcomes.filter(x=>x==='false').length,5);
 for(const w of children)assert.equal((await w.exited).code,0);
 assert.equal((await view(ns)).filter(r=>r.used_calls===1&&r.active===1).length,4);
});
test('killed worker cannot reissue committed PostgreSQL invocation or release its unknown active slot',{timeout:15000},async t=>{
 const ns=await provision({global:[3,100000,1000,1]}),w=worker(ns,key(1),{hold:true});
 t.after(()=>{if(w.p.exitCode===null&&w.p.signalCode===null)w.p.kill('SIGKILL');});
 assert.equal(await w.ready,'true');w.p.kill('SIGKILL');assert.equal((await w.exited).signal,'SIGKILL');
 const a=authority(ns);assert.equal(await a.claim(key(1),resources()),false);
 await assert.rejects(a.claim(key(2),resources()),e=>e.code==='QUOTA_OR_POLICY');
 await assert.rejects(a.releaseUncontacted(key(1)),e=>e.code==='CLAIM_CAPABILITY');
 const rows=await view(ns);assert.equal(rows.filter(r=>r.used_calls===1&&r.active===1).length,4);
});
test('profile-bound approved workspaces share stable durable budget across different ephemeral credentials',async()=>{
 const ns=await provision({global:[10,100000,1000,4]}),seen=[],a=authority(ns),b=authority(ns);
 await requireProfile(ns);
 const f=workspace(a,seen,true,1),g=workspace(b,seen,false,20);
 const pa=f.workspace.describeRoute(f.routes[0].handle),pb=g.workspace.describeRoute(g.routes[0].handle);
 assert.notEqual(pa.profileId,pb.profileId);
 a.bindProfile({profileId:pa.profileId,providerId:'local',alias:'primary'});
 b.bindProfile({profileId:pb.profileId,providerId:'local',alias:'primary'});
 const p=await prepareAuthorizedProviderTask({...f,invocationId:key(1).invocationId});
 await assert.rejects(dispatch(p));assert.deepEqual(seen,['contact']);
 const q=await prepareAuthorizedProviderTask({...g,invocationId:key(2).invocationId});
 await assert.rejects(dispatch(q));assert.deepEqual(seen,['contact']);
 const rows=await view(ns);assert.equal(rows.filter(r=>r.used_calls===1&&r.active===1).length,5);
 assert.equal(rows.find(r=>r.scope_key==='local:primary').active,1);
});
test('unbound approved workspace fails before contact when database requires stable profile policy',async()=>{
 const ns=await provision(),seen=[],a=authority(ns);await requireProfile(ns);
 const f=workspace(a,seen),p=await prepareAuthorizedProviderTask({...f,invocationId:key(1).invocationId});
 await assert.rejects(dispatch(p));assert.deepEqual(seen,[]);
 assert.ok((await view(ns)).every(r=>r.used_calls===0&&r.active===0));
});


test('durable cost reservation, overrun and unknown invoice accounting are conservative',async()=>{
 const n=await provision(),a=authority(n);
 await pool.query('UPDATE sutra_inference.dispatch_scopes SET max_cost_micros=30 WHERE namespace=$1',[n]);
 assert.equal(await a.claim(key(1),{...resources(),estimatedCostMicros:20}),true);
 await a.reconcile(key(1),{...actual,actualCostMicros:35});
 let rows=await view(n);
 for(const row of rows.filter(r=>['global','provider','investigation'].includes(r.kind)&&['global','local',version].includes(r.scope_key))){
  assert.equal(row.reserved_cost,'20');assert.equal(row.overrun_cost,'15');assert.equal(row.actual_cost,'35');assert.equal(row.active,0);
 }
 const old=rows;await assert.rejects(a.claim(key(2),{...resources(),estimatedCostMicros:1}),e=>e.code==='QUOTA_OR_POLICY');assert.deepEqual(await view(n),old);
 const n2=await provision(),b=authority(n2);await pool.query('UPDATE sutra_inference.dispatch_scopes SET max_cost_micros=25 WHERE namespace=$1',[n2]);
 assert.equal(await b.claim(key(1),{...resources(),estimatedCostMicros:20}),true);
 await b.reconcile(key(1),actual);
 rows=await view(n2);const root=rows.find(r=>r.kind==='global');
 assert.equal(root.reserved_cost,'20');assert.equal(root.actual_cost,'0');assert.equal(root.overrun_cost,'0');
 await assert.rejects(b.claim(key(2),{...resources(),estimatedCostMicros:1000000000001}),e=>e.code==='RESOURCES');
});

function researchManifest(){
 return {schema:'sutra-autonomous-research/v1',objective:'Compare battery storage costs',scope:{publicWeb:true,queryDisclosureAllowed:true,allowPrivateNetworks:false,allowAuthentication:false,allowExternalWrites:false,privateEvidenceDisclosureAllowed:false},budget:{maxSearches:4,maxDocuments:8,maxLinkDepth:1,maxDurationSeconds:60,maxDownloadBytes:8388608,maxCostMicros:50000,maxModelCalls:5},providers:[{id:'brave',estimatedMaxCostMicros:1000}],modelPolicy:{allowPublicEvidenceDisclosure:true,defaultModel:{vendor:'openai',model:'test-model',maxInputBytes:8192,maxOutputTokens:256,estimatedMaxCostMicros:1000}}};
}
function researchGrant(){
 const raw=JSON.stringify(researchManifest()),planPin=admitManifest(raw).planPin;
 return {planPin,authorization:authorizeResearch(raw,{approvedPlanPin:planPin,approvePublicContact:true,approveEstimatedCost:true,approveModelDisclosure:true})};
}
const researchBotInput={objective:'Compare battery storage costs',searchesCompleted:1,documentsAdmitted:0,passagesAdmitted:0,missingObjectiveTerms:[],attemptedQuestions:[]};
function researchBroker(a,grant,seen,{unknown=false}={}){
 return createResearchModelBroker({authorization:grant.authorization,credentials:{openai:'fixture-openai-key'},dispatchGuard:a.claim,dispatchReconcile:a.reconcile,dispatchRelease:a.releaseUncontacted,
  exchangeFactory:()=>({close(){},async exchange(){seen.push('model-contact');if(unknown)throw Error('lost model response');return {status:200,bodyText:JSON.stringify({choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:'{"queries":[]}'}}],usage:{completion_tokens:1},model:'test-model'})};}})});
}
test('provider workspace and research broker contend through one durable cross-process authority',async()=>{
 const grant=researchGrant(),seen=[],n=await provision({global:[5,1000000,10000,1],provider:[5,1000000,10000,1],investigation:[5,1000000,10000,1],providerIds:['local','openai'],investigationIds:[version,grant.planPin]});
 const a=authority(n),f=workspace(a,seen,true),p=await prepareAuthorizedProviderTask({...f,invocationId:key(1).invocationId});
 await assert.rejects(dispatch(p));assert.deepEqual(seen,['contact']);
 const broker=researchBroker(authority(n),grant,seen);
 try{
  await assert.rejects(broker.consult('bot',researchBotInput,{operationId:'op_'+('2'.repeat(32))}),e=>e.code==='MODEL_RESOURCE_BUDGET');
  assert.deepEqual(seen,['contact']);
  const root=(await view(n)).find(r=>r.kind==='global');assert.equal(root.used_calls,1);assert.equal(root.active,1);
 }finally{broker.close();grant.authorization.close();}
});
test('known provider completion releases durable concurrency for research and broker settlement is nonrefundable',async()=>{
 const grant=researchGrant(),seen=[],n=await provision({global:[3,1000000,10000,1],provider:[3,1000000,10000,1],investigation:[3,1000000,10000,1],providerIds:['local','openai'],investigationIds:[version,grant.planPin]});
 const a=authority(n),f=workspace(a,seen,false),p=await prepareAuthorizedProviderTask({...f,invocationId:key(1).invocationId});
 assert.equal((await dispatch(p)).status,'completed');
 const broker=researchBroker(authority(n),grant,seen);
 try{
  const out=await broker.consult('bot',researchBotInput,{operationId:'op_'+('3'.repeat(32))});assert.deepEqual(out.value,{queries:[]});
  assert.deepEqual(seen,['contact','model-contact']);
  const root=(await view(n)).find(r=>r.kind==='global');assert.equal(root.used_calls,2);assert.equal(root.active,0);assert.equal(root.reserved_cost,'1000');
 }finally{broker.close();grant.authorization.close();}
});
test('unknown research response survives authority reconstruction and blocks provider fallback',async()=>{
 const grant=researchGrant(),seen=[],n=await provision({global:[4,1000000,10000,1],provider:[4,1000000,10000,1],investigation:[4,1000000,10000,1],providerIds:['local','openai'],investigationIds:[version,grant.planPin]});
 const broker=researchBroker(authority(n),grant,seen,{unknown:true});
 try{await assert.rejects(broker.consult('bot',researchBotInput,{operationId:'op_'+('4'.repeat(32))}),/lost model response/);}finally{broker.close();grant.authorization.close();}
 assert.deepEqual(seen,['model-contact']);
 const restarted=authority(n),f=workspace(restarted,seen,false),p=await prepareAuthorizedProviderTask({...f,invocationId:key(5).invocationId});
 await assert.rejects(dispatch(p));assert.deepEqual(seen,['model-contact']);
 const root=(await view(n)).find(r=>r.kind==='global');assert.equal(root.active,1);assert.equal(root.used_calls,1);assert.equal(root.reserved_cost,'1000');
});
