// Separate-process resource measurements for the real streaming engine.
// The fixture is synthetic; no timing, truth or semantic accuracy guarantee.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {fileURLToPath} from 'node:url';
import {casePin} from '../pinned-investigation.js';
import {sealReviewedDraft} from '../reviewed-draft.js';
import {compileReviewedExpression} from '../reviewed-expression.js';
import {sealInvestigationVersion} from '../investigation-revision.js';
import {FACETS} from '../semantic-investigation.js';
import {searchSemanticCounterfactualChunk} from '../streaming-counterfactual-search.js';

async function measure(candidateCount,worlds,complex){
 const type={kind:'ratio',unit:'one',scope:'synthetic',dimension:[0,0,0]},bindings=[],axes=['a','b','c','d','e','f'];
 let text='';for(const id of [...axes,'limit']){text+=id+': ';const start=text.length;text+=id==='limit'?'100':'1';bindings.push({id,sourceId:'record',start,end:text.length,type});text+='; ';}
 const {contractText,pin}=await sealReviewedDraft(JSON.stringify({version:1,question:'Does the declared synthetic quantity exceed the limit?',sources:[{id:'record',lineage:'synthetic',text}],bindings}));
 const proposals=[],candidates=[],nodeCounts=[];
 for(let i=0;i<candidateCount;i++){
  // 6 groups of 9 inputs using distinct binding IDs. Shared input
  // nodes, 48 derived terms, 5 aggregate terms and one comparison:
  // 61 compiled nodes, below the 64-node admission ceiling.
  const order=axes.map((_,j)=>axes[(j+i)%axes.length]);
  const group=id=>complex?'('+Array(9).fill('['+id+']').join('+')+')':'['+id+']';
  const expr=order.map(group).join('+')+(i%2?'>=':'>')+'[limit]';
  const compiled=await compileReviewedExpression(contractText,pin,expr);
  nodeCounts.push(compiled.nodeCount);const id='candidate_'+i;
  proposals.push({id,proposalText:compiled.proposalText});
  candidates.push({id,meaning:'Explicit synthetic candidate '+i,facets:Object.fromEntries(FACETS.map(k=>[k,null]))});
 }
 const batchText=JSON.stringify({version:1,contractDigest:pin,proposals}),annotationText=JSON.stringify({version:1,contractDigest:pin,batchDigest:await casePin(batchText),candidates});
 const v=await sealInvestigationVersion({contractText,contractPin:pin,batchText,annotationText,annotationPin:await casePin(annotationText)});
 const domainText=JSON.stringify({version:1,versionDigest:v.digest,axes:axes.map(bindingId=>({bindingId,values:['1/1','2/1','3/1','4/1']}))}),domainPin=await casePin(domainText);
 const baseline=process.resourceUsage(),start=performance.now();
 const r=await searchSemanticCounterfactualChunk({versionText:v.versionText,versionPin:v.digest,domainText,domainPin,maxEvaluations:worlds});
 const wall=performance.now()-start,usage=process.resourceUsage();
 assert.equal(r.coverage.totalAssignments,4096);
 assert.equal(r.coverage.evaluatedAssignments,worlds);
 assert.equal(r.executions.fresh,worlds*candidateCount);
 assert.equal(r.executions.baselineReused,0);
 assert.equal(r.coverage.complete,worlds===4096);
 assert.equal(r.eligiblePairs.length,candidateCount*(candidateCount-1)/2);
 assert.ok(r.pairCoverage.every(x=>x.decisive+x.unresolved===worlds));
 if(complex)assert.ok(nodeCounts.every(n=>n===61));
 return {candidateCount,worlds,nodeCounts,coverage:r.coverage,executions:r.executions,
  outputBytes:Buffer.byteLength(JSON.stringify(r)),wallMilliseconds:Math.round(wall*1000)/1000,
  cpuMilliseconds:(usage.userCPUTime+usage.systemCPUTime-baseline.userCPUTime-baseline.systemCPUTime)/1000,
  peakRssKiB:usage.maxRSS};
}
if(process.argv[2]==='--worker'){
 const [count,worlds,complex]=process.argv.slice(3).map(Number);
 assert.ok([2,4,8].includes(count)&&[16,64,256,4096].includes(worlds)&&[0,1].includes(complex));
 console.log(JSON.stringify(await measure(count,worlds,Boolean(complex))));
}else{
 const cases=[[2,16,0],[2,64,0],[2,256,0],[4,64,0],[8,64,0],[8,256,0],[2,64,1],[4,64,1],[8,64,1],[8,256,1],[2,4096,0]];
 const observations=cases.map(args=>{
  const r=spawnSync(process.execPath,['--max-old-space-size=256',fileURLToPath(import.meta.url),'--worker',...args.map(String)],{encoding:'utf8',timeout:120000,maxBuffer:1048576});
  if(r.status!==0||r.error||r.stderr)throw Error('resource case '+args.join('/')+' failed: '+String(r.error??r.stderr).slice(0,500));
  return JSON.parse(r.stdout);
 });
 console.log(JSON.stringify({schema:'sutra-counterfactual-resource/v1',node:process.version,platform:process.platform,arch:process.arch,observations,qualification:'Each case is an isolated process; peak RSS includes startup and fixture preparation. Search time includes candidate replay/compilation. Full 4096-world chunk exercised with two candidates; near-node-ceiling graphs exercised with up to eight candidates and 256 worlds. Maximum combination is not measured; no production latency or semantic-validity claim.'},null,2));
}
