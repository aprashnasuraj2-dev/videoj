// No secrets, free text, full endpoints or workspace content enter exported qualification receipts.
import {compiledRevision} from './compiled-revision.js';
const enc=new TextEncoder(),sha=async text=>'sha256:'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(text))),x=>x.toString(16).padStart(2,'0')).join('');
const id=/^[A-Za-z][A-Za-z0-9_.-]{0,39}$/,model=/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/;
export const receiptSchema='sutra-provider-qualification-receipt/v1';
export async function makeQualificationReceipt({config,kind,result,observedAt,runId}){
 if(!compiledRevision||!['connection','tool'].includes(kind)||!id.test(config?.providerLabel??'')||!model.test(config?.model??'')||typeof config.endpoint!=='string'||!result||typeof result!=='object')throw Error('QUALIFICATION_RECEIPT_INPUT');
 const u=new URL(config.endpoint);
 if(u.username||u.password||u.search||u.hash||!(u.protocol==='https:'||u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)))throw Error('QUALIFICATION_RECEIPT_ENDPOINT');
 // Exact route is committed by digest; raw URL/path and credential are never exported.
 const payload={schema:receiptSchema,sourceRevision:compiledRevision,runId,observedAt,kind,provider:config.providerLabel,approvedModel:config.model,endpointPin:await sha(u.href),transport:'browser_direct_cors',authMode:config.authMode==='bearer'?'bearer':'none',evidenceClass:'browser_observation_unattested',result,authority:'NONE'};
 const text=JSON.stringify(payload);
 if(text.length>16384)throw Error('QUALIFICATION_RECEIPT_SIZE');
 return {payload,pin:await sha(text)};
}
