import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {profilePinnedTable} from '../pinned-table-profile.mjs';
const pin=s=>'sha256:'+createHash('sha256').update(s).digest('hex');
const expectedPin='sha256:0dd9a9355ab7e37a99d82227c8d57810843d72934eae86b5eb32bead0536405d';
const raw=readFileSync(new URL('./pinned-table-benchmark-v1.json',import.meta.url),'utf8');
if(pin(raw)!==expectedPin)throw Error('FROZEN_CORPUS');
const corpus=JSON.parse(raw),arms=['full','completeCase','noBounds','ignoreCondition','ignoreSupport'];
if(corpus.cases.length!==200||new Set(corpus.cases.map(c=>c.id)).size!==200)throw Error('CORPUS');
const ratio=(n,d)=>{let a=n<0n?-n:n,b=d;while(b)[a,b]=[b,a%b];return {n:String(n/a),d:String(d/a)};};
const cmp=(a,b)=>{const v=BigInt(a.n)*BigInt(b.d)-BigInt(b.n)*BigInt(a.d);return v<0n?-1:v>0n?1:0;};
const accepted=(lower,upper)=>({status:'accepted',lower,upper});
const refused=()=>({status:'refused',lower:null,upper:null});
const abstained=()=>({status:'abstained',lower:null,upper:null});
const point=p=>p?accepted(p,p):abstained();
function safeProfile(sourceText,options){
 try{const profile=profilePinnedTable(sourceText,pin(sourceText),options);return {profile,answer:accepted(profile.boundedMeanDifference.lower,profile.boundedMeanDifference.upper)};}
 catch(e){if(!['ROW','SUPPORT'].includes(e.code))throw e;return {profile:null,answer:refused()};}
}
function baseline(sourceText){
 const a=[],b=[];for(const row of sourceText.trimEnd().split('\n').slice(1)){const [,g,v]=row.split('\t');if(v!=='')(g==='control'?a:b).push(BigInt(v));}
 if(!a.length||!b.length)return abstained();
 const sum=x=>x.reduce((n,v)=>n+v,0n),A=BigInt(a.length),B=BigInt(b.length);
 return point(ratio(sum(b)*A-sum(a)*B,A*B));
}
function run(c){
 const s=c.sourceText,o=c.options;
 const full=safeProfile(s,o),cc=baseline(s),noBounds=full.profile?point(full.profile.observedMeanDifference):refused();
 const fixed=s.split('\n').map((line,i)=>i&&line?line.split('\t').slice(0,3).concat(o.condition).join('\t'):line).join('\n');
 const numbers=s.trimEnd().split('\n').slice(1).map(line=>line.split('\t')[2]).filter(Boolean).map(Number);
 const expanded={...o,lower:String(Math.min(Number(o.lower),...numbers)),upper:String(Math.max(Number(o.upper),...numbers))};
 return {id:c.id,profile:full.profile,answers:{full:full.answer,completeCase:cc,noBounds,ignoreCondition:safeProfile(fixed,o).answer,ignoreSupport:safeProfile(s,expanded).answer}};
}
const started=performance.now(),rssStart=process.memoryUsage().rss,results=corpus.cases.map(run),elapsedMs=performance.now()-started;
const metrics={};
for(const arm of arms){
 const m={eligible:0,invalid:0,eligibleAnswered:0,eligibleCovered:0,eligibleWrong:0,eligibleAbstained:0,invalidAnswered:0,completeExact:0};
 for(let i=0;i<results.length;i++){
  const c=corpus.cases[i],a=results[i].answers[arm],eligible=!['mixed_condition','outside_support'].includes(c.stratum);
  if(!eligible){m.invalid++;if(a.status==='accepted')m.invalidAnswered++;continue;}
  m.eligible++;
  if(a.status!=='accepted'){m.eligibleAbstained++;continue;}m.eligibleAnswered++;
  const [a0,a1,b0,b1]=c.hiddenValues.map(BigInt),truth=ratio(b0+b1-a0-a1,2n);
  const covered=cmp(a.lower,truth)<=0&&cmp(a.upper,truth)>=0;
  if(covered)m.eligibleCovered++;else m.eligibleWrong++;
  if(c.stratum==='complete'&&cmp(a.lower,truth)===0&&cmp(a.upper,truth)===0)m.completeExact++;
 }
 metrics[arm]=m;
}
console.log(JSON.stringify({schema:'sutra-pinned-table-benchmark-report/v1',corpusPin:expectedPin,qualification:corpus.qualification,results,metrics,resources:{elapsedMs,rssStartBytes:rssStart,rssEndBytes:process.memoryUsage().rss,node:process.version}}));
