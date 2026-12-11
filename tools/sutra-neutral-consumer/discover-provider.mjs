// Run only after the operator has authorized a metadata lookup. Credentials
// arrive through the process environment, never command arguments or output.
import {discoverProviderCatalog} from '../../packages/sutra-inference/provider-catalog.js';
const provider=process.argv[2];
if(process.argv.length!==4||process.argv[3]!=='--approve-discovery'||!['groq','gemini','openrouter'].includes(provider)){
 console.error('Usage: node tools/sutra-neutral-consumer/discover-provider.mjs groq|gemini|openrouter --approve-discovery');process.exitCode=2;
}else{
 try{
  const result=await discoverProviderCatalog({provider,apiKey:process.env.SUTRA_PROVIDER_KEY,approved:true});
  console.log(JSON.stringify(result,null,2));
 }catch(error){console.error('Discovery stopped: '+(typeof error?.code==='string'?error.code:'DISCOVERY_FAILED'));process.exitCode=1;}
}
