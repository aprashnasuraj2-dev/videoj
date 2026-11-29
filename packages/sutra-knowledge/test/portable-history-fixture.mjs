import {livingFixture} from '../examples/living-investigation.mjs';
import {casePin} from '../pinned-investigation.js';
import {sealInvestigationVersion} from '../investigation-revision.js';
import {sealPortableHistoryLines} from '../portable-history-lines.js';
export async function largeHistoryFixture(count=32){
 const base=await livingFixture(),template=JSON.parse(base.versionText),versions=[];let previousDigest=null;
 for(let i=0;i<count;i++){
  const c=JSON.parse(template.contractText),context=c.sources.find(s=>s.id==='context');context.text='Context '+i+': '+('bounded source text '.repeat(280));context.digest=await casePin(context.text);const contractText=JSON.stringify(c),contractPin=await casePin(contractText),batch=JSON.parse(template.batchText);batch.contractDigest=contractPin;for(const p of batch.proposals){const proposal=JSON.parse(p.proposalText);proposal.contractDigest=contractPin;p.proposalText=JSON.stringify(proposal);}const batchText=JSON.stringify(batch),ann=JSON.parse(template.annotationText);ann.contractDigest=contractPin;ann.batchDigest=await casePin(batchText);const annotationText=JSON.stringify(ann),v=await sealInvestigationVersion({previousDigest,contractText,contractPin,batchText,annotationText,annotationPin:await casePin(annotationText)});versions.push({digest:v.digest,versionText:v.versionText});previousDigest=v.digest;
 }
 return sealPortableHistoryLines({versions,branches:[{name:'main',head:previousDigest}]});
}
