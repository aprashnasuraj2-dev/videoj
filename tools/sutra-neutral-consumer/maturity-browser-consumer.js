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
 output.textContent=JSON.stringify({consumer:'neutral-browser',operations:Object.keys(contract.operations),rows,providerRows});status.textContent='completed';
 }catch(e){output.textContent=JSON.stringify({code:String(e?.message??e).slice(0,200)});status.textContent='refused';}
})();
