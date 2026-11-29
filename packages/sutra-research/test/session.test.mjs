import test from 'node:test';
import assert from 'node:assert/strict';
import {admitManifest,authorizeResearch} from '../research-session.js';
import {admitDocumentURL,resolvePublicPeer} from '../dynamic-public-route-policy.js';
const manifest=()=>({schema:'sutra-autonomous-research/v1',objective:'Compare battery storage costs',scope:{publicWeb:true,queryDisclosureAllowed:true,allowPrivateNetworks:false,allowAuthentication:false,allowExternalWrites:false,privateEvidenceDisclosureAllowed:false},budget:{maxSearches:2,maxDocuments:2,maxLinkDepth:1,maxDurationSeconds:60,maxDownloadBytes:524288,maxCostMicros:10000},providers:[{id:'brave',estimatedMaxCostMicros:1000}]});
const grant=(p=manifest(),extra={})=>{const raw=JSON.stringify(p);return authorizeResearch(raw,{approvedPlanPin:admitManifest(raw).planPin,approvePublicContact:true,approveEstimatedCost:true,...extra});};
test('exact approval and strict closed scope',()=>{let p=manifest(),raw=JSON.stringify(p);assert.throws(()=>authorizeResearch(raw,{approvedPlanPin:'bad',approvePublicContact:true,approveEstimatedCost:true}),/APPROVAL/);p.scope.allowPrivateNetworks=true;assert.throws(()=>grant(p),/SCOPE/);p=manifest();p.objective='password=secret123';assert.throws(()=>grant(p),/OBJECTIVE/);});
test('reservations stay charged and are bounded',()=>{const a=grant();try{a.reserve('search',{bytes:100,costMicros:1000});a.reserve('search',{bytes:100,costMicros:1000});assert.throws(()=>a.reserve('search',{bytes:1}),/BUDGET_EXHAUSTED/);assert.throws(()=>a.reserve('document',{bytes:1,costMicros:9000}),/BUDGET_EXHAUSTED/);assert.equal(a.usage().reservedCostMicros,2000);}finally{a.close();}assert.throws(()=>a.assertActive(),/INACTIVE/);});
test('reject unsafe dynamic URLs and mixed DNS answers',async()=>{for(const u of ['http://public.org/','https://127.0.0.1/','https://[::1]/','https://x.local/','https://user:pass@public.org/','https://public.org/?token=secret','file:///etc/passwd','https://public.org:444/'])assert.throws(()=>admitDocumentURL(u),/URL/);assert.equal(admitDocumentURL('https://PUBLIC.org/a#ref'),'https://public.org/a');await assert.rejects(resolvePublicPeer('public.org',async()=>[{address:'8.8.8.8',family:4},{address:'169.254.169.254',family:4}]),/DNS_ADDRESS/);});
test('expiry and revocation are independent of retained plan',()=>{let now=0;const a=grant(manifest(),{clock:()=>now});now=60000;assert.throws(()=>a.assertActive(),/INACTIVE/);a.close();});

test('OCR document intelligence requires explicit PDF-scoped consent',()=>{
 let p=manifest();p.scope.allowPdfOcr=true;assert.throws(()=>grant(p),/SCOPE/);
 p=manifest();p.scope.allowPdf=true;p.scope.allowPdfOcr=true;const a=grant(p);try{assert.equal(a.plan.scope.allowPdf,true);assert.equal(a.plan.scope.allowPdfOcr,true);}finally{a.close();}
 p=manifest();p.scope.allowPdf=true;p.scope.allowPdfOcr='yes';assert.throws(()=>grant(p),/SCOPE/);
});
