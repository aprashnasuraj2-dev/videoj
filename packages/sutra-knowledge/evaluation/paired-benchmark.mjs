// Matched paired evaluation: each case must be present in both arms, with
// abstentions retained as distinct outcomes. Cluster bootstrap is descriptive
// unless independent sampled clusters and an appropriate sampling design hold.
export function pairedBenchmark(rows,{replicates=2000,seed=20261129}={}){
 if(!Array.isArray(rows)||!rows.length||rows.length>100000||!Number.isSafeInteger(replicates)||replicates<100||replicates>10000||!Number.isSafeInteger(seed)||seed<1||seed>0xffffffff)throw RangeError('PAIRED_BENCHMARK_INPUT');
 const allowed=new Set(['correct','wrong','abstain','unsupported_decisive']);
 const ids=new Set(),groups=new Map(),wins=[],losses=[],ties=[];
 for(const row of rows){
  if(typeof row.id!=='string'||!row.id||ids.has(row.id)||typeof row.group!=='string'||!row.group||!allowed.has(row.full)||!allowed.has(row.baseline))throw TypeError('PAIRED_BENCHMARK_ROW');
  ids.add(row.id);
  const delta=Number(row.full==='correct')-Number(row.baseline==='correct');
  (delta>0?wins:delta<0?losses:ties).push(row.id);
  const g=groups.get(row.group)??{n:0,sum:0};g.n++;g.sum+=delta;groups.set(row.group,g);
 }
 const clusters=[...groups.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,v])=>v);
 const delta=(wins.length-losses.length)/rows.length;
 let state=seed>>>0;const random=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};
 const samples=[];
 if(clusters.length>=2&&clusters.length*replicates<=20_000_000)for(let b=0;b<replicates;b++){let n=0,s=0;for(let j=0;j<clusters.length;j++){const g=clusters[Math.floor(random()*clusters.length)];n+=g.n;s+=g.sum;}samples.push(s/n);}
 samples.sort((a,b)=>a-b);
 const interval=samples.length?[samples[Math.floor(.025*(samples.length-1))],samples[Math.ceil(.975*(samples.length-1))]]:null;
 const summarize=arm=>Object.fromEntries([...allowed].map(s=>[s,rows.filter(r=>r[arm]===s).length]));
 return {schema:'sutra-paired-benchmark/v1',cases:rows.length,clusters:clusters.length,full:summarize('full'),baseline:summarize('baseline'),pairedAccuracyDelta:delta,fullOnlyCorrectIds:wins,baselineOnlyCorrectIds:losses,tiedIds:ties,pairedErrors:rows.filter(r=>r.full!==r.baseline).map(({id,full,baseline})=>({id,full,baseline})),interval,intervalMethod:interval?'DESCRIPTIVE_CLUSTER_PERCENTILE_BOOTSTRAP':'NOT_ESTIMATED',replicates:samples.length,seed,qualification:'All-case accuracy treats abstention as not correct; coverage and unsupported-decisive counts are retained separately. Interval is not a generalization guarantee; meaningful inference requires representative independent clusters.'};
}
