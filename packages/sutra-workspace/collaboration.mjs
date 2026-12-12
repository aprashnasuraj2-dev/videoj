// Local recommendation only. Metadata matching grants no permissions and performs
// no network requests. The caller must supply previously inspected peers.
const words=s=>new Set((typeof s==='string'?s.toLowerCase().match(/[a-z][a-z0-9]{2,39}/g)??[]:[]).filter(w=>!['the','and','for','with','from','this','that','what','how','can','our','your','into','about','help','please','would','could','should','agent','network','public','task','review','provide','using','information','need','want','find','make','will'].includes(w)));
function inspected(p){try{const u=new URL(p.peerUrl);return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&p.origin===u.origin&&typeof p.name==='string'&&typeof p.front==='string'&&['manifest','definition'].every(k=>typeof p.digests?.[k]==='string'&&/^[a-f0-9]{64}$/.test(p.digests[k]))&&Array.isArray(p.agents)&&p.agents.length>0&&p.agents.length<=32;}catch{return false;}}
export function proposeCollaboration(objective,reviewed=[]){
 if(typeof objective!=='string'||!objective.trim()||objective.length>1000||!Array.isArray(reviewed)||reviewed.length>32)throw Error('COLLABORATION_INPUT');
 const terms=words(objective),seen=new Set(),candidates=[];
 for(const p of reviewed){if(!inspected(p)||seen.has(p.peerUrl))continue;seen.add(p.peerUrl);const capability=words([p.name,p.description,...p.agents.map(a=>a?.description)].filter(x=>typeof x==='string').join(' ').slice(0,16000));const matched=[...terms].filter(t=>capability.has(t)).sort();if(matched.length>=2)candidates.push({peerUrl:p.peerUrl,origin:p.origin,name:p.name,front:p.front,digests:{manifest:p.digests.manifest,definition:p.digests.definition},matched,score:matched.length});}
 candidates.sort((a,b)=>b.score-a.score||(a.peerUrl<b.peerUrl?-1:a.peerUrl>b.peerUrl?1:0));
 const external=candidates.slice(0,2);return {qualification:'metadata-match-only',defaultRoles:['planner','analyst','critic'],external,unmatched:external.length===0,limit:2};
}
