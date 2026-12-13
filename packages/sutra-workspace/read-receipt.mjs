const reject=()=>{throw Error('READ_RECEIPT_INVALID');};
const digest=v=>{if(typeof v!=='string'||!/^[a-f0-9]{64}$/.test(v))reject();return v;};
const name=v=>{if(typeof v!=='string'||!/^[A-Za-z][A-Za-z0-9_]{0,79}$/.test(v))reject();return v;};
const endpoint=v=>{if(typeof v!=='string'||v.length>2048)reject();let u;try{u=new URL(v);}catch{reject();}if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)reject();return u.href;};
export function createReadReceipt(row){
 if(!row||typeof row!=='object'||Array.isArray(row))reject();
 const originUrl=new URL(endpoint(row.origin)),peerUrl=endpoint(row.peerUrl),mcpEndpoint=endpoint(row.endpoint),origin=originUrl.origin;
 if(originUrl.href!==origin+'/'||new URL(peerUrl).origin!==origin||new URL(mcpEndpoint).origin!==origin)reject();
 if(!['2025-06-18','2025-11-25','2026-07-28'].includes(row.protocolVersion)||typeof row.tool!=='string'||!/^[A-Za-z0-9_.-]{1,128}$/.test(row.tool))reject();
 if(!Number.isSafeInteger(row.sequence)||row.sequence<1||row.sequence>64||!Number.isSafeInteger(row.capturedAt)||row.capturedAt<0||!Number.isSafeInteger(row.resultBytes)||row.resultBytes<1||row.resultBytes>32768)reject();
 return Object.freeze({peer:{network:name(row.name),front:name(row.front),origin,peerUrl,digests:{manifest:digest(row.digests?.manifest),definition:digest(row.digests?.definition)}},read:{endpoint:mcpEndpoint,protocolVersion:row.protocolVersion,tool:row.tool,sequence:row.sequence,capturedAt:row.capturedAt,resultDigest:digest(row.resultDigest),resultBytes:row.resultBytes}});
}
export function collectReadReceipts(rows=[]){if(!Array.isArray(rows)||rows.length>24)reject();return Object.freeze(rows.map(createReadReceipt));}
