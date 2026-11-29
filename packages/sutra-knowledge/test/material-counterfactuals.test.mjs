// Frozen synthetic semantic-contrast regressions: candidate meanings and
// physical assumptions remain unverified. Each expected witness is declared
// independently of the SUTRA engine; Python also reconstructs exact worlds.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {casePin} from '../pinned-investigation.js';
import {sealReviewedDraft} from '../reviewed-draft.js';
import {compileReviewedExpression} from '../reviewed-expression.js';
import {sealInvestigationVersion} from '../investigation-revision.js';
import {FACETS} from '../semantic-investigation.js';
import {searchSemanticCounterfactualChunk,mergeSemanticCounterfactualChunks} from '../streaming-counterfactual-search.js';
import {exportStreamingReviewEvidence} from '../streaming-review-evidence.js';

const ratio={kind:'ratio',unit:'one',scope:'declared_synthetic',dimension:[0,0,0]};
const metre={kind:'length',unit:'m',scope:'declared_synthetic',dimension:[1,0,0]};
const centimetre={...metre,unit:'cm'};
const cases=[
 {id:'year',facet:'time',values:{revenue:'100',current:'50',prior:'50',limit:'40'},a:'[revenue]-[current]>[limit]',b:'[revenue]-[prior]>[limit]',axis:'current',axisValues:['50/1','70/1'],witness:1,left:'constraint_refuted',right:'constraint_satisfied'},
 {id:'sign',facet:'definition',values:{signed:'3',magnitude:'3',zero:'0'},a:'[signed]>[zero]',b:'[magnitude]>[zero]',axis:'signed',axisValues:['3/1','-3/1'],witness:1,left:'constraint_refuted',right:'constraint_satisfied'},
 {id:'denominator',facet:'method',values:{numerator:'6',current:'10',alternative:'10',threshold:'0.5'},a:'[numerator]/[current]>[threshold]',b:'[numerator]/[alternative]>[threshold]',axis:'current',axisValues:['10/1','0/1','12/1'],witness:2,left:'constraint_refuted',right:'constraint_satisfied',unresolved:1},
 {id:'population',facet:'population',values:{subgroup:'0.6',whole:'0.6',threshold:'0.5'},a:'[subgroup]>[threshold]',b:'[whole]>[threshold]',axis:'subgroup',axisValues:['3/5','2/5'],witness:1,left:'constraint_refuted',right:'constraint_satisfied'},
 {id:'aggregation',facet:'method',values:{first:'2',second:'2',reported:'4',limit:'3'},a:'[first]+[second]>[limit]',b:'[reported]>[limit]',axis:'second',axisValues:['2/1','0/1'],witness:1,left:'constraint_refuted',right:'constraint_satisfied'},
 {id:'unit',facet:'measurement',values:{direct_m:'2',normalized_m:'2',threshold_m:'1',raw_cm:'200'},types:{direct_m:metre,normalized_m:metre,threshold_m:metre,raw_cm:centimetre},a:'[direct_m]>[threshold_m]',b:'[normalized_m]>[threshold_m]',invalid:'[raw_cm]>[threshold_m]',axis:'normalized_m',axisValues:['2/1','1/2'],witness:1,left:'constraint_satisfied',right:'constraint_refuted'},
 {id:'causal_assumption',facet:'causality',values:{treated:'4',control:'2',counterfactual:'2',limit:'1'},a:'[treated]-[control]>[limit]',b:'[treated]-[counterfactual]>[limit]',axis:'counterfactual',axisValues:['2/1','4/1'],witness:1,left:'constraint_satisfied',right:'constraint_refuted'}
];

async function fixture(c){
 let text='';const bindings=[];
 for(const [id,value] of Object.entries(c.values)){
  text+=id+': ';const start=text.length;text+=value;
  bindings.push({id,sourceId:'record',start,end:text.length,type:c.types?.[id]??ratio});text+='; ';
 }
 const question='Does the declared '+c.id+' interpretation exceed the threshold?';
 const {contractText,pin}=await sealReviewedDraft(JSON.stringify({version:1,question,sources:[{id:'record',lineage:'synthetic',text}],bindings}));
 const forms={a:c.a,b:c.b,...(c.invalid?{invalid:c.invalid}:{})};
 const proposals=[],candidates=[];
 for(const [id,form] of Object.entries(forms)){
  const compiled=await compileReviewedExpression(contractText,pin,form);
  proposals.push({id,proposalText:compiled.proposalText});
  const facets=Object.fromEntries(FACETS.map(k=>[k,null]));
  facets[c.facet]={statement:'Caller-declared '+c.id+' alternative '+id+'; not independently validated.',references:[{kind:'binding',id:c.axis}]};
  candidates.push({id,meaning:'Declared candidate '+id,facets});
 }
 const batchText=JSON.stringify({version:1,contractDigest:pin,proposals});
 const annotationText=JSON.stringify({version:1,contractDigest:pin,batchDigest:await casePin(batchText),candidates});
 return sealInvestigationVersion({contractText,contractPin:pin,batchText,annotationText,annotationPin:await casePin(annotationText)});
}

