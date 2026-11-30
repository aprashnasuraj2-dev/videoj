// Objective-driven specialist execution over the existing provider-neutral council
// scheduler. The host composes and selects approved routes; models only emit
// bounded structured artifacts. Challenge precedes synthesis and no artifact
// can grant decision, credential, transport, tool or disclosure authority.
import {parseUniqueJson} from '../sutra-consent/strict-json.js';
import {prepareCouncil,runCouncilRounds,councilFail,councilText,denseCouncilArray,councilClosed} from './council-scheduler.js';
import {composeSpecialistTeam,selectSpecialistRoutes} from './specialist-composer.js';

const REF=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/;
const SHARE='reviewed-specialist-artifacts';
const fail=code=>{const e=new Error('Specialist council stopped ('+code+').');e.code=code;throw e;};
const exactArray=(a,expected)=>denseCouncilArray(a)&&a.length===expected.length&&a.every((v,i)=>v===expected[i]);
function refs(value,allowed){
 if(!denseCouncilArray(value)||value.length>32||new Set(value).size!==value.length||value.some(x=>typeof x!=='string'||!REF.test(x)||!allowed.has(x)))fail('ARTIFACT_REFS');
 return Object.freeze([...value]);
}
function admitArtifact(text,{taskId,agentId,kind,allowedClaims,challengeRefs}){
 let x;try{x=parseUniqueJson(text,{maxChars:4096,maxDepth:8});}catch{fail('ARTIFACT_JSON');}
 if(!councilClosed(x,['version','taskId','agentId','kind','summary','claimRefs','challengeRefs','decisionAuthority'])||
  x.version!==1||x.taskId!==taskId||x.agentId!==agentId||x.kind!==kind||x.decisionAuthority!=='NONE'||!councilText(x.summary,2400))fail('ARTIFACT');
 const claimRefs=refs(x.claimRefs,allowedClaims);
 if(!denseCouncilArray(x.challengeRefs)||x.challengeRefs.length>32||new Set(x.challengeRefs).size!==x.challengeRefs.length||x.challengeRefs.some(v=>typeof v!=='string'||!REF.test(v)))fail('ARTIFACT_REFS');
 if(challengeRefs!==undefined&&!exactArray(x.challengeRefs,challengeRefs))fail('ARTIFACT_CHALLENGE');
 return Object.freeze({version:1,taskId,agentId,kind,summary:x.summary,claimRefs,challengeRefs:Object.freeze([...x.challengeRefs]),decisionAuthority:'NONE'});
}
const publicArtifact=x=>Object.freeze({taskId:x.taskId,agentId:x.agentId,kind:x.kind,summary:x.summary,claimRefs:x.claimRefs,challengeRefs:x.challengeRefs,decisionAuthority:'NONE'});
async function phase({routes,workspace,objective,requirements,evidenceRefs,prior,kind,taskFor,challengeRefs,maxOutputTokens,timeoutMs,signal,assertCurrent,onActivity}){
 const config=prepareCouncil({routes,workspace,shareScope:SHARE,maxRounds:1,maxOutputTokens,timeoutMs,signal,maxParticipants:6,assertCurrent});
 const allowedClaims=new Set(evidenceRefs),expectedByAgent=new Map(routes.map(r=>[r.id,taskFor(r.id)]));
 const result=await runCouncilRounds(config,{
  operation:(route)=>Object.freeze({
   kind:'specialist-'+kind+'-v1',objective,requirements:[...requirements],agentId:route.id,role:route.role,
   taskId:expectedByAgent.get(route.id),evidenceRefs:[...evidenceRefs],priorArtifacts:prior.map(publicArtifact),
   instruction:'Return only JSON {version:1,taskId,agentId,kind,summary,claimRefs,challengeRefs,decisionAuthority:"NONE"}. Use only supplied evidenceRefs and prior artifacts. Do not request or infer credentials, routes, tools, URLs, permissions or authority.'
  }),
  admit:(text,route)=>{
   const artifact=admitArtifact(text,{taskId:expectedByAgent.get(route.id),agentId:route.id,kind,allowedClaims,challengeRefs});
   return JSON.stringify(artifact);
  },
  verify:candidate=>admitArtifact(candidate,{taskId:JSON.parse(candidate).taskId,agentId:JSON.parse(candidate).agentId,kind,allowedClaims,challengeRefs}),
  feedbackRow:()=>Object.freeze({status:'STRUCTURED_ARTIFACT_ONLY'}),
  onActivity
 });
 const rows=result.rounds[0]?.agents??[];
 if(rows.length!==routes.length||rows.some(x=>x.status!=='PROPOSED')||result.artifacts.length!==routes.length)fail('SPECIALIST_INCOMPLETE');
 config.assertPublication();
 return Object.freeze(result.artifacts.map(publicArtifact));
}
export async function runComposedSpecialistCouncil({objective,requirements,roster,routes,workspace,evidenceRefs=[],maxParticipants=6,maxOutputTokens=256,timeoutMs=15000,signal,assertCurrent=()=>{},onActivity}={}){
 if(!denseCouncilArray(evidenceRefs)||evidenceRefs.length>32||new Set(evidenceRefs).size!==evidenceRefs.length||evidenceRefs.some(x=>typeof x!=='string'||!REF.test(x))||typeof assertCurrent!=='function'||onActivity!==undefined&&typeof onActivity!=='function')fail('CONFIG');
 const plan=composeSpecialistTeam({objective,requirements,maxParticipants,roster}),selected=selectSpecialistRoutes(plan,routes);
 if(selected.some(r=>r.shareScope!==SHARE))fail('ROUTE_SCOPE');
 const analysisTasks=plan.tasks.filter(t=>t.kind==='specialist_analysis'),analysisIds=analysisTasks.map(t=>t.id).sort();
 const analysis=await phase({
  routes:selected,workspace,objective,requirements:plan.requirements,evidenceRefs,prior:Object.freeze([]),kind:'analysis',
  taskFor:id=>'analysis_'+id,maxOutputTokens,timeoutMs,signal,assertCurrent,onActivity
 });
 const challengeTask=plan.tasks.find(t=>t.kind==='specialist_challenge'),challengeRoute=selected.find(r=>r.id===challengeTask.agentId);
 const challenge=(await phase({
  routes:Object.freeze([challengeRoute]),workspace,objective,requirements:plan.requirements,evidenceRefs,prior:analysis,kind:'challenge',
  taskFor:()=>challengeTask.id,challengeRefs:analysisIds,maxOutputTokens,timeoutMs,signal,assertCurrent,onActivity
 }))[0];
 const synthesisTask=plan.tasks.find(t=>t.kind==='specialist_synthesis'),synthesisRoute=selected.find(r=>r.id===synthesisTask.agentId);
 const synthesis=(await phase({
  routes:Object.freeze([synthesisRoute]),workspace,objective,requirements:plan.requirements,evidenceRefs,prior:Object.freeze([...analysis,challenge]),kind:'synthesis',
  taskFor:()=>synthesisTask.id,challengeRefs:Object.freeze(['challenge']),maxOutputTokens,timeoutMs,signal,assertCurrent,onActivity
 }))[0];
 return Object.freeze({
  schema:'sutra-composed-specialist-council/v1',plan,analysis,challenge,synthesis,decisionAuthority:'NONE',
  qualification:'Host-owned composition selected already-approved routes. Structured specialist artifacts are untrusted review material; challenge and synthesis grant no factual, semantic, tool, credential, disclosure, transport or decision authority.'
 });
}
