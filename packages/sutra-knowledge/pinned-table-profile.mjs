// Bounded source-pinned tabular profile. Descriptive only: neither random
// assignment nor causal identification is inferred from a group label.
import {createHash} from 'node:crypto';
const fail=code=>{throw Object.assign(Error('Statistical profile refused ('+code+').'),{code});};
const pin=s=>'sha256:'+createHash('sha256').update(s,'utf8').digest('hex');
const label=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(x);
const SCALE=1000000n;
function decimal(x){
 if(typeof x!=='string'||! /^-?(?:0|[1-9][0-9]{0,8})(?:\.[0-9]{1,6})?$/.test(x))fail('DECIMAL');
 const negative=x.startsWith('-'),[whole,fraction='']=x.replace(/^-/,'').split('.');
 const v=BigInt(whole)*SCALE+BigInt(fraction.padEnd(6,'0'));
 if(negative&&v===0n)fail('DECIMAL');return negative?-v:v;
}
function ratio(n,d){
 if(d<=0n)fail('RATIO');let a=n<0n?-n:n,b=d;while(b){[a,b]=[b,a%b];}return {n:String(n/a),d:String(d/a)};
}
function group(rows,lo,hi){
 const values=rows.filter(r=>r.value!==null).map(r=>r.value).sort((a,b)=>a<b?-1:a>b?1:0);
 const n=BigInt(values.length),total=BigInt(rows.length),missing=total-n;
 const s=values.reduce((a,b)=>a+b,0n),sq=values.reduce((a,b)=>a+b*b,0n);
 const median=n?ratio(values[Number((n-1n)/2n)]+values[Number(n/2n)],2n*SCALE):null;
 return {total:Number(total),observed:Number(n),missing:Number(missing),missingFraction:ratio(missing,total),
 mean:n?ratio(s,n*SCALE):null,median,min:n?ratio(values[0],SCALE):null,max:n?ratio(values.at(-1),SCALE):null,
 sampleVariance:n>1n?ratio(n*sq-s*s,n*(n-1n)*SCALE*SCALE):null,
 meanLower:ratio(s+missing*lo,total*SCALE),meanUpper:ratio(s+missing*hi,total*SCALE)};
}
const subtract=(a,b)=>ratio(BigInt(a.n)*BigInt(b.d)-BigInt(b.n)*BigInt(a.d),BigInt(a.d)*BigInt(b.d));
export function profilePinnedTable(sourceText,sourcePin,{unit,condition,lower,upper,referenceGroup,comparisonGroup}={}){
 if(typeof sourceText!=='string'||sourceText.length>262144||sourcePin!==pin(sourceText))fail('SOURCE_PIN');
 if(![unit,condition,referenceGroup,comparisonGroup].every(label)||referenceGroup===comparisonGroup)fail('METADATA');
 const lo=decimal(lower),hi=decimal(upper);if(lo>hi)fail('SUPPORT');
 // Restricted TSV dialect: exact ASCII tokens; LF only; blank value is missing.
 // Reject other formats instead of guessing how a spreadsheet was parsed.
 if(!/^[\x09\x0a\x20-\x7e]+$/.test(sourceText)||sourceText.includes('\r'))fail('FORMAT');
 const lines=sourceText.endsWith('\n')?sourceText.slice(0,-1).split('\n'):sourceText.split('\n');
 if(lines.shift()!=='id\tgroup\tvalue\tcondition'||lines.length<2||lines.length>4096)fail('FORMAT');
 const seen=new Set(),rows=[];let offset='id\tgroup\tvalue\tcondition\n'.length;
 for(const [i,line] of lines.entries()){
  const parts=line.split('\t');if(parts.length!==4)fail('ROW');
  const [id,g,value,c]=parts;
  if(!label(id)||seen.has(id)||![referenceGroup,comparisonGroup].includes(g)||c!==condition)fail('ROW');
  seen.add(id);const v=value===''?null:decimal(value);if(v!==null&&(v<lo||v>hi))fail('SUPPORT');
  const start=offset+id.length+1+g.length+1;
  rows.push({id,group:g,value:v,locator:{line:i+2,startOffset:start,endOffset:start+value.length,coordinateSystem:'utf16-source-text'}});
  offset+=line.length+1;
 }
 const ref=rows.filter(r=>r.group===referenceGroup),cmp=rows.filter(r=>r.group===comparisonGroup);
 if(!ref.length||!cmp.length)fail('GROUP');
 const a=group(ref,lo,hi),b=group(cmp,lo,hi);
 return {version:'sutra-pinned-table-profile/v1',sourcePin,unit,condition,support:{lower,upper},
 reference:{id:referenceGroup,...a},comparison:{id:comparisonGroup,...b},
 observedMeanDifference:a.mean&&b.mean?subtract(b.mean,a.mean):null,
 boundedMeanDifference:{lower:subtract(b.meanLower,a.meanUpper),upper:subtract(b.meanUpper,a.meanLower)},
 missingnessDifference:subtract(b.missingFraction,a.missingFraction),
 observations:rows.map(r=>({id:r.id,group:r.group,value:r.value===null?null:ratio(r.value,SCALE),locator:r.locator})),
 causalStatus:'NOT_IDENTIFIED',obligations:['sampling_frame','assignment_mechanism','confounding','measurement_validity','missingness_mechanism','support_validity']};
}
