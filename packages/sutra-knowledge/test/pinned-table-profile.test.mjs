import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {profilePinnedTable} from '../pinned-table-profile.mjs';
const pin=s=>'sha256:'+createHash('sha256').update(s).digest('hex');
const options={unit:'ms',condition:'loadA',lower:'0',upper:'10',referenceGroup:'control',comparisonGroup:'treated'};
const header='id\tgroup\tvalue\tcondition\n';
const sourceText=header+'a\tcontrol\t2\tloadA\nb\tcontrol\t4\tloadA\nc\ttreated\t8\tloadA\nd\ttreated\t\tloadA\n';
const bundle=(s=sourceText,opt=options)=>({sourceText:s,sourcePin:pin(s),options:opt,profile:profilePinnedTable(s,pin(s),opt)});
const verify=b=>spawnSync('python3',[fileURLToPath(new URL('../reference/verify_pinned_table_profile.py',import.meta.url))],{input:JSON.stringify(b),encoding:'utf8',timeout:5000});
test('exact values, missingness, bounds and provenance are independently replayed',()=>{
 const b=bundle(),p=b.profile;
 assert.deepEqual(p.reference.mean,{n:'3',d:'1'});
 assert.deepEqual(p.reference.sampleVariance,{n:'2',d:'1'});
 assert.deepEqual(p.observedMeanDifference,{n:'5',d:'1'});
 assert.deepEqual(p.boundedMeanDifference,{lower:{n:'1',d:'1'},upper:{n:'6',d:'1'}});
 assert.deepEqual(p.missingnessDifference,{n:'1',d:'2'});
 assert.equal(p.causalStatus,'NOT_IDENTIFIED');
 for(const row of p.observations){const {startOffset,endOffset}=row.locator;assert.equal(sourceText.slice(startOffset,endOffset),{a:'2',b:'4',c:'8',d:''}[row.id]);}
 const r=verify(b);assert.equal(r.status,0,r.stderr);assert.equal(r.stdout.trim(),'PROFILE_REPLAY_OK');
});
test('all-missing group, decimal precision and negative support replay',()=>{
 const s=header+'a\tcontrol\t-0.125001\tloadA\nb\tcontrol\t0.000001\tloadA\nc\ttreated\t\tloadA';
 const b=bundle(s,{...options,lower:'-1',upper:'1'});
 assert.equal(b.profile.observedMeanDifference,null);assert.equal(b.profile.comparison.mean,null);
 const r=verify(b);assert.equal(r.status,0,r.stderr);
});
test('source mutation, mixed condition, duplicate row, out-of-support, bad dialect refuse',()=>{
 assert.throws(()=>profilePinnedTable(sourceText+' ',pin(sourceText),options),{code:'SOURCE_PIN'});
 for(const s of [sourceText.replace('8\tloadA','8\tloadB'),sourceText.replace('b\tcontrol','a\tcontrol'),sourceText.replace('8\tloadA','11\tloadA'),sourceText.replace('8\tloadA','8e0\tloadA'),sourceText.replace('8\tloadA','-0\tloadA'),sourceText.replaceAll('\n','\r\n')])assert.throws(()=>bundle(s));
});
test('independent replay rejects changed claim, provenance, support or causal status',()=>{
 for(const mutate of [p=>p.observedMeanDifference.n='6',p=>p.observations[0].locator.startOffset++,p=>p.boundedMeanDifference.upper.n='7',p=>p.causalStatus='IDENTIFIED',p=>p.reference.total=true]){
  const b=bundle();mutate(b.profile);assert.notEqual(verify(b).status,0);
 }
});
