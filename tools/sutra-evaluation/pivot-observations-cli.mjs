import {readFile} from 'node:fs/promises';
import {scoreMatchedModelBenchmark,scoreHumanComprehension,scoreDeveloperTrials,freezeStudyPlan} from './pivot-observations.mjs';
import {parseUniqueJson} from '../../packages/sutra-consent/strict-json.js';
async function load(path){const bytes=await readFile(path);if(bytes.length>262144)throw Error('Study input exceeds 256 KiB');return parseUniqueJson(new TextDecoder('utf-8',{fatal:true}).decode(bytes),{maxChars:262144,maxDepth:32});}
const args=process.argv.slice(2),[kind,path]=args,score={matched:scoreMatchedModelBenchmark,human:scoreHumanComprehension,developer:scoreDeveloperTrials}[kind];
if(kind==='freeze'&&args.length===2){console.log(JSON.stringify(freezeStudyPlan(await load(path)),null,2));}
else{
 if(!score||!path||!(args.length===2||args.length===6&&args[2]==='--plan'&&args[4]==='--pin'))throw Error('Usage: pivot-observations-cli.mjs freeze plan.json | matched|human|developer observations.json [--plan plan.json --pin sha256:...]');
 const observations=await load(path),options=args.length===6?{plan:await load(args[3]),expectedPlanPin:args[5]}:undefined;
 console.log(JSON.stringify(score(observations,options),null,2));
}
