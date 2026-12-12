// Owner-only metadata observation. Does not run inference, authorize models,
// estimate charges, enable publisher routing or return raw provider payloads.
import {discoverProviderCatalog} from '../../packages/sutra-inference/provider-catalog.js';
import {admitQualificationCredential} from './consumer-provider-plan.mjs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const fail=code=>{throw Object.assign(Error(code),{code});};
export async function observeOwnerCatalog({provider,key,authorizationRef,approved=false,fetchImpl=fetch,clock=Date.now}={}){
 if(approved!==true||typeof authorizationRef!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_.-]{2,79}$/.test(authorizationRef))fail('CATALOG_APPROVAL_REQUIRED');
 admitQualificationCredential({provider,key,model:'catalog-only',authorizationRef});
 const catalog=await discoverProviderCatalog({provider,apiKey:key,approved:true,fetchImpl,clock,scope:'account',maxPages:10,timeoutMs:10000});
 const models=catalog.models.filter(m=>m.id.length<=120).map(m=>Object.freeze({
  id:m.id,chatHint:m.chatHint,toolsHint:m.toolsHint,priceHint:m.priceHint,outputLimit:m.outputLimit,duplicate:m.duplicate,
  candidateForProbe:m.chatHint!=='not-listed'&&m.toolsHint!=='not-listed'&&!m.duplicate&&!['mock-1','openrouter/free','openrouter/auto'].includes(m.id),
  exactFreeSuffix:provider==='openrouter'&&m.id.endsWith(':free')
 }));
 const report={profile:'sutra-owner-provider-catalog/v1',provider,status:'metadata-observed',scope:catalog.scope,observedAt:catalog.observedAt,expiresAt:catalog.expiresAt,complete:catalog.complete&&models.length===catalog.models.length,pages:catalog.pages,totalEntries:catalog.totalEntries,models,qualification:'Catalog metadata only; not evidence of model access, tool support, free entitlement, billing or browser CORS. Zero inference calls.'};
 if(JSON.stringify(report).includes(key))fail('CATALOG_CREDENTIAL_ECHO');
 return report;
}
async function main(){
 const args=process.argv.slice(2);if(args.length!==3||args[0]!=='--approve-catalog')fail('CATALOG_APPROVAL_REQUIRED');
 const key=process.env.SUTRA_BROWSER_QUALIFICATION_KEY;delete process.env.SUTRA_BROWSER_QUALIFICATION_KEY;
 const result=await observeOwnerCatalog({provider:args[1],authorizationRef:args[2],key,approved:true});
 console.log(JSON.stringify(result,null,2));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{
 console.log(JSON.stringify({profile:'sutra-owner-provider-catalog/v1',status:'refused',code:typeof e?.code==='string'&&/^[A-Z_]{1,80}$/.test(e.code)?e.code:'CATALOG_REFUSED'}));process.exitCode=1;
});
