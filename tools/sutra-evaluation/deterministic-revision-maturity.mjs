// PIV-044: exact paired deterministic revision comparison, no model/credential/network.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {casePin} from '../../packages/sutra-knowledge/pinned-investigation.js';
import {sealReviewedDraft,draftComparisonProposal} from '../../packages/sutra-knowledge/reviewed-draft.js';
import {FACETS} from '../../packages/sutra-knowledge/semantic-investigation.js';
import {sealInvestigationVersion,createInvestigationReplaySession,createFreshInvestigationReplaySession,compareInvestigationVersions} from '../../packages/sutra-knowledge/investigation-revision.js';
const sha=text=>'sha256:'+createHash('sha256').update(text).digest('hex');
const plan=Object.freeze(['finance','engineering','research'].flatMap((domain,d)=>Array.from({length:10},(_,i)=>Object.freeze({id:domain+'-'+String(i+1).padStart(2,'0'),domain,scenario:['correction_refutes','correction_supports','correction_equal','withdraw','unrelated_note'][i%5],threshold:100+d*30+i*3,initial:110+d*30+i*3,order:(d*10+i)%2?'fresh_first':'reuse_first'}))));
const expected=c=>c.scenario==='withdraw'?'BLOCKED_MISSING_INPUT':['correction_refutes','correction_equal'].includes(c.scenario)?'CONDITIONALLY_REFUTED':'CONDITIONALLY_SATISFIED';
const scopeFor={finance:['currency_amount','USD_million'],engineering:['capacity','Mbps'],research:['sample_count','participants']};
const planPin=sha(JSON.stringify(plan)),comparable=({qualification,recomputation,...r})=>r;
async function version(c,parent=null){
 const revised=parent!==null,withdraw=revised&&c.scenario==='withdraw',question='Does the declared '+c.domain+' observation exceed its synthetic threshold?';
 const [kind,unit]=scopeFor[c.domain],type={kind,unit,scope:'synthetic_'+c.domain,dimension:[0,0,0]},sources=[],bindings=[];
 function add(id,value,limit){const a='Observed: '+value+' units; threshold: '+limit+' units';sources.push({id,lineage:id+'_lineage',text:a});for(const [suffix,n,marker] of [['value',value,'Observed: '],['limit',limit,'threshold: ']]){const start=a.indexOf(marker)+marker.length;bindings.push({id:id+'_'+suffix,sourceId:id,start,end:start+String(n).length,type});}}
 add('stable',c.threshold+2,c.threshold);
 if(!withdraw){let value=c.initial;if(revised){if(c.scenario==='correction_refutes')value=c.threshold-1;else if(c.scenario==='correction_supports')value=c.threshold+1;else if(c.scenario==='correction_equal')value=c.threshold;}add('observed',value,c.threshold);}
 sources.push({id:'context',lineage:'context_lineage',text:revised&&c.scenario==='unrelated_note'?'Revised independent note.':'Original independent note.'});
 const {contractText,pin}=await sealReviewedDraft(JSON.stringify({version:1,question,sources,bindings}));
 const stable=await draftComparisonProposal(contractText,pin,'stable_value','stable_limit','gt');
 let changing;if(withdraw){const p=JSON.parse(stable);p.nodes[0]={id:'left_value',kind:'unknown',type,reason:'Observation withdrawn.'};p.nodes[1]={id:'right_value',kind:'unknown',type,reason:'Threshold in withdrawn source.'};changing=JSON.stringify(p);}else changing=await draftComparisonProposal(contractText,pin,'observed_value','observed_limit','gt');
 const batchText=JSON.stringify({version:1,contractDigest:pin,proposals:[{id:'stable',proposalText:stable},{id:'observed',proposalText:changing}]});
 const candidates=['stable','observed'].map(id=>({id,meaning:'Declared synthetic '+id,facets:Object.fromEntries(FACETS.map(k=>[k,null]))}));
 const annotationText=JSON.stringify({version:1,contractDigest:pin,batchDigest:await casePin(batchText),candidates});
 return sealInvestigationVersion({previousDigest:parent,contractText,contractPin:pin,batchText,annotationText,annotationPin:await casePin(annotationText)});
}
const rows=[],out=process.argv[2];if(!out)throw Error('Usage: node deterministic-revision-maturity.mjs report.json');
const report={schema:'sutra-deterministic-revision-maturity/v1',revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),plan,planPin,node:process.version,environment:{cpu:(await import('node:os')).cpus()[0]?.model,logicalCpus:(await import('node:os')).cpus().length},rows,qualification:'Paired deterministic controlled comparison. Both arms retain the parent; fresh evaluates current once. No LLM, empirical, human productivity or universal speed claim. Timing excludes fixture creation, parent setup and assertions.'};
const save=()=>writeFileSync(out,JSON.stringify(report,null,2));
for(const c of plan){
 const row={id:c.id,scenario:c.scenario,order:c.order,expected:expected(c),status:'failed'};rows.push(row);
 try{
  const a=await version(c),b=await version(c,a.digest);row.parentPin=a.digest;row.childPin=b.digest;
  const cached=createInvestigationReplaySession(),fresh=createFreshInvestigationReplaySession();await cached.replay(a.versionText,a.digest);await fresh.replay(a.versionText,a.digest);
  const independent=await compareInvestigationVersions(a.versionText,a.digest,b.versionText,b.digest);
  const run=async(session)=>{const start=performance.now(),r=await session.replay(b.versionText,b.digest);return {r,ms:performance.now()-start};};
  let x,y;if(c.order==='reuse_first'){x=await run(cached);y=await run(fresh);}else{y=await run(fresh);x=await run(cached);}
  row.reuseMs=x.ms;row.freshMs=y.ms;row.stats=x.r.stats.totals;
  assert.deepEqual(x.r.report,y.r.report);assert.deepEqual(comparable(x.r.impact),comparable(y.r.impact));assert.deepEqual(comparable(x.r.impact),comparable(independent));
  const outcomes=Object.fromEntries(x.r.report.investigation.candidates.map(k=>[k.id,k.computation.status]));
  assert.equal(outcomes.stable,'CONDITIONALLY_SATISFIED');assert.equal(outcomes.observed,row.expected);assert.equal(x.r.impact.decisionAuthority,'NONE');assert.equal(x.r.report.previousDigest,a.digest);assert.equal(cached.head(),b.digest);assert.equal(fresh.head(),b.digest);
  if(c.scenario==='unrelated_note')assert.equal(row.stats.executed,0);
  assert.ok(row.stats.reusedOutcomes>=3);row.outcomes=outcomes;row.reportPin=sha(JSON.stringify(x.r.report));row.affected=x.r.impact.affectedDependencyNodes;row.status='passed';
 }catch(e){row.failure=String(e?.message??e).slice(0,400);}
 save();
}
const percentile=(xs,p)=>[...xs].sort((a,b)=>a-b)[Math.ceil(xs.length*p)-1]??null;
const passed=rows.filter(r=>r.status==='passed'),summary={planned:plan.length,passed:passed.length,failed:rows.length-passed.length,reuseP50Ms:percentile(passed.map(r=>r.reuseMs),.5),reuseP95Ms:percentile(passed.map(r=>r.reuseMs),.95),freshP50Ms:percentile(passed.map(r=>r.freshMs),.5),freshP95Ms:percentile(passed.map(r=>r.freshMs),.95),pairedMedianReduction:percentile(passed.map(r=>1-r.reuseMs/r.freshMs),.5),executed:passed.reduce((s,r)=>s+r.stats.executed,0),reused:passed.reduce((s,r)=>s+r.stats.reusedOutcomes,0)};
report.summary=summary;save();console.log('DETERMINISTIC_REVISION_MATURITY '+JSON.stringify({revision:report.revision,planPin,...summary,failures:rows.filter(r=>r.status==='failed').map(r=>({id:r.id,failure:r.failure}))}));assert.equal(passed.length,plan.length);
