// Public-source numerical fact transcriptions, not raw documents or advice.
import {casePin} from '../pinned-investigation.js';
import {sealReviewedDraft,selectedSpan} from '../reviewed-draft.js';
import {compileReviewedExpression} from '../reviewed-expression.js';
import {FACETS} from '../semantic-investigation.js';
import {sealInvestigationVersion} from '../investigation-revision.js';
import {exportEvidenceRevision,openEvidenceRevision} from '../evidence-revision-transaction.js';
import {prepareInvestigationLesson,assessInvestigationLesson} from '../investigation-learner.js';
import {reviewSpecialistContract} from '../specialist-review-bundle.js';
const type=(scope,kind='ratio',unit='one')=>({kind,unit,scope,dimension:[0,0,0]});
const bind=(id,sourceId,token,t)=>({id,sourceId,token,type:t});
const card=(id,lineage,text,url,locator)=>({id,lineage,text,url,locator,scope:'NORMALIZED_NUMERIC_FACT_CARD_NOT_RAW_DOCUMENT'});
const general={
 domain:'general_research',question:'Did the population grow by more than the student threshold from 2010 to 2020?',
 sources:[
 card('resident','census_decennial','Resident population; 2010: 308745538; 2020: 331449281;','https://www.census.gov/newsroom/press-releases/2021/2020-census-apportionment-results.html','2021-04-26 release, resident population'),
 card('apportionment','census_decennial','Apportionment population; 2010: 309183463; 2020: 331108434;','https://www.census.gov/newsroom/press-releases/2023/2020-census-apportionment-brief.html','2023 release, apportionment scope'),
 card('rule','student_assumption','Resident threshold: 7.2%; apportionment threshold: 7.20%;',null,'Hypothetical student threshold, not Census policy')],
 bindings:[bind('r10','resident','308745538',type('resident','count','persons')),bind('r20','resident','331449281',type('resident','count','persons')),bind('a10','apportionment','309183463',type('apportionment','count','persons')),bind('a20','apportionment','331108434',type('apportionment','count','persons')),bind('rt','rule','7.2%',type('resident')),bind('at','rule','7.20%',type('apportionment'))],
 candidates:[{id:'resident_view',meaning:'Resident population definition',expression:'([r20]-[r10])/[r10]>[rt]',facet:'definition',refs:['r10','r20','rt']},{id:'apportionment_view',meaning:'Apportionment population definition',expression:'([a20]-[a10])/[a10]>[at]',facet:'definition',refs:['a10','a20','at']}],
 withdrawal:'apportionment',expected:['CONDITIONALLY_SATISFIED','CONDITIONALLY_REFUTED']
};
const medical={
 domain:'medical_research',question:'Do both reported intervals exclude the neutral value in the below-neutral direction?',
 sources:[
 card('overall','recovery_trial_nct04381936','Final report; overall adjusted rate ratio: 0.83; confidence interval lower: 0.75; upper: 0.93;','https://pubmed.ncbi.nlm.nih.gov/32678530/','2021 final publication, results abstract, randomized hospitalized population'),
 card('subgroup','recovery_trial_nct04381936','Preliminary report; no respiratory support subgroup; adjusted rate ratio: 1.19; confidence interval lower: 0.91; upper: 1.55;','https://pmc.ncbi.nlm.nih.gov/articles/PMC7383595/','2020 preliminary report, subgroup results'),
 card('neutral','method_assumption','Overall ratio neutral: 1; subgroup ratio neutral: 1.0;',null,'Arithmetic neutral value, not treatment rule')],
 bindings:[bind('ou','overall','0.93',type('overall')),bind('sl','subgroup','0.91',type('subgroup')),bind('su','subgroup','1.55',type('subgroup')),bind('on','neutral','1',type('overall')),bind('sn','neutral','1.0',type('subgroup'))],
 candidates:[{id:'overall_view',meaning:'Overall reported adjusted interval is below the neutral value',expression:'[ou]<[on]',facet:'population',refs:['ou','on']},{id:'subgroup_view',meaning:'No respiratory support subgroup reported interval is below the neutral value',expression:'[su]<[sn]',facet:'population',refs:['su','sn']}],
 withdrawal:'subgroup',expected:['CONDITIONALLY_SATISFIED','CONDITIONALLY_REFUTED']
};

