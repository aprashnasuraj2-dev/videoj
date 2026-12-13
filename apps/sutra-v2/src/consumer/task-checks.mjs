const iso=/^\d{4}-\d{2}-\d{2}$/;
const day=s=>{if(!iso.test(s))return null;const n=Date.parse(s+'T00:00:00.000Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===s?n:null;};
export function createDeadlineWindow(startIso,days=28){const start=Date.parse(startIso);if(!Number.isFinite(start)||!Number.isSafeInteger(days)||days<1||days>366)throw Error('CHECK_WINDOW');return Object.freeze({startIso:new Date(start).toISOString(),endExclusiveIso:new Date(start+days*86400000).toISOString()});}
const normalize=row=>{if(!row||typeof row!=='object')return {state:'ambiguous'};const id=typeof row.id==='string'&&row.id.trim()?row.id.trim():null,date=typeof row.deadline==='string'?day(row.deadline):null,url=typeof row.url==='string'?row.url:null;let parsed;try{parsed=url?new URL(url):null;}catch{parsed=null;}if(!id||date===null||!parsed||!['http:','https:'].includes(parsed.protocol))return {state:'ambiguous'};return {state:'usable',id,date,url:parsed.href,row};};
export function evaluateDeadlineRecords(rows,{startIso,endExclusiveIso}){
 if(!Array.isArray(rows))return Object.freeze({state:'unknown',matched:[],duplicates:[],expired:[],ambiguous:[]});
 const start=Date.parse(startIso),end=Date.parse(endExclusiveIso);if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)throw Error('CHECK_WINDOW');
 const seen=new Set(),matched=[],duplicates=[],expired=[],ambiguous=[];
 for(const raw of rows){const n=normalize(raw);if(n.state!=='usable'){ambiguous.push(raw);continue;}if(seen.has(n.id)){duplicates.push(n.id);continue;}seen.add(n.id);if(n.date<start||n.date>=end){expired.push(n.id);continue;}matched.push(Object.freeze({id:n.id,deadline:new Date(n.date).toISOString().slice(0,10),url:n.url}));}
 return Object.freeze({state:'known',matched:Object.freeze(matched),duplicates:Object.freeze(duplicates),expired:Object.freeze(expired),ambiguous:Object.freeze(ambiguous)});
}
export function compareAnswerToReference(answerRecords,referenceRecords,window){
 const answer=evaluateDeadlineRecords(answerRecords,window),reference=evaluateDeadlineRecords(referenceRecords,window);if(answer.state!=='known'||reference.state!=='known')return Object.freeze({state:'unknown'});
 const ref=new Map(reference.matched.map(x=>[x.id,x]));let correct=0,conflicts=0;const missing=[];for(const x of answer.matched){const r=ref.get(x.id);if(r&&r.deadline===x.deadline&&r.url===x.url)correct++;else if(r)conflicts++;}
 for(const id of ref.keys())if(!answer.matched.some(x=>x.id===id))missing.push(id);
 return Object.freeze({state:'known',correct,conflicts,missing:Object.freeze(missing),referenceCount:ref.size,answerCount:answer.matched.length});
}
export function checkRequiredDate(text,required='December 20, 2026'){
 if(typeof text!=='string')return Object.freeze({state:'unknown'});
 const has=text.includes(required),wrongYear=/December\s+20,\s+(?!2026)\d{4}/.test(text);
 return Object.freeze({state:wrongYear?'conflict':has?'pass':'omitted',required,wrongYear});
}
