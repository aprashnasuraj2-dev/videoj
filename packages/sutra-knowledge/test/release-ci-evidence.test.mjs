import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateReleaseCi,validatePivotCandidateCi,inspectNpmLock,RELEASE_REQUIRED_JOBS,PIVOT_CANDIDATE_REQUIRED_JOBS} from '../release-ci-evidence.js';
const head='a'.repeat(40);
const good=()=>Object.entries(RELEASE_REQUIRED_JOBS).map(([name,jobs],i)=>({name,id:i+1,head_sha:head,status:'completed',conclusion:'success',jobs:jobs.map((name,j)=>({name,id:100*(i+1)+j,run_id:i+1,status:'completed',conclusion:'success'}))}));
test('all exact required workflow and job receipts are necessary, not sufficient for release',()=>{
 const ok=validateReleaseCi(head,good());assert.equal(ok.eligible,true);assert.equal(ok.requiredWorkflows,16);assert.equal(ok.requiredJobs,25);assert.equal(ok.authority,'STRUCTURAL_CI_ONLY');
 for(const mutate of [x=>x.pop(),x=>x[0].head_sha='0'.repeat(40),x=>x[0].status='queued',x=>x[0].conclusion='skipped',x=>x[0].jobs.pop(),x=>x[0].jobs[0].conclusion='failure',x=>x.push(x[0]),x=>x[0].jobs.push(x[0].jobs[0]),x=>x[0].jobs[0].run_id=999,x=>x[0].jobs[0].head_sha='0'.repeat(40),x=>delete x[0].jobs[0].run_id,x=>x[1].id=x[0].id,x=>x[1].jobs[0].id=x[0].jobs[0].id,x=>x.push({...x[0],name:'Unexpected workflow'}),x=>x[0].jobs.push({...x[0].jobs[0],name:'unexpected-job'})]){
  const c=good();mutate(c);assert.equal(validateReleaseCi(head,c).eligible,false);
 }
 assert.throws(()=>validateReleaseCi('main',good()),/RELEASE_CI_INPUT/);
 assert.equal(validateReleaseCi(head,[],{}).eligible,false);
 assert.throws(()=>RELEASE_REQUIRED_JOBS['SUTRA autonomous research'].pop(),TypeError);
});
test('npm locks have fixed registry integrity and declared license, not vulnerability clearance',async()=>{
 for(const path of ['apps/sutra-v2/package-lock.json','apps/sutra/package-lock.json','apps/sutra-peer/package-lock.json']){
  const lock=JSON.parse(await readFile(new URL('../../../'+path,import.meta.url),'utf8')),r=inspectNpmLock(lock);
  assert.deepEqual(r.issues,[]);assert.equal(r.authority,'DECLARED_METADATA_ONLY');
  const k=Object.keys(lock.packages).find(Boolean);if(!k)continue;
  lock.packages[k].resolved='https://registry.npmjs.org.evil.invalid/p';lock.packages[k].integrity='sha512-invalid';lock.packages[k].license='UNKNOWN';assert.equal(inspectNpmLock(lock).issues.length,3);
 }
});

test('browser matrix and engineering baseline jobs must actually execute, not just freshness gates',()=>{for(const [wf,job] of [['Validate SUTRA browser compatibility matrix','browser (chromium)'],['Validate SUTRA browser compatibility matrix','browser (firefox)'],['Validate SUTRA browser compatibility matrix','browser (webkit)'],['Validate SUTRA engineering evaluation','baseline']]){const runs=good(),row=runs.find(r=>r.name===wf);row.jobs.find(j=>j.name===job).conclusion='skipped';assert.equal(validateReleaseCi(head,runs).eligible,false);assert.ok(validateReleaseCi(head,runs).failures.some(x=>x.workflow===wf&&x.job===job));}});

test('exact published BSD-2-Clause metadata is admitted but unreviewed licenses are refused',()=>{
 const lock={lockfileVersion:3,packages:{'':{},'node_modules/example':{version:'1.2.3',license:'BSD-2-Clause',resolved:'https://registry.npmjs.org/example/-/example-1.2.3.tgz',integrity:'sha512-'+('A'.repeat(86))+'=='}}};
 assert.deepEqual(inspectNpmLock(lock).issues,[]);
 lock.packages['node_modules/example'].license='Unknown-Nonreviewed';
 assert.deepEqual(inspectNpmLock(lock).issues.map(x=>x.reason),['LICENSE_REVIEW']);
});

test('pivot candidate CI profile includes actual pages build, observation scorer and production-read-only jobs',()=>{
 const runs=Object.entries(PIVOT_CANDIDATE_REQUIRED_JOBS).map(([name,jobs],i)=>({name,id:i+1,head_sha:head,status:'completed',conclusion:'success',jobs:jobs.map((name,j)=>({name,id:100*(i+1)+j,run_id:i+1,head_sha:head,status:'completed',conclusion:'success'}))}));
 const report=validatePivotCandidateCi(head,runs);
 assert.equal(report.eligible,true);assert.equal(report.requiredWorkflows,16);assert.equal(report.requiredJobs,27);assert.equal(report.authority,'STRUCTURAL_CI_ONLY');
 assert.match(report.qualification,/public release/);
 for(const [wf,job] of [['Validate SUTRA Cloudflare ingress','pages-root-build'],['Validate SUTRA engineering evaluation','pivot-observation-validation'],['SUTRA autonomous research','obscura-production'],['Observe exact existing SUTRA production (read-only)','public-readonly']]){
  const changed=structuredClone(runs);changed.find(r=>r.name===wf).jobs.find(j=>j.name===job).conclusion='skipped';
  assert.equal(validatePivotCandidateCi(head,changed).eligible,false);
 }
 assert.equal(validateReleaseCi(head,runs).eligible,false,'historical release gate must not silently accept pivot profile');
});
