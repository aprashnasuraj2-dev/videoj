import fs from 'node:fs';import os from 'node:os';import {performance} from 'node:perf_hooks';
import {livingFixture} from '../examples/living-investigation.mjs';
import {createInvestigationReplaySession,createFreshInvestigationReplaySession,compareInvestigationVersions} from '../investigation-revision.js';
import {createVerifier,revisionDependencyClosure} from '../index.js';
import {runTaskGraph} from '../../sutra-runtime/investigation-tasks.js';
import {createExecutionJournal} from '../../sutra-runtime/execution-events.js';
import {projectTaskRun} from '../../../apps/sutra-v2/src/event-horizon/projection.js';
import {layoutGraph} from '../../../apps/sutra-v2/src/event-horizon/layout.js';
import {createProviderBudgetLedger} from '../../sutra-inference/budget-ledger.js';
const round=x=>Number(x.toFixed(3)),measure=async f=>{const t=performance.now(),value=await f();return {ms:round(performance.now()-t),value};};
const median=xs=>{const x=[...xs].sort((a,b)=>a-b);return x[Math.floor(x.length/2)];};
const input=(id,value)=>({id,kind:'input',value,dimension:[0,0,0],basis:'integrated performance fixture'});
const derive=(id,a,b)=>({id,kind:'derive',op:'add',args:[a,b]});
function forest(value,oneValue){
 const nodes=[];
 for(let lane=0;lane<16;lane++){
  const root='root_'+lane,one='one_'+lane;nodes.push(input(root,value),input(one,oneValue));let prior=root;
  for(let i=0;i<14;i++){const id='lane_'+lane+'_n'+i;nodes.push(derive(id,prior,one));prior=id;}
 }
 return JSON.stringify({schemaVersion:1,nodes});
}
const before=forest('1','1'),after=forest('2','2'),allAffectedClosure=revisionDependencyClosure(before,after);
if(allAffectedClosure.recompute.length!==256)throw Error('all-affected closure fixture incomplete');
const incrementalSamples=[],fullSamples=[];
for(let i=0;i<9;i++){
 const v=createVerifier();await v.evaluate(before);
 incrementalSamples.push((await measure(async()=>{const closure=revisionDependencyClosure(before,after);const r=await v.evaluate(after);if(r.stats.executed.length!==256||closure.recompute.length!==256)throw Error('all-affected fixture did not recompute fully');})).ms);
 fullSamples.push((await measure(async()=>{const r=await createVerifier().evaluate(after);if(r.stats.executed.length!==256)throw Error('fresh fixture incomplete');})).ms);
}
const baseline=await livingFixture('engineering'),revised=await livingFixture('engineering',{revised:true,previousDigest:baseline.digest});
const incSession=createInvestigationReplaySession(),freshSession=createFreshInvestigationReplaySession();
const semanticInitial=await measure(()=>incSession.replay(baseline.versionText,baseline.digest));
const semanticRevision=await measure(()=>incSession.replay(revised.versionText,revised.digest));
const semanticFull=await measure(()=>freshSession.replay(revised.versionText,revised.digest));
const impact=await measure(()=>compareInvestigationVersions(baseline.versionText,baseline.digest,revised.versionText,revised.digest));
let serialized='',serialization=await measure(async()=>{for(let i=0;i<100;i++)serialized=JSON.stringify(semanticRevision.value.report);});
const tasks=Array.from({length:64},(_,i)=>({id:'t'+i,kind:'compute',agentId:'agent_'+(i%8),dependsOn:i<8?[]:['t'+(i-8)]}));
const handlers={compute:{async execute({task,inputs}){await Promise.resolve();return task.id.length+inputs.reduce((n,x)=>n+x.value,0);},admit:v=>v}};
const journal=createExecutionJournal();
const taskRun=await measure(()=>runTaskGraph({tasks,handlers,runId:'perf_run',version:'draft:perf',concurrency:8,maxPerAgent:1,timeoutMs:10000,onExecutionEvent:e=>journal.accept(e)}));
const projection=await measure(()=>Promise.resolve(projectTaskRun(journal.snapshot('perf_run'),journal.events('perf_run'))));
const layout=await measure(()=>Promise.resolve(layoutGraph(projection.value,'auto')));
const concurrent=await measure(()=>Promise.all(Array.from({length:8},(_,s)=>runTaskGraph({tasks:tasks.slice(0,16),handlers,runId:'perf_session_'+s,version:'draft:perf',concurrency:4,maxPerAgent:1,timeoutMs:10000}))));
const aborter=new AbortController(),slow=Array.from({length:8},(_,i)=>({id:'s'+i,kind:'slow',agentId:'a'+i,dependsOn:[]}));
let entered=0,readyResolve;const ready=new Promise(r=>readyResolve=r);
const pending=runTaskGraph({tasks:slow,handlers:{slow:{execute:({signal})=>new Promise(resolve=>{entered++;if(entered===8)readyResolve();signal.addEventListener('abort',()=>resolve(1),{once:true});}),admit:v=>v}},runId:'perf_cancel',version:'draft:perf',concurrency:8,maxPerAgent:1,timeoutMs:10000,signal:aborter.signal});
await ready;const cancelStart=performance.now();aborter.abort();const cancelled=await pending,cancellationLatencyMs=round(performance.now()-cancelStart);if(cancelled.status!=='cancelled')throw Error('cancellation fixture');
const profile='1'.repeat(32),ledger=createProviderBudgetLedger({global:{maxCalls:1,maxInputBytes:64,maxOutputTokens:8,maxConcurrent:1},profiles:[{profileId:profile,limits:{maxCalls:1,maxInputBytes:64,maxOutputTokens:8,maxConcurrent:1}}],leaseTicks:5,randomBytes:n=>new Uint8Array(n).fill(7)});
ledger.reserve({profileId:profile,inputBytes:16,maxOutputTokens:4,now:0});const refusal=await measure(async()=>{try{ledger.reserve({profileId:profile,inputBytes:1,maxOutputTokens:1,now:0});throw Error('quota accepted');}catch(e){if(e.code!=='QUOTA')throw e;}});
const maxRssKb=process.resourceUsage().maxRSS,incMedian=median(incrementalSamples),fullMedian=median(fullSamples);
const report={
 schema:'sutra-integrated-system-performance/v1',revision:process.env.SUTRA_BENCHMARK_REVISION??process.env.GITHUB_SHA??null,
 environment:{node:process.version,platform:process.platform,arch:process.arch,cpuModel:os.cpus()[0]?.model??null,cpuCount:os.cpus().length,totalMemoryBytes:os.totalmem(),maxRssKb,measurementNote:'maxRSS is process high-water on Linux CI; timings are local synthetic laboratory observations, not production capacity.'},
 semantic:{initialReplayMs:semanticInitial.ms,incrementalRevisionMs:semanticRevision.ms,freshRevisionMs:semanticFull.ms,impactAnalysisMs:impact.ms,reportSerialization100xMs:serialization.ms,serializedReportBytes:Buffer.byteLength(serialized),candidateCount:semanticRevision.value.report.investigation.candidates.length},
 execution:{taskCount:64,taskGraphMs:taskRun.ms,projectMs:projection.ms,layoutMs:layout.ms,layoutMode:layout.value.mode,concurrentSessions:8,concurrentSessionsMs:concurrent.ms,cancellationLatencyMs},
 resources:{quotaRefusalMs:refusal.ms,quotaSnapshot:ledger.snapshot().global},
 allAffectedRevision:{nodes:256,samples:9,incrementalPlusClosureMedianMs:incMedian,freshFullMedianMs:fullMedian,incrementalSamplesMs:incrementalSamples,fullSamplesMs:fullSamples,recomputePreferredByWallClock:fullMedian<=incMedian,structuralWorkProxy:{freshNodeExecutions:256,incrementalNodeExecutions:256,invalidationEdgesTraversed:allAffectedClosure.traversedEdges,freshUnits:256,incrementalUnits:256+allAffectedClosure.traversedEdges,recomputePreferred:true,qualification:'Work-unit proxy counts admitted node executions plus invalidation-edge traversals; it is not elapsed time or CPU instructions.'},interpretation:fullMedian<=incMedian?'Straightforward full recomputation was faster or equal in measured wall-clock and also performs less structural bookkeeping for this all-affected case.':'Runner timing did not show a wall-clock win, but full recomputation still performs strictly less structural bookkeeping here because no node can be reused and incremental invalidation additionally traverses dependency edges.'},
 limits:'Synthetic local benchmark only. No provider network, public peer, physical device, CDN, database contention or production capacity extrapolation.'
};
fs.mkdirSync('apps/sutra-v2/test-output',{recursive:true});fs.writeFileSync('apps/sutra-v2/test-output/integrated-system-performance.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
