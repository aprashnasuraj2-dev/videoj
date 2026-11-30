import {coreContract,executeCore,createComputationalCapsule,verifyComputationalCapsule,previewComputationalRevision,createComputationalRevisionHost, type CoreRequest,type Digest} from './knowledge-runtime.js';
const graphText=JSON.stringify({schemaVersion:1,nodes:[{id:'x',kind:'input',value:'4',dimension:[0,0,0],basis:'declared input'}]});
const request:CoreRequest<'evaluate_graph'>={profile:coreContract.profile,operation:'evaluate_graph',input:{graphText}};
const result=await executeCore(JSON.stringify(request));
if(result.status==='completed'&&result.operation==='evaluate_graph'){
 const digest:Digest=result.result.report.graphDigest;
 console.log(digest,result.result.reportText);
}
const capsule=await createComputationalCapsule(JSON.stringify({kind:'exact_graph',graphText}));
const verified=await verifyComputationalCapsule(capsule.capsuleText,capsule.expectedDigest);
if(verified.status==='VERIFIED') console.log(verified.parentDigest,verified.state.kind);
const child=await previewComputationalRevision(capsule.capsuleText,capsule.expectedDigest,'{"kind":"fork"}');
const host=createComputationalRevisionHost({currentPin:()=>capsule.expectedDigest,decide:()=> 'allow'});
const prepared=await host.preview(capsule.capsuleText,capsule.expectedDigest,'{"kind":"fork"}');
const approval=await host.approve(prepared);
if(approval) console.log(host.apply(approval).expectedDigest,child.child.expectedDigest);
// @ts-expect-error missing graphText
const bad:CoreRequest<'evaluate_graph'>={profile:'sutra-core/v1',operation:'evaluate_graph',input:{}};
// @ts-expect-error malformed digest prefix
await verifyComputationalCapsule(capsule.capsuleText,'not-a-pin');
// @ts-expect-error no unsupported operation
const missing=coreContract.operations.fetch;
