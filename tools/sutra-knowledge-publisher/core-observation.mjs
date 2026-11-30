// Local-only static publication generator. Never deploys or fetches.
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {coreContract} from '../../packages/sutra-knowledge/public-core.js';
import {createComputationalCapsule} from '../../packages/sutra-knowledge/proof-capsule.js';
import {supportObservationNodes,SUPPORT_SCOPE} from '../../packages/sutra-knowledge/examples/support-comparison.mjs';
export async function coreObservationFiles({alternate=false}={}){
 const graphText=JSON.stringify({schemaVersion:1,nodes:supportObservationNodes(alternate)});
 const capsule=await createComputationalCapsule(JSON.stringify({kind:'exact_graph',graphText}));
 const resource='/knowledge/grouped-breakdown.capsule.json';
 // A static data-only publisher, not a hosted MCP facade or running agent.
 const manifest={brand:'Synthetic support observation reference',networks:[],core:{profile:coreContract.profile,contract:'/sutra-core-contract.json',authority:'NONE',execution:'caller-local',observations:[{id:'grouped_breakdown',url:resource,digest:capsule.expectedDigest,scope:SUPPORT_SCOPE}]}};
 return Object.freeze({'/agents/agent-manifest.json':JSON.stringify(manifest),'/sutra-core-contract.json':JSON.stringify(coreContract),[resource]:capsule.capsuleText});
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const out=process.argv[2];if(!out||process.argv.slice(3).some(x=>x!=='--alternate'))throw Error('Usage: node core-observation.mjs NEW_OUTPUT_DIRECTORY [--alternate]');
 const root=resolve(out);await mkdir(root,{recursive:false});await mkdir(resolve(root,'agents'));await mkdir(resolve(root,'knowledge'));
 for(const [path,text] of Object.entries(await coreObservationFiles({alternate:process.argv.includes('--alternate')})))await writeFile(resolve(root,'.'+path),text,{flag:'wx'});
 await writeFile(resolve(root,'_headers'),'/agents/agent-manifest.json\n  Access-Control-Allow-Origin: *\n\n/sutra-core-contract.json\n  Access-Control-Allow-Origin: *\n\n/knowledge/grouped-breakdown.capsule.json\n  Access-Control-Allow-Origin: *\n',{flag:'wx'});
 console.log('Synthetic static provider files written locally; no deployment.');
}
