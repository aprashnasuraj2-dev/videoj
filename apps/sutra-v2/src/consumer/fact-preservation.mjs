// Conservative local source-detail review. No model, network, persistence or
// claim of factual verification. "conflict" requires a missing source value and
// a different answer value in the same deterministic category; omission alone
// remains "review".
const transformation=/^\s*(?:please\s+)?(?:translate|rewrite|rephrase|simplify|proofread|correct|polish|shorten|expand)\b/i;
const constraintSignal=/\b(?:at least|at most|no more than|no less than|exactly|maximum|max\.?|minimum|min\.?|only|must|do not|don't|without)\b/i;
const months=Object.freeze({january:1,february:2,march:3,april:4,may:5,june:6,july:7,august:8,september:9,october:10,november:11,december:12,jan:1,feb:2,mar:3,apr:4,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12});
const uniq=xs=>[...new Set(xs)];
const cleanNumber=v=>{const n=Number(v.replace(/,/g,''));return Number.isFinite(n)?String(n):v;};
const validDate=(y,m,d)=>{const x=new Date(Date.UTC(y,m-1,d));return x.getUTCFullYear()===y&&x.getUTCMonth()===m-1&&x.getUTCDate()===d;};
const dateKey=(y,m,d)=>validDate(y,m,d)?String(y).padStart(4,'0')+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0'):null;
function dates(text){
 const out=[];
 for(const m of text.matchAll(/\b((?:19|20)\d{2})[-/]([01]?\d)[-/]([0-3]?\d)\b/g)){const y=+m[1],mo=+m[2],d=+m[3];if(validDate(y,mo,d))out.push(dateKey(y,mo,d));}
 for(const m of text.matchAll(/\b([0-3]?\d)\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s*,?\s*((?:19|20)\d{2})\b/gi)){const mo=months[m[2].toLowerCase()];if(mo&&validDate(+m[3],mo,+m[1]))out.push(dateKey(+m[3],mo,+m[1]));}
 for(const m of text.matchAll(/\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+([0-3]?\d)(?:st|nd|rd|th)?\s*,?\s*((?:19|20)\d{2})\b/gi)){const mo=months[m[1].toLowerCase()];if(mo&&validDate(+m[3],mo,+m[2]))out.push(dateKey(+m[3],mo,+m[2]));}
 return uniq(out);
}
const years=text=>uniq(text.match(/\b(?:19|20)\d{2}\b/g)??[]);
const currencyCode=value=>{
 const v=value.toUpperCase().replace(/\.$/,'');
 if(['NPR','USD','EUR','GBP','JPY','INR'].includes(v))return v;
 if(value==='
function units(text){
 const out=[];
 const re=/\b(\d[\d,]*(?:\.\d+)?)\s*(%|ms|milliseconds?|seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|months?|years?|bps|kbps|mbps|gbps|kb|mb|gb|tb|mm|cm|km|kg|g|°c|°f)\b/gi;
 for(const m of text.matchAll(re))out.push(cleanNumber(m[1])+' '+m[2].toLowerCase().replace(/s$/,''));
 return uniq(out);
}
function identifiers(text){
 const out=[];
 for(const m of text.matchAll(/\b(?:id|invoice|ticket|user(?:name)?|account|model|ref(?:erence)?|code)\s*[:#-]?\s*([A-Za-z0-9][A-Za-z0-9._:/-]{2,80})\b/gi))out.push(m[1]);
 for(const m of text.matchAll(/\b[A-Za-z]{2,}[A-Za-z0-9]*[-_/][A-Za-z0-9._/-]{2,}\b/g))out.push(m[0]);
 return uniq(out);
}
function numbers(text){
 const dateParts=new Set(dates(text).flatMap(d=>d.split('-').map(cleanNumber))),ys=new Set(years(text).map(cleanNumber));
 return uniq([...text.matchAll(/(?<![A-Za-z])\d[\d,]*(?:\.\d+)?(?![A-Za-z])/g)].map(m=>cleanNumber(m[0])).filter(v=>!ys.has(v)&&!dateParts.has(v)));
}
function constraints(text){
 const out=[];
 const re=/\b(at least|at most|no more than|no less than|exactly|maximum|max\.?|minimum|min\.?)\s*(?:of\s*)?(\d[\d,]*(?:\.\d+)?)(?:\s*(%|ms|seconds?|minutes?|hours?|days?|weeks?|months?|years?|kbps|mbps|gbps|kb|mb|gb|km|kg))?/gi;
 for(const m of text.matchAll(re))out.push((m[1].toLowerCase().replace(/\.$/,'')+' '+cleanNumber(m[2])+(m[3]?' '+m[3].toLowerCase():'')).replace(/\s+/g,' '));
 return uniq(out);
}
const categories=Object.freeze({date:dates,year:years,currencyAmount:currencies,unitValue:units,identifier:identifiers,number:numbers,constraint:constraints});
const labels=Object.freeze({date:'date',year:'year',currencyAmount:'currency amount',unitValue:'value with unit',identifier:'identifier',number:'number',constraint:'explicit numeric constraint'});
export function reviewSourceDetails(question,answer){
 if(typeof question!=='string'||typeof answer!=='string'||question.length>1000||answer.length>16000)return null;
 const transformed=transformation.test(question),hasConstraint=constraintSignal.test(question);
 if(!transformed&&!hasConstraint)return null;
 const findings=[];let sourceCount=0;
 for(const [category,extract] of Object.entries(categories)){
  const source=extract(question),result=extract(answer);sourceCount+=source.length;
  if(!source.length)continue;
  const missing=source.filter(x=>!result.includes(x)),additional=result.filter(x=>!source.includes(x));
  for(const value of missing)findings.push(Object.freeze({category,label:labels[category],value,state:additional.length?'conflict':'review',reason:additional.length?'Source value is missing while a different '+labels[category]+' appears in the answer.':'Source value was not found in the answer; this may be an intentional omission or reformatting.'}));
  for(const value of additional)if(!missing.length)findings.push(Object.freeze({category,label:labels[category],value,state:'review',reason:'Answer contains an additional '+labels[category]+' not found in the source.'}));
 }
 const qualitative=hasConstraint?uniq([...question.matchAll(/\b(?:only|must|do not|don't|without)\b[^.!?\n]{0,100}/gi)].map(m=>m[0].trim())):[];
 for(const value of qualitative)if(!answer.toLowerCase().includes(value.toLowerCase()))findings.push(Object.freeze({category:'constraint',label:'qualitative constraint',value,state:'review',reason:'Constraint meaning cannot be verified safely by literal matching; review the answer against the instruction.'}));
 if(!sourceCount&&!findings.length)return null;
 return Object.freeze({kind:'source-detail-review/v2',sourceCount,findings:Object.freeze(findings),conflicts:Object.freeze(findings.filter(x=>x.state==='conflict')),reviews:Object.freeze(findings.filter(x=>x.state==='review'))});
}
)return 'USD';if(value==='€')return 'EUR';if(value==='£')return 'GBP';if(value==='¥')return 'JPY';if(value==='₹')return 'INR';
 if(/^रु\.?$/u.test(value))return 'NPR';
 if(/^RS\.?$/i.test(value))return 'RS';
 return null;
};
function currencies(text){
 const out=[];
 for(const m of text.matchAll(/(?:\b(NPR|USD|EUR|GBP|JPY|INR|Rs\.?)\s*|(रु\.?)\s*|([$€£¥₹])\s*)(\d[\d,]*(?:\.\d+)?)/giu)){const code=currencyCode(m[1]??m[2]??m[3]);if(code)out.push(code+':'+cleanNumber(m[4]));}
 for(const m of text.matchAll(/\b(\d[\d,]*(?:\.\d+)?)\s*(NPR|USD|EUR|GBP|JPY|INR)\b/gi))out.push(currencyCode(m[2])+':'+cleanNumber(m[1]));
 return uniq(out);
}
function units(text){
 const out=[];
 const re=/\b(\d[\d,]*(?:\.\d+)?)\s*(%|ms|milliseconds?|seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|months?|years?|bps|kbps|mbps|gbps|kb|mb|gb|tb|mm|cm|km|kg|g|°c|°f)\b/gi;
 for(const m of text.matchAll(re))out.push(cleanNumber(m[1])+' '+m[2].toLowerCase().replace(/s$/,''));
 return uniq(out);
}
function identifiers(text){
 const out=[];
 for(const m of text.matchAll(/\b(?:id|invoice|ticket|user(?:name)?|account|model|ref(?:erence)?|code)\s*[:#-]?\s*([A-Za-z0-9][A-Za-z0-9._:/-]{2,80})\b/gi))out.push(m[1]);
 for(const m of text.matchAll(/\b[A-Za-z]{2,}[A-Za-z0-9]*[-_/][A-Za-z0-9._/-]{2,}\b/g))out.push(m[0]);
 return uniq(out);
}
function numbers(text){
 const dateParts=new Set(dates(text).flatMap(d=>d.split('-').map(cleanNumber))),ys=new Set(years(text).map(cleanNumber));
 return uniq([...text.matchAll(/(?<![A-Za-z])\d[\d,]*(?:\.\d+)?(?![A-Za-z])/g)].map(m=>cleanNumber(m[0])).filter(v=>!ys.has(v)&&!dateParts.has(v)));
}
function constraints(text){
 const out=[];
 const re=/\b(at least|at most|no more than|no less than|exactly|maximum|max\.?|minimum|min\.?)\s*(?:of\s*)?(\d[\d,]*(?:\.\d+)?)(?:\s*(%|ms|seconds?|minutes?|hours?|days?|weeks?|months?|years?|kbps|mbps|gbps|kb|mb|gb|km|kg))?/gi;
 for(const m of text.matchAll(re))out.push((m[1].toLowerCase().replace(/\.$/,'')+' '+cleanNumber(m[2])+(m[3]?' '+m[3].toLowerCase():'')).replace(/\s+/g,' '));
 return uniq(out);
}
const categories=Object.freeze({date:dates,year:years,currencyAmount:currencies,unitValue:units,identifier:identifiers,number:numbers,constraint:constraints});
const labels=Object.freeze({date:'date',year:'year',currencyAmount:'currency amount',unitValue:'value with unit',identifier:'identifier',number:'number',constraint:'explicit numeric constraint'});
export function reviewSourceDetails(question,answer){
 if(typeof question!=='string'||typeof answer!=='string'||question.length>1000||answer.length>16000)return null;
 const transformed=transformation.test(question),hasConstraint=constraintSignal.test(question);
 if(!transformed&&!hasConstraint)return null;
 const findings=[];let sourceCount=0;
 for(const [category,extract] of Object.entries(categories)){
  const source=extract(question),result=extract(answer);sourceCount+=source.length;
  if(!source.length)continue;
  const missing=source.filter(x=>!result.includes(x)),additional=result.filter(x=>!source.includes(x));
  for(const value of missing)findings.push(Object.freeze({category,label:labels[category],value,state:additional.length?'conflict':'review',reason:additional.length?'Source value is missing while a different '+labels[category]+' appears in the answer.':'Source value was not found in the answer; this may be an intentional omission or reformatting.'}));
  for(const value of additional)if(!missing.length)findings.push(Object.freeze({category,label:labels[category],value,state:'review',reason:'Answer contains an additional '+labels[category]+' not found in the source.'}));
 }
 const qualitative=hasConstraint?uniq([...question.matchAll(/\b(?:only|must|do not|don't|without)\b[^.!?\n]{0,100}/gi)].map(m=>m[0].trim())):[];
 for(const value of qualitative)if(!answer.toLowerCase().includes(value.toLowerCase()))findings.push(Object.freeze({category:'constraint',label:'qualitative constraint',value,state:'review',reason:'Constraint meaning cannot be verified safely by literal matching; review the answer against the instruction.'}));
 if(!sourceCount&&!findings.length)return null;
 return Object.freeze({kind:'source-detail-review/v2',sourceCount,findings:Object.freeze(findings),conflicts:Object.freeze(findings.filter(x=>x.state==='conflict')),reviews:Object.freeze(findings.filter(x=>x.state==='review'))});
}
