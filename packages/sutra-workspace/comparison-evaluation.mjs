const ymd=/^\d{4}-\d{2}-\d{2}$/;
const parseDeadline=s=>{if(typeof s!=='string'||s.length>80)return null;const localDate=ymd.test(s)?s:/^\d{4}-\d{2}-\d{2}T/.test(s)?s.slice(0,10):null;if(!localDate||!ymd.test(localDate))return null;const instant=ymd.test(s)?Date.parse(s+'T00:00:00.000Z'):Date.parse(s);if(!Number.isFinite(instant))return null;return {instant,localDate};};
export function createDeadlineWindow(startIso,days=28){const start=Date.parse(startIso);if(!Number.isFinite(start)||!Number.isSafeInteger(days)||days<1||days>366)throw Error('CHECK_WINDOW');return Object.freeze({startIso:new Date(start).toISOString(),endExclusiveIso:new Date(start+days*86400000).toISOString()});}
const normalize=row=>{if(!row||typeof row!=='object')return {state:'ambiguous'};const id=typeof row.id==='string'&&row.id.trim()?row.id.trim():null,title=typeof row.title==='string'&&row.title.trim()?row.title.trim():null,date=parseDeadline(row.deadline),url=typeof row.url==='string'?row.url:null;let parsed;try{parsed=url?new URL(url):null;}catch{parsed=null;}if(!id||!date||!parsed||!['http:','https:'].includes(parsed.protocol))return {state:'ambiguous'};return {state:'usable',id,title,date:date.instant,localDate:date.localDate,url:parsed.href,row};};
export function evaluateDeadlineRecords(rows,{startIso,endExclusiveIso}){
 if(!Array.isArray(rows))return Object.freeze({state:'unknown',matched:[],duplicates:[],expired:[],ambiguous:[]});
 const start=Date.parse(startIso),end=Date.parse(endExclusiveIso);if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)throw Error('CHECK_WINDOW');
 const seen=new Set(),matched=[],duplicates=[],expired=[],ambiguous=[];
 for(const raw of rows){const n=normalize(raw);if(n.state!=='usable'){ambiguous.push(raw);continue;}if(seen.has(n.id)){duplicates.push(n.id);continue;}seen.add(n.id);if(n.date<start||n.date>=end){expired.push(n.id);continue;}matched.push(Object.freeze({id:n.id,title:n.title,deadline:n.localDate,deadlineInstant:new Date(n.date).toISOString(),url:n.url}));}
 return Object.freeze({state:'known',matched:Object.freeze(matched),duplicates:Object.freeze(duplicates),expired:Object.freeze(expired),ambiguous:Object.freeze(ambiguous)});
}
export function deadlineDeskReferenceFromRead(projected){
 let envelope;try{envelope=typeof projected==='string'?JSON.parse(projected):structuredClone(projected);}catch{return Object.freeze({state:'unknown',records:[]});}
 if(envelope?.sourceType!=='peer_same_origin_mcp_unverified'||envelope.truthStatus!=='unverified'||envelope.tool!=='find_open_calls')return Object.freeze({state:'unknown',records:[]});
 let payload=envelope.structuredContent;
 if(!payload&&Array.isArray(envelope.content)&&typeof envelope.content[0]?.text==='string'){try{payload=JSON.parse(envelope.content[0].text);}catch{return Object.freeze({state:'unknown',records:[]});}}
 if(!payload||!Array.isArray(payload.calls)||payload.calls.length>100)return Object.freeze({state:'unknown',records:[]});
 const records=payload.calls.map(row=>({id:row?.id,title:row?.title,deadline:row?.deadline,url:row?.url,aiPolicy:row?.aiPolicy,checked:row?.checked,stale:row?.stale===true}));
 return Object.freeze({state:'known',records:Object.freeze(records),snapshotDate:typeof payload.snapshotDate==='string'?payload.snapshotDate:null,site:typeof payload.site==='string'?payload.site:null});
}
const months=['January','February','March','April','May','June','July','August','September','October','November','December'],short=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const variants=date=>{const [y,m,d]=date.split('-').map(Number),day=String(d),full=months[m-1],abbr=short[m-1];return [date,full+' '+day+', '+y,abbr+' '+day+', '+y,full+' '+day+' '+y,abbr+' '+day+' '+y];};
export function compareAnswerTextToReference(answerText,referenceRows,window){
 if(typeof answerText!=='string'||!answerText.trim())return Object.freeze({state:'unknown',matched:[],partial:[],referenceCount:0});
 const reference=evaluateDeadlineRecords(referenceRows,window);if(reference.state!=='known')return Object.freeze({state:'unknown',matched:[],partial:[],referenceCount:0});
 const hay=answerText.toLowerCase(),matched=[],partial=[];
 for(const row of reference.matched){const identity=[row.id,row.title].filter(Boolean).some(v=>hay.includes(v.toLowerCase())),date=variants(row.deadline).some(v=>hay.includes(v.toLowerCase())),url=hay.includes(row.url.toLowerCase());if(identity&&date&&url)matched.push(row.id);else if(identity||date||url)partial.push(Object.freeze({id:row.id,identity,date,url}));}
 return Object.freeze({state:'known',matched:Object.freeze(matched),partial:Object.freeze(partial),referenceCount:reference.matched.length,ambiguousReferenceCount:reference.ambiguous.length});
}
export function compareAnswerToReference(answerRecords,referenceRecords,window){
 const answer=evaluateDeadlineRecords(answerRecords,window),reference=evaluateDeadlineRecords(referenceRecords,window);if(answer.state!=='known'||reference.state!=='known')return Object.freeze({state:'unknown'});
 const ref=new Map(reference.matched.map(x=>[x.id,x]));let correct=0,conflicts=0;const missing=[];for(const x of answer.matched){const r=ref.get(x.id);if(r&&r.deadline===x.deadline&&r.url===x.url)correct++;else if(r)conflicts++;}
 for(const id of ref.keys())if(!answer.matched.some(x=>x.id===id))missing.push(id);
 return Object.freeze({state:'known',correct,conflicts,missing:Object.freeze(missing),referenceCount:ref.size,answerCount:answer.matched.length});
}
export function checkRequiredDate(text,required='December 20, 2026'){
 if(typeof text!=='string')return Object.freeze({state:'unknown'});
 const has=text.includes(required)||text.includes('Dec 20, 2026')||text.includes('December 20 2026')||text.includes('Dec 20 2026'),wrongYear=/(?:December|Dec)\s+20,?\s+(?!2026)\d{4}/.test(text);
 return Object.freeze({state:wrongYear?'conflict':has?'pass':'omitted',required,wrongYear});
}
