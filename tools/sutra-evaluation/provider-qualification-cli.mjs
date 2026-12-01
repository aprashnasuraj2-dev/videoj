import {readFile} from 'node:fs/promises';
import {parseUniqueJson} from '../../packages/sutra-consent/strict-json.js';
import {verifyQualificationReceipt} from './provider-qualification.mjs';
const args=process.argv.slice(2);if(args.length!==1)throw Error('Usage: node provider-qualification-cli.mjs receipt.json');
const bytes=await readFile(args[0]);if(bytes.length>32768)throw Error('PROBE_FILE_SIZE');
const parsed=parseUniqueJson(new TextDecoder('utf-8',{fatal:true}).decode(bytes),{maxChars:32768,maxDepth:16});
console.log(JSON.stringify(await verifyQualificationReceipt(parsed),null,2));