// Public documents are normalized numerical transcriptions; no publisher authentication
// or full-document extraction is inferred. "Revised" changes the question's metric
// or observation condition, not the issuer's historical filings.
const finance=(revised=false)=>({
 domain:'finance',question:'Did the reported financial performance increase from FY2023 to FY2024?',
 sources:[
 card('sales','apple_issuer','FY2025 Form 10-K comparative figures, USD million; FY2023 net sales: 383285; FY2024 net sales: 391035;','https://www.sec.gov/Archives/edgar/data/320193/000032019325000079/aapl-20250927.htm','Consolidated statements of operations, FY2023 and FY2024 comparative columns'),
 card('income','apple_issuer','FY2024 Form 10-K, USD million; FY2023 operating income: 114301; FY2024 operating income: 123216; FY2023 net income: 96995; FY2024 net income: 93736;','https://www.sec.gov/Archives/edgar/data/320193/000032019324000123/aapl-20240928.htm','Consolidated statements of operations, printed page 29')],
 bindings:[bind('s23','sales','383285',type('apple_net_sales','currency_amount','USD_million')),bind('s24','sales','391035',type('apple_net_sales','currency_amount','USD_million')),bind('i23','income',revised?'96995':'114301',type(revised?'apple_net_income':'apple_operating_income','currency_amount','USD_million')),bind('i24','income',revised?'93736':'123216',type(revised?'apple_net_income':'apple_operating_income','currency_amount','USD_million'))],
 candidates:[{id:'sales_view',meaning:'Reported consolidated net sales increased',expression:'[s24]>[s23]',facet:'definition',refs:['s23','s24']},{id:'income_view',meaning:revised?'Reported consolidated net income increased':'Reported consolidated operating income increased',expression:'[i24]>[i23]',facet:'definition',refs:['i23','i24']}],
 withdrawal:'income',expected:['CONDITIONALLY_SATISFIED',revised?'CONDITIONALLY_REFUTED':'CONDITIONALLY_SATISFIED'],
 title:'Apple historical financial reporting',change:'Change income definition from operating income to net income; no restatement of issuer data.'
});
const engineering=(revised=false)=>({
 domain:'engineering',question:'Did US utility-scale battery power capacity additions in calendar 2024 exceed the hypothetical 12 GW threshold?',
 sources:[
 card('planned','eia_generator_inventory','January 2024 article: planned full-year battery additions: 15 GW;','https://www.eia.gov/todayinenergy/detail.php?id=61202','2024-01-09 Today in Energy; planned additions'),
 card('observed','eia_generator_inventory','March 2025 article: reported new battery storage capacity in 2024: 10.4 GW;','https://www.eia.gov/todayinenergy/detail.php?id=64705','2025-03-12 Today in Energy; reported calendar 2024 additions, not energy capacity or accredited firm capacity'),
 card('threshold','analyst_assumption','Hypothetical comparison threshold: 12 GW; ',null,'Analyst assumption, not a standard or certification requirement')],
 bindings:[bind('plan','planned','15',type('us_battery_2024','capacity','GW')),...(revised?[bind('observ','observed','10.4',type('us_battery_2024','capacity','GW'))]:[]),bind('limit','threshold','12',type('us_battery_2024','capacity','GW'))],
 candidates:[{id:'plan_view',meaning:'Conditional full-year plan exceeds threshold',expression:'[plan]>[limit]',facet:'condition',refs:['plan','limit']},{id:'observed_view',meaning:revised?'Reported full-year additions exceed threshold':'Planning proxy exceeds threshold (not yet observed)',expression:revised?'[observ]>[limit]':'[plan]>[limit]',facet:'condition',refs:revised?['observ','limit']:['plan','limit']}],
 withdrawal:'observed',expected:['CONDITIONALLY_SATISFIED',revised?'CONDITIONALLY_REFUTED':'CONDITIONALLY_SATISFIED'],
 title:'US utility-scale battery additions',change:'Replace planning proxy with later preliminary reported additions; GW power, not GWh energy.'
});
function specFor(domain,revised=false){
 if(domain==='finance')return finance(revised);
 if(domain==='engineering')return engineering(revised);
 if(domain==='general_research')return {...general,title:'US population scope',change:'Review resident versus apportionment definitions.'};
 if(domain==='medical_research')return {...medical,title:'Historical randomized-trial literature',change:'Review overall versus subgroup reported intervals; no clinical guidance.'};
 throw Error('PUBLIC_JOURNEY_DOMAIN');
}
export async function guidedPublicResearchCase(domain,revised=false){
 const spec=specFor(domain,revised),sources=spec.sources.map(({id,lineage,text})=>({id,lineage,text})),bindings=spec.bindings.map(({id,sourceId,token,type})=>({id,sourceId,type,...span(sources.find(s=>s.id===sourceId),token)}));
 const draft={version:1,question:spec.question,sources,bindings},{contractText,pin}=await sealReviewedDraft(JSON.stringify(draft)),proposals=[],candidates=[];
 for(const c of spec.candidates){
  const compiled=await compileReviewedExpression(contractText,pin,c.expression);proposals.push({id:c.id,proposalText:compiled.proposalText});
  const generatedFacets={definition:{statement:c.meaning,references:c.refs.map(id=>({kind:'binding',id}))},[c.facet]:{statement:c.meaning,references:c.refs.map(id=>({kind:'binding',id}))}};
  candidates.push({id:c.id,meaning:c.meaning,binding:c.refs[0],formula:c.expression,generatedFacets});
 }
 return {domain,revised,draft,contractText,pin,proposals,candidates,title:spec.title,change:spec.change,expected:spec.expected,sourceManifest:spec.sources.map(({id,url,locator,text})=>({id,url,locator,text})),qualification:'Public historical numeric transcriptions; not full documents or independently qualified review. Predefined selections, no investment, engineering or clinical authority.'};
}

