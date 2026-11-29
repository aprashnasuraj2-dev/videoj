import {spawnSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {fileURLToPath} from 'node:url';
import {specialistNaturalLanguageCases,evaluateNaturalLanguageCase} from './specialist-nl-pilot.mjs';
import {pairedBenchmark} from './paired-benchmark.mjs';
const YES='CONDITIONALLY_SATISFIED',NO='CONDITIONALLY_REFUTED';
export async function matchedCases(){
 const [finance,engineering]=await specialistNaturalLanguageCases();
 const cases=[finance,engineering];
 for(const [id,question,left,right,expected] of [
  ['forecast-gt','Is forecast greater than threshold?','forecast','limit',YES],
  ['reported-gt','Is reported greater than threshold?','reported','limit',NO],
  ['reported-le','Is reported at most threshold?','reported','limit',YES],
  ['forecast-le','Is forecast not greater than threshold?','forecast','limit',NO],
  ['forecast-eq','Is forecast equal to threshold?','forecast','limit',NO]
 ])cases.push({...engineering,id,question,aliases:[{alias:left,bindingIds:[left]},{alias:'threshold',bindingIds:[right]}],expected});
 cases.push({...finance,id:'sales-comparison',question:'Is current sales greater than previous sales?',aliases:[{alias:'current sales',bindingIds:['sales24']},{alias:'previous sales',bindingIds:['sales23']}],expected:YES});
 return cases;
}
const input=c=>({question:c.question,sources:c.sources,bindings:c.bindings,aliases:c.aliases});
const score=(a,g)=>a===g?'correct':a==='ABSTAIN'?'abstain':g==='ABSTAIN'?'unsupported_decisive':'wrong';
export async function runMatchedDirectComparison(){
 const cases=await matchedCases(),inputs=cases.map(input),started=performance.now();
 const raw=spawnSync('python3',[fileURLToPath(new URL('../reference/direct-comparison-baseline.py',import.meta.url))],{input:JSON.stringify(inputs),encoding:'utf8',timeout:30000,maxBuffer:1048576});
 const subprocessElapsedMs=performance.now()-started;
 if(raw.error||raw.status!==0)throw Error('MATCHED_BASELINE_EXECUTION');
 const baseline=JSON.parse(raw.stdout);
 if(!Array.isArray(baseline)||baseline.length!==cases.length||baseline.some(x=>!['ABSTAIN',YES,NO].includes(x.answer)||!Number.isSafeInteger(x.candidateCount)||!Number.isSafeInteger(x.elapsedNs)||x.elapsedNs<0))throw Error('MATCHED_BASELINE_OUTPUT');
 const rows=[];
 for(let i=0;i<cases.length;i++){
  const c=cases[i],start=performance.now(),s=await evaluateNaturalLanguageCase(inputs[i]);
  rows.push({id:c.id,group:c.group,expected:c.expected,offline:s.full,firstCandidate:s.baseline,independent:baseline[i].answer,offlineElapsedMs:performance.now()-start,independentElapsedNs:baseline[i].elapsedNs,offlineCandidateCount:s.candidateCount,independentCandidateCount:baseline[i].candidateCount});
 }
 const paired=key=>pairedBenchmark(rows.map(r=>({id:r.id,group:r.group,full:score(r.offline,r.expected),baseline:score(r[key],r.expected)})));
 return {schema:'sutra-matched-direct-comparison/v1',split:'PUBLIC_DEVELOPMENT_DEMONSTRATION',rows,versusIndependent:paired('independent'),versusFirstCandidate:paired('firstCandidate'),subprocessElapsedMs,modelCalls:0,qualification:'Eight related development examples from two public source families. Same reviewed aliases and source bindings; no gold or programs supplied to either evaluator. Python Fraction baseline supports only direct comparisons. Timing is descriptive and implementation-specific. Not a live full-system, held-out, debate, or representative specialist benchmark.'};
}
if(process.argv[1]===fileURLToPath(import.meta.url))console.log(JSON.stringify(await runMatchedDirectComparison()));
