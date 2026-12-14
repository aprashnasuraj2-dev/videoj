const excerpt=(value,max=500)=>typeof value==='string'?(value.length>max?value.slice(0,max)+' …':value):'';
const cleanOrigin=value=>{try{const u=new URL(value);return u.origin;}catch{return null;}};
const entry=(id,kind,label,status,detail,extra={})=>Object.freeze({id,kind,label,status,detail,...extra});
const matchReceipt=(result,origin,network,endpoint)=>{const o=cleanOrigin(origin);return (result.peerReadReceipts??[]).find(r=>cleanOrigin(r.origin)===o&&(!network||r.name===network)&&(!endpoint||r.endpoint===endpoint))??null;};
const peerCompleted=(result,origin,network)=>{const o=cleanOrigin(origin);return (result.completedPeerInvocations??[]).some(r=>cleanOrigin(r.origin)===o&&(!network||r.name===network));};
export function createEvidenceLedger({question,answer,result,sourceReview,observedAt=Date.now()}={}){
 if(typeof question!=='string'||typeof answer!=='string'||!result||!Number.isSafeInteger(observedAt))throw Error('EVIDENCE_LEDGER_INPUT');
 const rows=[entry('user-input','user','User supplied the task','user-supplied',excerpt(question),{observedAt,executionOutcome:'submitted',authorizationBoundary:'user supplied directly'})];
 if(result.groundedDecision)rows.push(entry('deterministic-decision','deterministic','Exact local decision computation','computed',JSON.stringify(result.groundedDecision),{observedAt,executionOutcome:'completed',authorizationBoundary:'local deterministic tool only'}));
 if(result.workspaceMetadata)rows.push(entry('workspace-read','deterministic','Public workspace tool result','observed-execution',result.workspaceMetadata.network+' · agents '+(result.workspaceMetadata.agents??[]).join(', '),{observedAt,executionOutcome:'completed',authorizationBoundary:'caller-selected local site capability',artifactDigest:result.workspaceMetadata.artifactDigests?.definition??null}));
 for(const [i,r] of (result.localContributions??[]).entries())rows.push(entry('local-'+i,'model','Local specialist contribution','unverified-model',excerpt(r.text),{observedAt,executionOutcome:'completed',authorizationBoundary:'caller-selected inference route; no external publisher contact',role:r.role??null}));
 for(const [i,r] of (result.peerContributions??[]).entries()){
  const receipt=matchReceipt(result,r.origin,r.name,null),origin=cleanOrigin(r.origin);
  rows.push(entry('peer-'+i,'external','Independent publisher contribution','unverified-external',excerpt(r.text),{observedAt:receipt?.capturedAt??observedAt,executionOutcome:peerCompleted(result,r.origin,r.name)?'completed':'contribution-observed',authorizationBoundary:'explicit external contact approval enforced by runtime',origin,network:r.name??null,agent:r.front??null,artifactDigest:r.digests?.definition??receipt?.digests?.definition??null,resultDigest:receipt?.resultDigest??null,resultDigestKind:receipt?.resultDigest?'peer-read-observation':null,sourceReference:receipt?.endpoint??origin}));
 }
 for(const [i,r] of (result.mcpObservations??[]).entries()){
  const receipt=matchReceipt(result,r.origin,null,r.endpoint),origin=cleanOrigin(r.origin);
  rows.push(entry('mcp-'+i,'external','Public MCP records','unverified-external',(r.items??[]).map(x=>x.id+' — '+x.excerpt).join('\n').slice(0,500),{observedAt:receipt?.capturedAt??observedAt,executionOutcome:'completed-read',authorizationBoundary:'separate public-source discovery and exact read approval enforced by runtime',origin,endpoint:r.endpoint??null,sourceReference:r.endpoint??origin,resultDigest:receipt?.resultDigest??null,resultDigestKind:receipt?.resultDigest?'mcp-read-result':null,artifactDigest:receipt?.digests?.definition??null}));
 }
 if(sourceReview)rows.push(entry('source-review','deterministic','Source-detail preservation check',sourceReview.conflicts.length?'possible-conflict':'consistency-review',sourceReview.findings.length?sourceReview.findings.map(x=>x.state+' '+x.label+' '+x.value).join('; ').slice(0,500):'No deterministic source-detail discrepancy found.',{observedAt,executionOutcome:'completed',authorizationBoundary:'local deterministic review only'}));
 rows.push(entry('final-answer','model','Final synthesized answer','unverified-model',excerpt(answer),{observedAt,executionOutcome:'completed',authorizationBoundary:'same caller-selected inference route; external data does not grant authority'}));
 return Object.freeze({profile:'sutra-evidence-ledger/v2',observedAt,entries:Object.freeze(rows)});
}
