// Worker-portable discovery contract shared by the Node research host and edge adapters.
// No Node built-ins, network access, credentials, or authority live in this module.
export const SEARCH_BYTES=262144;
export const DISCOVERY_BACKENDS=Object.freeze(['brave','tavily','openalex','crossref','europepmc','semanticscholar','arxiv','wikipedia']);
export const PUBLIC_DISCOVERY_BACKENDS=Object.freeze(['openalex','crossref','europepmc','semanticscholar','arxiv','wikipedia']);
const CATEGORIES=Object.freeze({
 brave:'general_web',tavily:'general_web',openalex:'scholarly_index',crossref:'publication_registry',
 europepmc:'biomedical',semanticscholar:'citation_index',arxiv:'preprint',wikipedia:'encyclopedia'
});
const SECRET_LIKE=/(?:\b(?:sk-(?:proj-)?|tvly-|gsk_|AQ\.|gh[pousr]_|github_pat_|AKIA|AIza)[A-Za-z0-9_-]{12,}|\b(?:password|api[_ -]?key|secret|authorization)\s*[:=]\s*\S+|-----BEGIN [A-Z ]*PRIVATE KEY-----|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/i;
const fail=code=>{throw Object.assign(Error('Research discovery contract refused: '+code),{code});};
export const secretLikeDiscoveryInput=value=>typeof value==='string'&&SECRET_LIKE.test(value);
export function validateDiscoveryQuery(query){
 if(typeof query!=='string'||!query.trim()||query.trim()!==query||query.length>1200||secretLikeDiscoveryInput(query)||/[\u0000-\u001f\u007f]/.test(query))fail('QUERY');
 return query;
}
export function validDiscoveryCredential(value){
 return typeof value==='string'&&value.length>=8&&value.length<=512&&/^[\x21-\x7e]+$/.test(value);
}
export function discoveryBackendCategory(id){if(!DISCOVERY_BACKENDS.includes(id))fail('BACKEND');return CATEGORIES[id];}
export const estimatedSearchCostMicros=id=>['brave','tavily'].includes(id)?5000:1;
