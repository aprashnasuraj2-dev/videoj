import {coreContract,executeCore,createComputationalCapsule,verifyComputationalCapsule,previewComputationalRevision,createComputationalRevisionHost,inspectCoreProvider,type CoreObservationReceipt, type CoreRequest,type Digest} from './knowledge-runtime.js';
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

// Type-only qualification: never invoked by this fixture; each actual read needs consent.
async function providerExample(manifestUrl:string,signal:AbortSignal){
 const provider=await inspectCoreProvider({manifestUrl,signal,decide:contact=>{
  const once:'once'=contact.scopeOptions[0];console.log(once,contact.resource,contact.preview.resource);
  return 'deny';
 }});
 try{
  const first=provider.description.observations[0];
  if(!first)return;
  const receipt:CoreObservationReceipt=await provider.readObservation(first.id,first.scope,{signal});
  const authority:'NONE'=receipt.authority;const digest:Digest=receipt.resourceDigest;
  console.log(authority,digest,receipt.inputs.map(n=>n.value));
  // @ts-expect-error no remote execution method
  provider.execute('arbitrary');
  // @ts-expect-error cannot turn data receipt into authority
  const grant:'ALLOW'=receipt.authority;
 }finally{provider.revoke();}
}
// @ts-expect-error explicit decision callback is mandatory
const missingDecision:Parameters<typeof inspectCoreProvider>[0]={manifestUrl:'https://example.invalid/agents/agent-manifest.json'};
// @ts-expect-error remembered session permission is not supported
const sessionDecision:Parameters<typeof inspectCoreProvider>[0]={manifestUrl:'https://example.invalid/agents/agent-manifest.json',decide:()=> 'session'};
