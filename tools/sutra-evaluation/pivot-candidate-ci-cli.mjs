// Offline use only. Supply authenticated exact-head GitHub API workflow/job metadata.
// Does not call GitHub, deploy, or mark gates accepted.
import {readFile} from 'node:fs/promises';import {validatePivotCandidateCi} from '../../packages/sutra-knowledge/release-ci-evidence.js';import {parseUniqueJson} from '../../packages/sutra-consent/strict-json.js';
const args=process.argv.slice(2);if(args.length!==2)throw Error('Usage: node pivot-candidate-ci-cli.mjs <40-character-head> runs-with-jobs.json');
const bytes=await readFile(args[1]);if(bytes.length>262144)throw Error('CI_EVIDENCE_FILE_SIZE');
const runs=parseUniqueJson(new TextDecoder('utf-8',{fatal:true}).decode(bytes),{maxChars:262144,maxDepth:24});
const report=validatePivotCandidateCi(args[0],runs);console.log(JSON.stringify(report,null,2));if(!report.eligible)process.exitCode=1;
