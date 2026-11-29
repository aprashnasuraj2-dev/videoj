import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {casePin} from '../pinned-investigation.js';
import {admitKnowledgeLinkText} from '../knowledge-link.js';
import {PORTABLE_INVESTIGATION_PROFILE} from '../portable-knowledge-operation.js';
import {guidedPublicResearchCase,publicResearchVersion} from './public-research-journeys.mjs';

const out=process.argv[2];
if(!out)throw Error('OUTPUT_DIRECTORY_REQUIRED');
const root=resolve(out),knowledge=resolve(root,'knowledge'),well=resolve(root,'.well-known');
await mkdir(knowledge,{recursive:true});await mkdir(well,{recursive:true});
const write=async(name,value,dir=knowledge)=>{const text=JSON.stringify(value);await writeFile(resolve(dir,name),text);return {text,digest:await casePin(text)};};
const links=[];

const profiles={
 finance:{
  prefix:'cash-flow',
  id:'public_finance_metric_revision',
  claimId:'financial_performance',
  title:'Historical financial reporting: when “performance increased” depends on the metric',
  claim:'The supplied FY2023→FY2024 comparison is conditionally positive under the baseline selected metrics.',
  unresolved:[
   {id:'performance_definition',label:'“Financial performance” is ambiguous across net sales, operating income and net income; agreement under one selection is not semantic equivalence.',kind:'semantic'},
   {id:'source_authenticity',label:'Normalized source transcriptions are digest-bound locally; the local snapshot does not independently authenticate the issuer filing.',kind:'evidence'}
  ],
  scope:'Historical issuer FY2023/FY2024 reported values, USD million',
  revisionLabel:'Switch the reviewed income definition from operating income to net income.'
 },
 engineering:{
  prefix:'route-resilience',
  id:'public_engineering_observation_revision',
  claimId:'battery_additions_threshold',
  title:'Battery additions: planning proxy versus later reported observation',
  claim:'The supplied 2024 battery-addition comparison is conditionally above the 12 GW threshold under the baseline planning proxy.',
  unresolved:[
   {id:'plan_vs_observed',label:'A planned full-year addition and a later reported addition are different evidence states and must not be silently treated as the same observation.',kind:'method'},
   {id:'power_scope',label:'The comparison is GW power capacity, not GWh energy capacity or accredited firm capacity.',kind:'scope'}
  ],
  scope:'US utility-scale battery power-capacity additions, calendar 2024, GW',
  revisionLabel:'Replace the planning proxy with the later reported 2024 addition.'
 }
};

for(const domain of ['finance','engineering']){
 const p=profiles[domain],baseCase=await guidedPublicResearchCase(domain,false),revisedCase=await guidedPublicResearchCase(domain,true);
 const base=await publicResearchVersion(domain,false),child=await publicResearchVersion(domain,true,base.digest);
 const byId=new Map(baseCase.draft.sources.map(s=>[s.id,s])),dependencies=[];
 for(const source of baseCase.sourceManifest){
  const contractSource=byId.get(source.id);if(!contractSource)throw Error('KNOWLEDGE_SOURCE_'+source.id);
  const artifact=await write(p.prefix+'-'+source.id+'.source.json',{
   profile:'sutra-source-snapshot/v1',id:source.id,lineage:contractSource.lineage,text:source.text,origin:source.url,locator:source.locator,
   qualification:'Normalized historical numerical transcription used by the reviewed compiler. Digesting this local snapshot does not independently authenticate or reproduce the complete publisher document.'
  });
  dependencies.push({id:source.id,url:'./'+p.prefix+'-'+source.id+'.source.json',digest:artifact.digest,scope:p.scope,meaning:'Reviewed normalized facts from '+source.id, lineage:contractSource.lineage});
 }
 const sourceManifest=baseCase.sourceManifest.map(s=>({id:s.id,url:s.url,locator:s.locator}));
 const baselineArtifact=await write(p.prefix+'.investigation.json',{
  profile:PORTABLE_INVESTIGATION_PROFILE,domain,title:p.title,versionText:base.versionText,versionDigest:base.digest,
  sourceManifest,qualification:baseCase.qualification
 });
 const revisionArtifact=await write(p.prefix+'.revision.json',{
  profile:PORTABLE_INVESTIGATION_PROFILE,domain,title:p.title+' — candidate revision',versionText:child.versionText,versionDigest:child.digest,
  sourceManifest:revisedCase.sourceManifest.map(s=>({id:s.id,url:s.url,locator:s.locator})),change:revisedCase.change,qualification:revisedCase.qualification
 });
 const link={profile:'sutra-knowledge-link/v1',id:p.id,title:p.title,
  investigation:{url:'./'+p.prefix+'.investigation.json',digest:baselineArtifact.digest},
  revision:{url:'./'+p.prefix+'.revision.json',digest:revisionArtifact.digest,label:p.revisionLabel},
  claim:{id:p.claimId,label:p.claim,status:'conditional'},dependsOn:dependencies,unresolved:p.unresolved,
  operations:['replay','challenge','fork','propose_revision']};
 admitKnowledgeLinkText(JSON.stringify(link));await write(p.prefix+'.knowledge.json',link);
 links.push({id:link.id,title:link.title,href:'/knowledge/'+p.prefix+'.knowledge.json',domain});
}
await writeFile(resolve(well,'sutra-knowledge.json'),JSON.stringify({profile:'sutra-knowledge-index/v1',links}));
console.log(JSON.stringify({profile:'sutra-knowledge-build/v1',links:links.map(x=>x.id),output:root}));
