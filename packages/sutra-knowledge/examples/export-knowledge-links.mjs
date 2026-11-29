import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {microsoftCashFlowExample,CASH_FLOW_SOURCES} from '../microsoft-cashflow.js';
import {guidedLivingCase} from './guided-living-case.js';
import {casePin} from '../pinned-investigation.js';
import {admitKnowledgeLinkText} from '../knowledge-link.js';

const out=process.argv[2];
if(!out)throw Error('OUTPUT_DIRECTORY_REQUIRED');
const root=resolve(out),knowledge=resolve(root,'knowledge'),well=resolve(root,'.well-known');
await mkdir(knowledge,{recursive:true});await mkdir(well,{recursive:true});
const write=async(name,value,dir=knowledge)=>{const text=JSON.stringify(value);await writeFile(resolve(dir,name),text);return {text,digest:await casePin(text)};};
const links=[];

const finance=await microsoftCashFlowExample(),financeCase=JSON.parse(finance.caseText),financeSources=[];
for(const source of financeCase.sources){
 const meta=CASH_FLOW_SOURCES.find(x=>x.id===source.id);if(!meta)throw Error('FINANCE_SOURCE_METADATA');
 const artifact=await write('cash-flow-'+source.id+'.source.json',{
  profile:'sutra-source-snapshot/v1',id:source.id,version:source.version,lineage:source.lineage,
  normalizedDigest:source.digest,origin:meta.url,
  qualification:'Exact local snapshot metadata for manually normalized historical values. The normalized digest is not the digest of the original SEC HTML and does not establish issuer authenticity.'
 });
 financeSources.push({id:source.id,url:'./cash-flow-'+source.id+'.source.json',digest:artifact.digest,scope:'Microsoft consolidated FY2025/FY2026 cash-flow statements, USD million',meaning:'net cash from operations and cash additions to property and equipment',lineage:source.lineage});
}
const financeInvestigation=await write('cash-flow.investigation.json',{
 profile:'sutra-portable-investigation/v1',kind:'aligned-investigation',caseText:finance.caseText,caseDigest:finance.pin,
 events:finance.full,qualification:finance.qualification
});
const financeLink={profile:'sutra-knowledge-link/v1',id:'microsoft_cashflow_fy25_fy26',title:'Microsoft cash-flow proxy: operating cash versus capital additions',
 investigation:{url:'./cash-flow.investigation.json',digest:financeInvestigation.digest},
 claim:{id:'cashflow_proxy_nondecreasing',label:'The declared operating-cash-minus-cash-PPE proxy did not decrease from FY2025 to FY2026',status:'conditional'},
 dependsOn:financeSources,
 unresolved:[
  {id:'proxy_definition',label:'The selected proxy is not a standardized GAAP free-cash-flow measure and may not match another analyst’s intended definition.',kind:'semantic'},
  {id:'source_authenticity',label:'Normalized local extracts are digest-bound, but original filing authenticity is not established by the local digest.',kind:'evidence'}
 ],
 operations:['replay','challenge','fork','propose_revision']};
admitKnowledgeLinkText(JSON.stringify(financeLink));await write('cash-flow.knowledge.json',financeLink);
links.push({id:financeLink.id,title:financeLink.title,href:'/knowledge/cash-flow.knowledge.json',domain:'finance'});

const engineering=await guidedLivingCase('engineering',false),engSources=[];
for(const source of engineering.draft.sources){
 const artifact=await write('route-resilience-'+source.id+'.source.json',{
  profile:'sutra-source-snapshot/v1',id:source.id,lineage:source.lineage,text:source.text,
  qualification:'Synthetic worked-example evidence only; no physical network measurement or independent source review.'
 });
 engSources.push({id:source.id,url:'./route-resilience-'+source.id+'.source.json',digest:artifact.digest,scope:'Synthetic peak-demand resilience scenario',meaning:source.id==='load_report'?'nominal capacity and peak demand':'surviving capacity after shared-route failure',lineage:source.lineage});
}
const engInvestigation=await write('route-resilience.investigation.json',{
 profile:'sutra-portable-investigation/v1',kind:'reviewed-semantic-investigation',contractText:engineering.contractText,contractDigest:engineering.pin,
 proposals:engineering.proposals,candidates:engineering.candidates,qualification:engineering.qualification
});
const engLink={profile:'sutra-knowledge-link/v1',id:'route_resilience_peak_failure',title:'Shared-route resilience under peak demand',
 investigation:{url:'./route-resilience.investigation.json',digest:engInvestigation.digest},
 claim:{id:'failure_capacity',label:'Surviving capacity exceeds peak demand after a shared-route failure',status:'conditional'},
 dependsOn:engSources,
 unresolved:[{id:'synthetic_measurement',label:'The capacities are synthetic worked-example values and are not empirical measurements of a deployed network.',kind:'evidence'}],
 operations:['replay','challenge','fork','propose_revision']};
admitKnowledgeLinkText(JSON.stringify(engLink));await write('route-resilience.knowledge.json',engLink);
links.push({id:engLink.id,title:engLink.title,href:'/knowledge/route-resilience.knowledge.json',domain:'engineering'});

await writeFile(resolve(well,'sutra-knowledge.json'),JSON.stringify({profile:'sutra-knowledge-index/v1',links}));
console.log(JSON.stringify({profile:'sutra-knowledge-build/v1',links:links.map(x=>x.id),output:root}));
