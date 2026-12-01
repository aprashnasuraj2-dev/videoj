import {readFile} from 'node:fs/promises';import {scoreMatchedModelBenchmark,scoreHumanComprehension,scoreDeveloperTrials} from './pivot-observations.mjs';import {parseUniqueJson} from '../../packages/sutra-consent/strict-json.js';
const [kind,path]=process.argv.slice(2),score={matched:scoreMatchedModelBenchmark,human:scoreHumanComprehension,developer:scoreDeveloperTrials}[kind];
if(!score||!path)throw Error('Usage: node pivot-observations-cli.mjs matched|human|developer observations.json');
const bytes=await readFile(path);if(bytes.length>262144)throw Error('Observation input exceeds 256 KiB');const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);console.log(JSON.stringify(score(parseUniqueJson(text,{maxChars:262144,maxDepth:32})),null,2));
