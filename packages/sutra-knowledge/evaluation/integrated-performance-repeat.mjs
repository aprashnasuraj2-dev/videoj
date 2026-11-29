// Repeated matched end-to-end local runs in independent bounded processes.
// Retain failures and samples; do not claim production throughput from CI.
import {spawnSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const fields={initialReplay:['semantic','initialReplayMs'],incrementalRevision:['semantic','incrementalRevisionMs'],freshRevision:['semantic','freshRevisionMs'],impact:['semantic','impactAnalysisMs'],taskGraph:['execution','taskGraphMs'],projection:['execution','projectMs'],layout:['execution','layoutMs'],concurrentSessions:['execution','concurrentSessionsMs'],cancellation:['execution','cancellationLatencyMs'],quotaRefusal:['resources','quotaRefusalMs']};
export function summarizeSamples(xs){if(!Array.isArray(xs)||!xs.length||xs.some(x=>typeof x!=='number'||!Number.isFinite(x)||x<0))throw Error('PERF_SAMPLES');const a=[...xs].sort((x,y)=>x-y),q=p=>a[Math.max(0,Math.ceil(p*a.length)-1)];return {count:a.length,min:a[0],p50:q(.5),p95:q(.95),max:a.at(-1),samples:xs};}
export function buildRepeatedReport(samples,revision){
 if(!/^[a-f0-9]{40}$/.test(revision??'')||!Array.isArray(samples)||samples.length!==9||samples.some(x=>x?.schema!=='sutra-integrated-system-performance/v1'||x.revision!==revision||x.execution.taskCount!==64||x.execution.concurrentSessions!==8||x.allAffectedRevision.nodes!==256))throw Error('PERF_RUN_BOUNDARY');
 const metrics=Object.fromEntries(Object.entries(fields).map(([name,[a,b]])=>[name,summarizeSamples(samples.map(x=>x[a][b]))]));
 return {schema:'sutra-integrated-performance-repeat/v1',revision,environment:samples[0].environment,metrics,peakRssKiB:summarizeSamples(samples.map(x=>x.environment.maxRssKb)),freshFasterOrTied:samples.filter(x=>x.semantic.freshRevisionMs<=x.semantic.incrementalRevisionMs).length,allAffectedFreshFasterOrTied:samples.filter(x=>x.allAffectedRevision.recomputePreferredByWallClock).length,workload:{independentProcesses:9,taskCount:64,concurrentSessions:8,allAffectedNodes:256},qualification:'Nearest-rank p95 with nine observations is the maximum. Local synthetic CI execution, no production capacity or provider latency extrapolation.'};
}
if(process.argv[1]&&resolve(process.argv[1])===new URL(import.meta.url).pathname){
 const revision=process.env.SUTRA_BENCHMARK_REVISION??process.env.GITHUB_SHA,output=process.argv[2];if(!output)throw Error('PERF_OUTPUT');const samples=[],failures=[];
 for(let i=0;i<9;i++){const child=spawnSync(process.execPath,['packages/sutra-knowledge/evaluation/integrated-system-performance.mjs'],{encoding:'utf8',timeout:30000,maxBuffer:2*1024*1024});if(child.status!==0||child.error){failures.push({sample:i,reason:child.error?.code??'CHILD_NONZERO'});break;}try{samples.push(JSON.parse(child.stdout.trim().split('\n').at(-1)));}catch{failures.push({sample:i,reason:'INVALID_REPORT'});break;}}
 let report;try{report=buildRepeatedReport(samples,revision);}catch{report={schema:'sutra-integrated-performance-repeat/v1',revision,failures,samples,status:'FAILED_OR_INCOMPLETE'};process.exitCode=1;}
 mkdirSync(resolve(output,'..'),{recursive:true});writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}