function span(source,token){
 // Match complete number tokens, not prefixes of other decimal values.
 const escaped=token.split('.').join('\\.');
 const matches=[...source.text.matchAll(new RegExp('(?<![0-9.])'+escaped+'(?![0-9.%])','g'))];
 if(matches.length!==1)throw Error('PUBLIC_JOURNEY_SPAN');
 return {start:matches[0].index,end:matches[0].index+token.length};
}
async function create(spec,previousDigest=null){
 const sources=spec.sources.map(({id,lineage,text})=>({id,lineage,text}));
 const bindings=spec.bindings.map(({id,sourceId,token,type})=>({id,sourceId,type,...span(sources.find(s=>s.id===sourceId),token)}));
 const {contractText,pin}=await sealReviewedDraft(JSON.stringify({version:1,question:spec.question,sources,bindings}));
 const proposals=[],candidates=[];
 for(const c of spec.candidates){
  const compiled=await compileReviewedExpression(contractText,pin,c.expression);proposals.push({id:c.id,proposalText:compiled.proposalText});
  const facets=Object.fromEntries(FACETS.map(k=>[k,null]));facets[c.facet]={statement:c.meaning,references:c.refs.map(id=>({kind:'binding',id}))};candidates.push({id:c.id,meaning:c.meaning,facets});
 }
 const batchText=JSON.stringify({version:1,contractDigest:pin,proposals}),annotationText=JSON.stringify({version:1,contractDigest:pin,batchDigest:await casePin(batchText),candidates});
 return sealInvestigationVersion({previousDigest,contractText,contractPin:pin,batchText,annotationText,annotationPin:await casePin(annotationText)});
}
export async function publicResearchVersion(domain,revised=false,previousDigest=null){
 if(typeof revised!=='boolean'||!(previousDigest===null||typeof previousDigest==='string'))throw Error('PUBLIC_JOURNEY_VERSION');
 return create(specFor(domain,revised),previousDigest);
}
export async function runPublicResearchJourney(domain){
 const spec=specFor(domain,['finance','engineering'].includes(domain));
 const initial=await create(spec),wire=JSON.parse(initial.versionText),contract=JSON.parse(wire.contractText);
 const reviewText=JSON.stringify({version:1,domain,objective:spec.question,contractPin:wire.contractPin,asOf:'2026-11-29T00:00:00.000Z',maxAgeDays:365,reviews:contract.sources.map(s=>({sourceId:s.id,review:{sourceDigest:s.digest}}))});
 const sourceReview=await reviewSpecialistContract({contractText:wire.contractText,contractPin:wire.contractPin,reviewText,reviewPin:await casePin(reviewText)});
 const operations=[{kind:'withdraw',sourceId:spec.withdrawal,previousDigest:contract.sources.find(s=>s.id===spec.withdrawal).digest}];
 const planText=JSON.stringify({version:1,parentDigest:initial.digest,operations}),planPin=await casePin(planText),exported=await exportEvidenceRevision(initial.versionText,initial.digest,planText,planPin),child=exported.revision.child;
 const reopened=await openEvidenceRevision(exported.bundleText,exported.snapshotPin,initial.digest,planPin,child.digest);
 const id=spec.candidates[1].id,lesson=await prepareInvestigationLesson(child.versionText,child.digest,id),feedback=await assessInvestigationLesson(child.versionText,child.digest,id,lesson.lessonPin,'unresolved');
 return {schema:'sutra-public-research-journey/v1',domain,sourceManifest:spec.sources,expected:spec.expected,initial,child,sourceReview,portableReplayMatched:reopened.exported.snapshotPin===exported.snapshotPin,feedback,clinicalAuthority:'NONE',professionalAuthority:'NONE',decisionAuthority:'NONE',qualification:'Normalized numerical transcriptions only; source authenticity and specialist qualification not verified. Historical trial data are research-method examples, not clinical guidance. Scope alternatives are not independent evidence.'};
}
