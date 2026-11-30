import {runPublicResearchJourney} from '../examples/public-research-journeys.mjs';

const domains=['finance','engineering'];
const rows=[];
for(const domain of domains)rows.push(await runPublicResearchJourney(domain));
process.stdout.write(JSON.stringify({schema:'sutra-independent-public-journeys/v1',rows})+'\n');
