import test from 'node:test';import assert from 'node:assert/strict';
import {createAuthorityLifecycle} from '../authority-lifecycle.js';
const pin=x=>'sha256:'+x.repeat(64);
test('authority capabilities are generation-bound, individually revocable and non-replayable after restart',()=>{
 let t=100;const a=createAuthorityLifecycle({now:()=>t}),c=a.issue({purpose:'provider_dispatch',binding:pin('a'),expiresAt:150});
 assert.equal(a.assertCurrent(c,{purpose:'provider_dispatch',binding:pin('a')}).generation,1);
 const portable=JSON.parse(JSON.stringify(a.snapshot()));assert.deepEqual(Object.keys(portable).sort(),['generation','version']);
 const restarted=createAuthorityLifecycle({persisted:portable,minimumGeneration:1,now:()=>t});assert.throws(()=>restarted.assertCurrent(c),e=>e.code==='CAPABILITY');
 a.revoke(c);assert.equal(c.signal.aborted,true);assert.throws(()=>a.assertCurrent(c),e=>e.code==='REVOKED');
});
test('authority rotation cancels outstanding grants and retained high-water rejects rollback',()=>{
 let t=100;const a=createAuthorityLifecycle({now:()=>t}),old=a.snapshot(),c=a.issue({purpose:'external_contact',binding:pin('b'),expiresAt:150});
 const current=a.rotate();assert.equal(current.generation,2);assert.equal(c.signal.aborted,true);assert.throws(()=>a.assertCurrent(c),e=>['REVOKED','STALE_GENERATION'].includes(e.code));
 assert.throws(()=>createAuthorityLifecycle({persisted:old,minimumGeneration:current.generation,now:()=>t}),e=>e.code==='ROLLBACK');
 const restarted=createAuthorityLifecycle({persisted:current,minimumGeneration:current.generation,now:()=>t});assert.throws(()=>restarted.assertCurrent(c),e=>e.code==='CAPABILITY');
});
test('authority expiry, binding mismatch and malformed state fail closed without reflecting supplied values',()=>{
 let t=100;const a=createAuthorityLifecycle({now:()=>t,maxLifetimeMs:50}),c=a.issue({purpose:'model_route',binding:pin('c'),expiresAt:120});
 assert.throws(()=>a.assertCurrent(c,{binding:pin('d')}),e=>e.code==='BINDING'&&!e.message.includes(pin('d')));
 t=120;assert.throws(()=>a.assertCurrent(c),e=>e.code==='EXPIRED');
 assert.throws(()=>a.issue({purpose:'bad secret\nvalue',binding:pin('c'),expiresAt:130}),e=>e.code==='GRANT'&&!e.message.includes('secret'));
 assert.throws(()=>createAuthorityLifecycle({persisted:{version:'sutra-authority-generation/v1',generation:0},minimumGeneration:1}),e=>e.code==='STATE');
});

test('live capability capacity is bounded and expiration frees slots without reviving old grants',()=>{
 let t=100;const a=createAuthorityLifecycle({now:()=>t,maxActiveCapabilities:2}),request={purpose:'provider_dispatch',binding:pin('a'),expiresAt:110};
 const x=a.issue(request),y=a.issue({...request,expiresAt:120});
 assert.throws(()=>a.issue(request),e=>e.code==='CAPABILITY_LIMIT');
 t=110;assert.equal(a.prune(),1);assert.equal(x.signal.aborted,true);
 assert.throws(()=>a.assertCurrent(x),e=>e.code==='EXPIRED');
 const z=a.issue({...request,expiresAt:130});assert.equal(a.assertCurrent(z).generation,1);
 assert.equal(y.signal.aborted,false);assert.throws(()=>a.issue({...request,expiresAt:130}),e=>e.code==='CAPABILITY_LIMIT');
});
test('clock rollback cannot resurrect an otherwise expired capability',()=>{
 let t=100;const a=createAuthorityLifecycle({now:()=>t}),x=a.issue({purpose:'provider_dispatch',binding:pin('a'),expiresAt:110});
 t=109;a.assertCurrent(x);t=108;assert.throws(()=>a.assertCurrent(x),e=>e.code==='CLOCK');
 t=110;assert.throws(()=>a.assertCurrent(x),e=>e.code==='EXPIRED');
 t=100;assert.throws(()=>a.assertCurrent(x),e=>e.code==='EXPIRED');
});
test('injected clock cannot reenter authority issuance or rotate authority mid-validation',()=>{
 let a,attempts=0;const request={purpose:'provider_dispatch',binding:pin('a'),expiresAt:110};
 a=createAuthorityLifecycle({now:()=>{if(++attempts===1)assert.throws(()=>a.rotate(),e=>e.code==='REENTRANT');return 100;}});
 const x=a.issue(request);assert.equal(x.generation,1);assert.equal(a.assertCurrent(x).generation,1);
});
