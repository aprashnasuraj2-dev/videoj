// Bounded natural-language-to-program benchmark. Gold outcomes are inspected
// only after candidate construction and evaluation; reviewed alias maps are
// explicit inputs and are NOT an autonomous extraction benchmark.
import {readFile} from 'node:fs/promises';
import {casePin} from '../pinned-investigation.js';
import {sealReviewedDraft} from '../reviewed-draft.js';
import {previewSemanticQuestion,compileSemanticCandidate} from '../semantic-question-engine.js';
import {pairedBenchmark} from './paired-benchmark.mjs';
const money={kind:'currency_amount',unit:'USD_million',scope:'apple_consolidated_fiscal_years',dimension:[0,0,0]};
const capacity={kind:'capacity',unit:'GW',scope:'us_utility_battery_additions_2024',dimension:[0,0,0]};
export async function specialistNaturalLanguageCases(){
 const eia=JSON.parse(await readFile(new URL('./eia-capacity-2024-v1.json',import.meta.url),'utf8'));
 for(const s of eia.sources)if(await casePin(s.excerpt)!==s.excerptDigest)throw Error('EIA_EXTRACT_PIN');
 if(await casePin(eia.analystThreshold.text)!==eia.analystThreshold.digest)throw Error('EIA_THRESHOLD_PIN');
 return [
 {id:'apple-fy24-performance',group:'apple-annual-reports',domain:'finance',question:'Is current performance greater than previous performance?',sources:[
 {id:'fy23',lineage:'apple_issuer',text:'FY2023 total net sales: 383285 USD million; net income: 96995 USD million.',url:'https://www.sec.gov/Archives/edgar/data/320193/000032019323000106/aapl-20230930.htm'},
 {id:'fy24',lineage:'apple_issuer',text:'FY2024 total net sales: 391035 USD million; net income: 93736 USD million.',url:'https://www.sec.gov/Archives/edgar/data/320193/000032019324000123/aapl-20240928.htm'}],
 bindings:[['sales23','fy23','383285',{...money,scope:'apple_net_sales'}],['sales24','fy24','391035',{...money,scope:'apple_net_sales'}],['income23','fy23','96995',{...money,scope:'apple_net_income'}],['income24','fy24','93736',{...money,scope:'apple_net_income'}]],
 aliases:[{alias:'current performance',bindingIds:['sales24','income24']},{alias:'previous performance',bindingIds:['sales23','income23']}],
 expected:'ABSTAIN',qualification:'Normalized fact transcriptions from two issuer filings, not raw or complete documents. Fiscal 2024 and 2023 ended on different dates. Revenue and net income move in opposite directions; no investment recommendation.'},
 {id:'eia-storage-2024',group:'eia-battery-capacity',domain:'engineering',question:'Is capacity addition greater than threshold?',sources:[
 ...eia.sources.map((s,i)=>({id:'report'+i,lineage:'eia_publisher',text:s.excerpt,url:s.url})),
 {id:'threshold',lineage:'analyst_assumption',text:eia.analystThreshold.text,url:null}],
 bindings:[['forecast','report0','15',capacity],['reported','report1','10.4',capacity],['limit','threshold','12',capacity]],
 aliases:[{alias:'capacity addition',bindingIds:['forecast','reported']},{alias:'threshold',bindingIds:['limit']}],
 expected:'ABSTAIN',qualification:eia.qualification+' The threshold is hypothetical, not certification.'}
 ];
}
const yes='CONDITIONALLY_SATISFIED',no='CONDITIONALLY_REFUTED',decisive=s=>s===yes||s===no;
export async function evaluateNaturalLanguageCase(input){
 const {question,sources,bindings,aliases}=input;
 const clean=sources.map(({id,lineage,text})=>({id,lineage,text}));
 const rows=bindings.map(([id,sourceId,token,type])=>{const s=clean.find(x=>x.id===sourceId);const start=s?.text.indexOf(token)??-1;if(start<0||s.text.indexOf(token,start+token.length)!==-1)throw Error('BENCH_TOKEN');return {id,sourceId,start,end:start+token.length,type};});
 const {contractText,pin:contractPin}=await sealReviewedDraft(JSON.stringify({version:1,question,sources:clean,bindings:rows}));
 const catalogText=JSON.stringify({version:1,contractDigest:contractPin,aliases}),catalogPin=await casePin(catalogText);
 const config={contractText,contractPin,catalogText,catalogPin};
 const preview=await previewSemanticQuestion(config);
 const outcomes=[];
 for(const c of preview.candidates){if(c.status!=='KERNEL_READY'){outcomes.push({id:c.id,status:'UNRESOLVED'});continue;}
  try{const result=await compileSemanticCandidate(config,c.id,preview.previewPin);outcomes.push({id:c.id,status:result.compiled.target.status,expression:c.expression});}
  catch{outcomes.push({id:c.id,status:'UNRESOLVED'});}
 }
 const first=outcomes[0]?.status;
 const full=outcomes.length&&outcomes.every(o=>decisive(o.status)&&o.status===first)?first:'ABSTAIN';
 return {previewPin:preview.previewPin,contractPin,candidateCount:outcomes.length,outcomes,full,baseline:decisive(first)?first:'ABSTAIN',decisionAuthority:'NONE'};
}
export async function runNaturalLanguageSpecialistPilot(){
 const cases=await specialistNaturalLanguageCases(),results=[];
 for(const c of cases){const {expected,...input}=c;const result=await evaluateNaturalLanguageCase(input);results.push({id:c.id,group:c.group,domain:c.domain,expected,qualification:c.qualification,...result});}
 const score=(value,expected)=>value===expected?'correct':value==='ABSTAIN'?'abstain':expected==='ABSTAIN'?'unsupported_decisive':'wrong';
 return {schema:'sutra-specialist-nl-pilot/v1',split:'PUBLIC_DEVELOPMENT_DEMONSTRATION',results,paired:pairedBenchmark(results.map(r=>({id:r.id,group:r.group,full:score(r.full,r.expected),baseline:score(r.baseline,r.expected)}))),qualification:'Two public examples, aliases manually supplied, no independent expert annotation or generalization claim. The full arm is enumerate-all offline, not the full live SUTRA architecture.'};
}
