const excerpt=(value,max=500)=>typeof value==='string'?(value.length>max?value.slice(0,max)+' …':value):'';
const cleanOrigin=value=>{try{const u=new URL(value);return u.origin;}catch{return null;}};
const entry=(id,kind,label,status,detail,extra={})=>Object.freeze({id,kind,label,status,detail,...extra});
export function createEvidenceLedger({question,answer,result,sourceReview,observedAt=Date.now()}={}){
 if(typeof question!=='string'||typeof answer!=='string'||!result||!Number.isSafeInteger(observedAt))throw Error('EVIDENCE_LEDGER_INPUT');
 const rows=[entry('user-input','user','User supplied the task','user-supplied',excerpt(question),{observedAt})];
 if(result.groundedDecision)rows.push(entry('deterministic-decision','deterministic','Exact local decision computation','computed',JSON.stringify(result.groundedDecision),{observedAt}));
 if(result.workspaceMetadata)rows.push(entry('workspace-read','deterministic','Public workspace tool result','observed-execution',result.workspaceMetadata.network+' · agents '+(result.workspaceMetadata.agents??[]).join(', '),{observedAt,artifactDigest:result.workspaceMetadata.artifactDigests?.definition??null}));
 for(const [i,r] of (result.localContributions??[]).entries())rows.push(entry('local-'+i,'model','Local specialist contribution','unverified-model',excerpt(r.text),{observedAt,role:r.role??null}));
 for(const [i,r] of (result.peerContributions??[]).entries())rows.push(entry('peer-'+i,'external','Independent publisher contribution','unverified-external',excerpt(r.text),{observedAt,origin:cleanOrigin(r.origin),network:r.name??null,artifactDigest:r.digests?.definition??null}));
 for(const [i,r] of (result.mcpObservations??[]).entries())rows.push(entry('mcp-'+i,'external','Public MCP records','unverified-external',(r.items??[]).map(x=>x.id+' — '+x.excerpt).join('\n').slice(0,500),{observedAt,origin:cleanOrigin(r.origin),endpoint:r.endpoint??null}));
 if(sourceReview)rows.push(entry('source-review','deterministic','Source-detail preservation check',sourceReview.conflicts.length?'possible-conflict':'consistency-review',sourceReview.findings.length?sourceReview.findings.map(x=>x.state+' '+x.label+' '+x.value).join('; ').slice(0,500):'No deterministic source-detail discrepancy found.',{observedAt}));
 rows.push(entry('final-answer','model','Final synthesized answer','unverified-model',excerpt(answer),{observedAt}));
 return Object.freeze({profile:'sutra-evidence-ledger/v1',observedAt,entries:Object.freeze(rows)});
}
