import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,createHash} from 'node:crypto';
import {createPrincipalAuthenticator,principalIdentityPin} from '../principal-identity.mjs';
import {bindAuthenticatedRecoveryStore} from '../../sutra-research/storage/authenticated-recovery-store.mjs';
function fixture(){
 const {publicKey,privateKey}=generateKeyPairSync('ed25519'),issuer='fixture',keyId='keyA',audience='sutra-host';
 let time=1000,available=true,generation=1;
 const auth=createPrincipalAuthenticator({issuers:[{issuer,keyId,publicKey:publicKey.export({format:'pem',type:'spki'}).toString()}],audience,now:()=>time,maxLifetimeMs:1000,maxSessions:2,getCurrentGeneration:async()=>{if(!available)throw Error('offline');return generation;}});
 const claims={version:'sutra-authenticated-principal/v1',issuer,audience,tenantId:'tenantA',ownerId:'alice',issuedAt:1000,expiresAt:1500,generation:1,sessionId:'sessionA'};
 function envelope(overrides={},raw){const claimsText=raw??JSON.stringify({...claims,...overrides});return {keyId,claimsText,signature:sign(null,Buffer.from('SUTRA/authenticated-principal/v1\0'+keyId+'\0'+claimsText),privateKey).toString('base64url')};}
 return {auth,envelope,claims,advance(){generation++;},offline(){available=false;},setTime(t){time=t;}};
}
test('signed subject, audience, key and exact bytes are verified; forged handle refuses',async()=>{
 const f=fixture(),h=await f.auth.authenticate(f.envelope()),p=await f.auth.assertCurrent(h);
 assert.deepEqual(p.principal,{tenantId:'tenantA',ownerId:'alice'});
 assert.equal(p.principalPin,'sha256:'+createHash('sha256').update(JSON.stringify(['sutra-recovery-principal/v1','tenantA','alice'])).digest('hex'));
 assert.equal(p.principalPin,principalIdentityPin(p.principal));
 assert.notEqual(p.principalPin,principalIdentityPin({tenantId:'tenantB',ownerId:'alice'}));
 await assert.rejects(f.auth.assertCurrent({}),{code:'SESSION'});
 const forged=f.envelope();forged.claimsText=forged.claimsText.replace('alice','bob');await assert.rejects(f.auth.authenticate(forged),{code:'SIGNATURE'});
 await assert.rejects(f.auth.authenticate(f.envelope({audience:'other-host'})),{code:'CLAIMS'});
 await assert.rejects(f.auth.authenticate({...f.envelope(),keyId:'otherKey'}),{code:'SIGNATURE'});
 const raw=JSON.stringify(f.claims).replace('"ownerId":"alice"','"ownerId":"alice","ownerId":"bob"');await assert.rejects(f.auth.authenticate(f.envelope({},raw)),{code:'CLAIMS'});
});
test('expiration, local revocation, current generation, unavailable authority and bounds',async()=>{
 const f=fixture(),a=await f.auth.authenticate(f.envelope()),b=await f.auth.authenticate(f.envelope());
 await assert.rejects(f.auth.authenticate(f.envelope()),{code:'SESSION_LIMIT'});f.auth.revokeLocal(a);await assert.rejects(f.auth.assertCurrent(a),{code:'SESSION'});
 f.advance();await assert.rejects(f.auth.assertCurrent(b),{code:'GENERATION'});await assert.rejects(f.auth.authenticate(f.envelope()),{code:'GENERATION'});
 const c=await f.auth.authenticate(f.envelope({generation:2}));f.offline();await assert.rejects(f.auth.assertCurrent(c),{code:'GENERATION_UNAVAILABLE'});
 const g=fixture(),h=await g.auth.authenticate(g.envelope());g.setTime(1500);await assert.rejects(g.auth.assertCurrent(h),{code:'EXPIRED'});
 const k=fixture(),z=await k.auth.authenticate(k.envelope());k.auth.close();await assert.rejects(k.auth.assertCurrent(z),{code:'CLOSED'});
});
test('bound recovery methods cannot accept a caller-selected owner and deny stale publication',async()=>{
 const f=fixture(),h=await f.auth.authenticate(f.envelope()),seen=[];
 const store=Object.fromEntries(['save','inspect','claim','discard','expire','migrate'].map(k=>[k,async(p,arg)=>{seen.push({k,p,arg});if(k==='claim')f.advance();return {secret:'fixture'};}]));
 const bound=bindAuthenticatedRecoveryStore({store,authenticator:f.auth,handle:h});
 await bound.inspect('checkpoint');assert.deepEqual(seen[0].p,{tenantId:'tenantA',ownerId:'alice'});
 await assert.rejects(bound.claim({tenantId:'tenantB',ownerId:'bob'}),{code:'GENERATION'});
 assert.deepEqual(seen[1].p,seen[0].p);
 await assert.rejects(bound.inspect('other'),{code:'GENERATION'});assert.equal(seen.length,2);
});
