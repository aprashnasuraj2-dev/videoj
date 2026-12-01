// Separate neutral browser implementation. Only published artifacts; no shared consumer orchestration.
(async()=>{
 const status=document.getElementById('status'),output=document.getElementById('output');
 try{
 const config=await (await fetch('/config.json',{credentials:'omit',cache:'no-store'})).json();
 const contract=await (await fetch(config.sdkOrigin+'/sutra-core-contract.json',{credentials:'omit',cache:'no-store'})).json();
 const sdk=await import(config.sdkOrigin+'/knowledge-runtime.js');
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 if(!eq(sdk.coreContract,contract))throw Error('CONTRACT_MISMATCH');
 const corpus=await (await fetch('/requests.json',{credentials:'omit',cache:'no-store'})).json(),rows=[];
 for(const task of corpus){
  const start=performance.now();
  try{
   const r=await sdk.executeCore(task.request);
   const valid=r.profile==='sutra-core-result/v1'&&r.authority==='NONE'&&r.status===task.expect&&(r.status==='completed'?Object.hasOwn(r,'result')&&r.operation===JSON.parse(task.request).operation:!Object.hasOwn(r,'result'));
   rows.push({id:task.id,status:valid?'passed':'failed',elapsedMs:performance.now()-start,result:r});
  }catch{rows.push({id:task.id,status:'failed',elapsedMs:performance.now()-start});}
 }
 const providerRows=[];
 const test=async(id,fn)=>{const t=performance.now();try{await fn();providerRows.push({id,status:'passed',elapsedMs:performance.now()-t});}catch(e){providerRows.push({id,status:'failed',elapsedMs:performance.now()-t,code:String(e?.message??e).slice(0,120)});}};
 const check=(v,c)=>{if(!v)throw Error(c);},refuse=async(fn,pattern)=>{let error;try{await fn();}catch(e){error=e;}check(error&&(!pattern||pattern.test(error.message)||pattern.test(error.code??'')),'EXPECTED_REFUSAL');};
 const manifest=o=>o+'/agents/agent-manifest.json';
 const read=async(o,decide=()=> 'allow',other={})=>sdk.inspectCoreProvider({manifestUrl:manifest(o),decide,...other});
 for(const [label,origin] of Object.entries(config.publishers)){
  await test('provider_'+label+'_read',async()=>{
   const approved=[],p=await read(origin,c=>{approved.push(c.resource);return 'allow';});
   const first=p.description.observations[0],r=await p.readObservation(first.id,first.scope);check(r.authority==='NONE'&&r.origin===origin&&r.inputs.length===8&&approved.length===3,'PROVIDER_RECEIPT');
   check(r.resourceDigest===first.digest&&r.manifestDigest===p.description.manifestDigest,'PROVIDER_PIN');p.revoke();
  });
 }
 const origin=config.publishers.reference;
 await test('provider_deny_manifest',()=>refuse(()=>read(origin,()=> 'deny')));
 await test('provider_deny_contract',async()=>{let n=0;await refuse(()=>read(origin,()=>++n===1?'allow':'deny'));check(n===2,'CONSENT_COUNT');});
 await test('provider_wrong_scope',async()=>{const p=await read(origin);try{await refuse(()=>p.readObservation(p.description.observations[0].id,'invalid/scope'),/SCOPE/);}finally{p.revoke();}});
 await test('provider_revoked',async()=>{const p=await read(origin);const first=p.description.observations[0];p.revoke();await refuse(()=>p.readObservation(first.id,first.scope),/STATE/);});
 await test('provider_read_denied',async()=>{let n=0;const p=await read(origin,()=>++n<3?'allow':'deny');const first=p.description.observations[0];try{await refuse(()=>p.readObservation(first.id,first.scope));check(n===3,'CONSENT_COUNT');}finally{p.revoke();}});
 await test('provider_bad_url',()=>refuse(()=>sdk.inspectCoreProvider({manifestUrl:origin+'/private',decide:()=> 'allow'}),/URL/));
 await test('provider_aborted',async()=>{const c=new AbortController();c.abort();await refuse(()=>read(origin,()=> 'allow',{signal:c.signal}));});
 // Real browser transport and served bytes, no intercepted response replacement.
 for(const [id,mode,pattern] of [['provider_missing_manifest','missing',null],['provider_bad_contract','contract',/CONTRACT/],['provider_wrong_resource_origin','origin',/OBSERVATION/],['provider_version_drift','version',/MANIFEST/],['provider_cors_refusal','cors',null],['provider_timeout','timeout',null],['provider_tampered_capsule','tamper',/PIN_MISMATCH/]]){
  await test(id,async()=>{
   await fetch('/mode?value='+mode,{method:'POST'});
   try{if(mode==='tamper'){const p=await read(origin);const first=p.description.observations[0];try{await refuse(()=>p.readObservation(first.id,first.scope),pattern);}finally{p.revoke();}}else await refuse(()=>read(origin,()=> 'allow',mode==='timeout'?{timeoutMs:100}:{}),pattern);}
   finally{await fetch('/mode?value=normal',{method:'POST'});}
  });
 }
 // Consumer-owned graph construction based only on documented public typed nodes.
 // Do not reuse the flagship supportGraph, observation admission or proof UI.
 let lifecycle;
 await test('independent_consumer_revision',async()=>{
  const ids=['bu_ok','bu_total','br_ok','br_total','au_ok','au_total','ar_ok','ar_total'];
  const makeInput=(id,n)=>({id,kind:'input',value:String(n),dimension:[0,0,0],basis:'Neutral consumer synthetic declaration'});
  const derive=(id,op,a,b)=>({id,kind:'derive',op,args:[a,b]});
  const graph=values=>{
   const nodes=ids.map((id,i)=>makeInput(id,values[i]));nodes.push(makeInput('half','1/2'));
   for(const k of ['bu','br','au','ar']){nodes.push(derive(k+'_rate','div',k+'_ok',k+'_total'),derive(k+'_weighted','mul',k+'_rate','half'));}
   nodes.push(derive('before','add','bu_weighted','br_weighted'),derive('after','add','au_weighted','ar_weighted'),derive('change','sub','after','before'));
   return JSON.stringify({schemaVersion:1,nodes});
  };
  // Alternate grouped data starts positive. The reference source reverses the adjusted result.
  const baseline=graph([14,20,69,100,80,100,40,50]),parent=await sdk.createComputationalCapsule(JSON.stringify({kind:'exact_graph',graphText:baseline}));
  const p=await read(origin);let receipt;
  try{const first=p.description.observations[0];receipt=await p.readObservation(first.id,first.scope);}finally{p.revoke();}
  check(receipt.scope==='support-resolution/synthetic/v1'&&receipt.authority==='NONE'&&receipt.inputs.length===8,'OBSERVATION_SCOPE');
  const count=ids.map(id=>{const n=receipt.inputs.find(x=>x.id===id);check(n&&n.kind==='input'&&eq(n.dimension,[0,0,0])&&/^(0|[1-9][0-9]{0,5})$/.test(n.value),'OBSERVATION_INPUT');return Number(n.value);});
  check(count.every((n,i)=>i%2===0?n<=count[i+1]:n>=20)&&count[0]+count[2]===83&&count[1]+count[3]===120&&count[4]+count[6]===120&&count[5]+count[7]===150,'OBSERVATION_TOTALS');
  const revised=graph(count),change=JSON.stringify({kind:'correct',graphText:revised});
  let head=parent.expectedDigest,decision='deny';const host=sdk.createComputationalRevisionHost({currentPin:()=>head,decide:()=>decision});
  const denied=await host.preview(parent.capsuleText,parent.expectedDigest,change);check(await host.approve(denied)===null,'REVISION_DENIAL');check(head===parent.expectedDigest,'IMPLICIT_ADOPTION');
  decision='allow';const stale=await host.preview(parent.capsuleText,parent.expectedDigest,change),staleToken=await host.approve(stale);head='sha256:'+'0'.repeat(64);
  let staleRefused=false;try{host.apply(staleToken);}catch(e){staleRefused=/STALE_PARENT/.test(e.message);}check(staleRefused,'STALE_PARENT_ACCEPTED');
  head=parent.expectedDigest;const preview=await host.preview(parent.capsuleText,parent.expectedDigest,change),token=await host.approve(preview),child=host.apply(token);head=child.expectedDigest;
  let reuseRefused=false;try{host.apply(token);}catch(e){reuseRefused=/APPROVAL/.test(e.message);}check(reuseRefused,'TOKEN_REUSE');
  const original=await sdk.verifyComputationalCapsule(parent.capsuleText,parent.expectedDigest),corrected=await sdk.verifyComputationalCapsule(child.capsuleText,child.expectedDigest);
  check(original.status==='VERIFIED'&&corrected.status==='VERIFIED'&&corrected.parentDigest===parent.expectedDigest,'CAPSULE_LINEAGE');
  const value=r=>JSON.parse(r.state.result.reportText).receipts.find(x=>x.id==='change').outcome.value;
  check(value(original)==='21/200'&&value(corrected)==='-9/200','EXACT_CORRECTION');
  check((await sdk.verifyComputationalCapsule(child.capsuleText+' ',child.expectedDigest)).reason==='PIN_MISMATCH','TAMPER_ACCEPTED');
  lifecycle={receipt,original:{graphText:original.state.graphText,reportText:original.state.result.reportText,capsuleText:parent.capsuleText,pin:parent.expectedDigest},corrected:{graphText:corrected.state.graphText,reportText:corrected.state.result.reportText,capsuleText:child.capsuleText,pin:child.expectedDigest,parentPin:corrected.parentDigest},impact:preview.impact,authority:'NONE'};
 });
 output.textContent=JSON.stringify({consumer:'neutral-browser',operations:Object.keys(contract.operations),rows,providerRows,lifecycle});status.textContent='completed';
 }catch(e){output.textContent=JSON.stringify({code:String(e?.message??e).slice(0,200)});status.textContent='refused';}
})();
