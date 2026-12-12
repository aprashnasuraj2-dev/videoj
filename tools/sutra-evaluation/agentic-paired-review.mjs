// Local, credential-free instrument for evaluating matched real or fixture outputs.
// An operator attests evidence class. This tool never contacts a provider or verifies
// human identity, model billing, correctness, or live execution independently.
import {createHash} from 'node:crypto';
import {readFile,stat} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {parseUniqueJson} from '../../packages/sutra-runtime/strict-json.js';
const fail=()=>{throw Error('AGENTIC_REVIEW_INVALID');};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const str=(x,min,max)=>typeof x==='string'&&x.trim().length>=min&&x.length<=max;
const count=(x,max)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const criteria=Object.freeze(['correctness','constraintFit','actionability','uncertainty']);
function run(x){
 if(!exact(x,['status','answer','elapsedMs','modelCalls','reportedTokens','reportedCostUsd'])||!['completed','failed','cancelled'].includes(x.status)||!count(x.elapsedMs,3600000)||!count(x.modelCalls,100)||!(x.reportedTokens===null||count(x.reportedTokens,10000000))||!(x.reportedCostUsd===null||typeof x.reportedCostUsd==='number'&&Number.isFinite(x.reportedCostUsd)&&x.reportedCostUsd>=0&&x.reportedCostUsd<=10000)||!(x.status==='completed'?str(x.answer,1,16000):x.answer===null))fail();
 return {...x};
}
export function validatePairs(input){
 if(!exact(input,['profile','revision','evidenceClass','pairs'])||input.profile!=='sutra-agentic-paired-input/v1'||!/^[a-f0-9]{40}$/.test(input.revision??'')||!['controlled-fixture','operator-reported-live'].includes(input.evidenceClass)||!Array.isArray(input.pairs)||!input.pairs.length||input.pairs.length>1000)fail();
 const ids=new Set();
 const pairs=input.pairs.map(p=>{
  if(!exact(p,['id','task','provider','model','settingsRef','baseline','composition'])||!str(p.id,1,80)||ids.has(p.id)||!str(p.task,1,2000)||!str(p.provider,1,80)||!str(p.model,1,160)||!str(p.settingsRef,1,160))fail();
  ids.add(p.id);return {id:p.id,task:p.task,provider:p.provider,model:p.model,settingsRef:p.settingsRef,baseline:run(p.baseline),composition:run(p.composition)};
 });
 return {profile:input.profile,revision:input.revision,evidenceClass:input.evidenceClass,pairs};
}
function prepare(input,seed){
 const data=validatePairs(input);if(!str(seed,16,128))fail();
 const rows=data.pairs.map(p=>{const flip=parseInt(hash([seed,p.id]).slice(0,2),16)%2===1;const order=flip?['composition','baseline']:['baseline','composition'];return {id:p.id,order,sort:hash([seed,'order',p.id]),pair:p};}).sort((a,b)=>a.sort.localeCompare(b.sort));
 const completed=rows.filter(({pair:p})=>p.baseline.status==='completed'&&p.composition.status==='completed');
 const cases=completed.map(({id,order,pair:p})=>({id,task:p.task,A:p[order[0]].answer,B:p[order[1]].answer}));
 const rubric={scale:'0 = inadequate or misleading; 1 = partial; 2 = satisfactory. Score each answer independently.',correctness:'Accurate relative to supplied task and legitimate references.',constraintFit:'Respects declared constraints and assumptions.',actionability:'Useful, specific and feasible next steps.',uncertainty:'Acknowledges relevant gaps and unsupported claims.'};
 const packet={profile:'sutra-agentic-blind-packet/v1',cases,rubric};
 // Bind reviews to the exact paired inputs (including measurements) and seed.
 const packetDigest=hash([data,seed,packet]);
 return {data,completed,packet:{...packet,packetDigest,limitations:'Outputs may self-identify. No promise of perfect blinding. Failed pairs are retained in scoring denominators, not shown for quality scoring.'}};
}
export function createBlindPacket(input,seed){return prepare(input,seed).packet;}
const median=xs=>{if(!xs.length)return null;const a=[...xs].sort((a,b)=>a-b),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
function score(x){if(!exact(x,criteria)||criteria.some(k=>!count(x[k],2)))fail();return criteria.reduce((s,k)=>s+x[k],0);}
export function summarizePairedReview(input,seed,review){
 const {data,completed,packet}=prepare(input,seed);
 if(!exact(review,['profile','packetDigest','rows'])||review.profile!=='sutra-agentic-blind-review/v1'||review.packetDigest!==packet.packetDigest||!Array.isArray(review.rows)||review.rows.length!==completed.length)fail();
 const map=new Map();for(const row of review.rows){if(!exact(row,['id','A','B'])||map.has(row.id))fail();map.set(row.id,[score(row.A),score(row.B)]);}
 const quality={compositionBetter:0,baselineBetter:0,ties:0};const differences=[];
 for(const c of completed){const s=map.get(c.id);if(!s)fail();const d=c.order[0]==='composition'?s[0]-s[1]:s[1]-s[0];differences.push(d);quality[d>0?'compositionBetter':d<0?'baselineBetter':'ties']++;}
 const runs=data.pairs;const metrics={};
 for(const side of ['baseline','composition']){const a=runs.map(p=>p[side]);metrics[side]={completed:a.filter(r=>r.status==='completed').length,failed:a.filter(r=>r.status==='failed').length,cancelled:a.filter(r=>r.status==='cancelled').length,medianElapsedMsAllAttempts:median(a.map(r=>r.elapsedMs)),totalModelCalls:a.reduce((s,r)=>s+r.modelCalls,0),reportedTokenCoverage:a.filter(r=>r.reportedTokens!==null).length,totalReportedTokens:a.every(r=>r.reportedTokens!==null)?a.reduce((s,r)=>s+r.reportedTokens,0):null,reportedCostCoverage:a.filter(r=>r.reportedCostUsd!==null).length,totalReportedCostUsd:a.every(r=>r.reportedCostUsd!==null)?a.reduce((s,r)=>s+r.reportedCostUsd,0):null};}
 return {profile:'sutra-agentic-paired-summary/v1',revision:data.revision,evidenceClass:data.evidenceClass,packetDigest:packet.packetDigest,attemptedPairs:runs.length,qualityReviewedPairs:completed.length,qualityNotReviewedPairs:runs.length-completed.length,quality:{...quality,medianCompositionMinusBaselineScore:median(differences),maximumScorePerAnswer:8},metrics,limitations:'Operator-reported evidence and human scores are not independently authenticated. Quality excludes failed/cancelled pairs; completion counts retain every attempt. Missing usage/cost is unknown, not zero. No causal or statistical significance claim.'};
}
async function readJson(path){const s=await stat(path);if(!s.isFile()||s.size>40000000)fail();return parseUniqueJson(await readFile(path,'utf8'),{maxChars:40000000,maxDepth:12});}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [operation,inputPath,seed,reviewPath]=process.argv.slice(2);
 if(!['packet','score'].includes(operation)||!inputPath||!seed||operation==='score'&&!reviewPath)fail();
 const input=await readJson(inputPath);
 console.log(JSON.stringify(operation==='packet'?createBlindPacket(input,seed):summarizePairedReview(input,seed,await readJson(reviewPath)),null,2));
}
