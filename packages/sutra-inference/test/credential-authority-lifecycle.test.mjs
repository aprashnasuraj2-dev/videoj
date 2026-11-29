import test from 'node:test';
import assert from 'node:assert/strict';
import {createEphemeralCredentialVault} from '../credential-vault.js';
import {createAuthorityLifecycle} from '../../sutra-consent/authority-lifecycle.js';

const catalog=[{id:'provider-a',label:'Provider A',models:['model-a']}];
const pin=x=>'sha256:'+x.repeat(64);
const makeVault=byte=>createEphemeralCredentialVault({catalog,randomBytes:n=>new Uint8Array(n).fill(byte)});

test('portable profile metadata and an authority snapshot cannot resurrect a credential or grant after restart',()=>{
 let now=100;
 const secret='SYNTHETIC_RESTART_PRIVATE_CREDENTIAL';
 const vault=makeVault(1),profile=vault.addProfile({providerId:'provider-a',label:'Primary',credential:secret});
 const authority=createAuthorityLifecycle({now:()=>now});
 const grant=authority.issue({purpose:'provider_dispatch',binding:pin('a'),expiresAt:150});
 const portable=JSON.parse(JSON.stringify({profiles:vault.exportMetadata(),authority:authority.snapshot()}));
 assert.equal(JSON.stringify(portable).includes(secret),false);
 assert.equal(portable.profiles.profiles[0].profileId,profile.profile.profileId);
 assert.equal(authority.assertCurrent(grant).generation,1);

 // Local revocation can invalidate this process's handle/capability. It does not
 // claim deletion of copies already sent to a remote provider.
 vault.clear();
 const rotated=authority.rotate();
 assert.throws(()=>vault.use(profile.handle,'provider-a',()=>{}),e=>e.code==='HANDLE');
 assert.equal(grant.signal.aborted,true);
 assert.throws(()=>authority.assertCurrent(grant),e=>['REVOKED','STALE_GENERATION'].includes(e.code));

 const restartedVault=makeVault(2);
 const replacement=restartedVault.addProfile({providerId:'provider-a',label:'Primary',credential:secret});
 assert.notEqual(replacement.profile.profileId,profile.profile.profileId);
 assert.throws(()=>restartedVault.use(profile.handle,'provider-a',()=>{}),e=>e.code==='HANDLE');

 assert.throws(()=>createAuthorityLifecycle({persisted:portable.authority,minimumGeneration:rotated.generation,now:()=>now}),e=>e.code==='ROLLBACK');
 const restartedAuthority=createAuthorityLifecycle({persisted:rotated,minimumGeneration:rotated.generation,now:()=>now});
 assert.throws(()=>restartedAuthority.assertCurrent(grant),e=>e.code==='CAPABILITY');
 const fresh=restartedAuthority.issue({purpose:'provider_dispatch',binding:pin('b'),expiresAt:150});
 assert.equal(restartedAuthority.assertCurrent(fresh,{purpose:'provider_dispatch',binding:pin('b')}).generation,2);
});

test('credential-bound execution authority expires independently of vault residency',()=>{
 let now=100;
 const vault=makeVault(3),profile=vault.addProfile({providerId:'provider-a',label:'Expiring',credential:'SYNTHETIC_EXPIRY_PRIVATE_CREDENTIAL'});
 const authority=createAuthorityLifecycle({now:()=>now,maxLifetimeMs:100});
 const grant=authority.issue({purpose:'provider_dispatch',binding:pin('c'),expiresAt:120});
 let used=0;
 vault.use(profile.handle,'provider-a',secret=>{assert.equal(secret,'SYNTHETIC_EXPIRY_PRIVATE_CREDENTIAL');used++;});
 assert.equal(used,1);assert.equal(authority.assertCurrent(grant).expiresAt,120);
 now=120;
 assert.throws(()=>authority.assertCurrent(grant),e=>e.code==='EXPIRED');
 // Expiry blocks execution authority; it is not represented as guaranteed memory zeroization.
 assert.equal(vault.describe(profile.handle).providerId,'provider-a');
 vault.remove(profile.handle);
 assert.throws(()=>vault.describe(profile.handle),e=>e.code==='HANDLE');
});