test('material year sign denominator population aggregation unit and causal probes independently replay',async()=>{
 const reports=[],reviewReports=[];
 for(const c of cases){
  const v=await fixture(c);
  const byId=new Map(v.report.investigation.candidates.map(x=>[x.id,x]));
  for(const id of ['a','b']){
   assert.equal(byId.get(id).computation.status,'CONDITIONALLY_SATISFIED',c.id);
   assert.equal(byId.get(id).meaningStatus,'PROPOSED_UNVERIFIED',c.id);
   assert.equal(byId.get(id).obligations.methodValidity,'UNRESOLVED',c.id);
  }
  if(c.invalid)assert.notEqual(byId.get('invalid').computation?.status,'CONDITIONALLY_SATISFIED',c.id);
  const domainText=JSON.stringify({version:1,versionDigest:v.digest,axes:[{bindingId:c.axis,values:c.axisValues}]}),domainPin=await casePin(domainText);
  const input={versionText:v.versionText,versionPin:v.digest,domainText,domainPin};
  const first=await searchSemanticCounterfactualChunk({...input,maxEvaluations:1});
  assert.equal(first.coverage.complete,false,c.id);assert.equal(first.witnesses.length,0,c.id);
  const second=await searchSemanticCounterfactualChunk({...input,cursor:1,maxEvaluations:c.axisValues.length-1});
  const merged=mergeSemanticCounterfactualChunks([first,second]);
  assert.equal(merged.coverage.complete,true,c.id);
  assert.deepEqual(merged.witnesses,[{left:'a',right:'b',index:c.witness,assignment:[{bindingId:c.axis,value:c.axisValues[c.witness]}],leftState:c.left,rightState:c.right}],c.id);
  assert.equal(merged.pairCoverage[0].unresolved,c.unresolved??0,c.id);
  assert.equal(merged.decisionAuthority,'NONE',c.id);
  assert.equal(await casePin(v.versionText),v.digest,c.id);
  const chunksText=JSON.stringify([first,second]),chunksPin=await casePin(chunksText);
  const envelope={schema:'sutra-streaming-review/v1',...input,chunksText,chunksPin};
  const wire=JSON.stringify(envelope);
  const streamPin=await casePin(wire);
  reports.push({wire,pin:streamPin,versionPin:v.digest,domainPin,chunksPin,expected:'VERIFIED'});
  const review=await exportStreamingReviewEvidence({streamText:wire,streamPin,versionPin:v.digest,domainPin,chunksPin});
  assert.equal(review.result.counts.witnessedPairs,1,c.id);
  assert.equal(review.result.counts.linkedWitnessPairs,1,c.id);
  assert.deepEqual(review.result.pairs[0].distinctions.map(d=>d.facet),[c.facet],c.id);
  assert.equal(review.result.humanElapsedReviewTime,'NOT_MEASURED');assert.equal(review.result.decisionAuthority,'NONE');
  reviewReports.push({id:c.id,wire:review.bundleText,pin:review.bundlePin,streamPin,versionPin:v.digest,domainPin,chunksPin,counts:review.result.counts,expected:'VERIFIED'});
  const altered=JSON.parse(review.bundleText);altered.result.counts.linkedWitnessPairs=0;
  const changed=JSON.stringify(altered);
  reviewReports.push({id:c.id,wire:changed,pin:await casePin(changed),streamPin,versionPin:v.digest,domainPin,chunksPin,expected:'REFUSED'});
  const bad=structuredClone(envelope),rows=JSON.parse(bad.chunksText);
  rows[1].witnesses[0].leftState=c.right;
  bad.chunksText=JSON.stringify(rows);bad.chunksPin=await casePin(bad.chunksText);
  const forged=JSON.stringify(bad);
  reports.push({wire:forged,pin:await casePin(forged),versionPin:v.digest,domainPin,chunksPin:bad.chunksPin,expected:'REFUSED'});
 }
 const python='import json,sys\nfrom verify_streaming_counterfactual import verify\nrows=json.load(sys.stdin)\nactual=[verify(x["wire"].encode(),x["pin"],x["versionPin"],x["domainPin"],x["chunksPin"])["status"] for x in rows]\nprint(json.dumps(actual))\nsys.exit(0 if actual==[x["expected"] for x in rows] else 1)';
 const p=spawnSync('python3',['-c',python],{cwd:fileURLToPath(new URL('../reference/',import.meta.url)),input:JSON.stringify(reports),encoding:'utf8',timeout:30000,maxBuffer:1048576});
 assert.equal(p.status,0,p.stderr||p.stdout||String(p.error));
 const reviewPython="import json,sys\\nfrom verify_streaming_review_evidence import verify\\nrows=json.load(sys.stdin)\\nactual=[verify(x[\"wire\"].encode(),x[\"pin\"],x[\"streamPin\"],x[\"versionPin\"],x[\"domainPin\"],x[\"chunksPin\"])[\"status\"] for x in rows]\\nprint(json.dumps(actual))\\nsys.exit(0 if actual==[x[\"expected\"] for x in rows] else 1)";
 const checked=spawnSync('python3',['-c',reviewPython],{cwd:fileURLToPath(new URL('../reference/',import.meta.url)),input:JSON.stringify(reviewReports),encoding:'utf8',timeout:30000,maxBuffer:1048576});
 assert.equal(checked.status,0,checked.stderr||checked.stdout||String(checked.error));
 console.log('SUTRA_MATERIAL_REVIEW_BENCHMARK '+JSON.stringify({schema:'sutra-material-review-benchmark/v1',cases:reviewReports.filter(x=>x.expected==='VERIFIED').map(({id,pin,streamPin,versionPin,counts})=>({id,pin,streamPin,versionPin,counts})),humanTime:'NOT_MEASURED',humanError:'NOT_MEASURED'}));
});
