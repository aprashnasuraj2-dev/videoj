// Cumulative disclosure accounting. Stores counts and recipient identifiers only;
// never the disclosed values themselves. Reservations are conservative and non-refundable.
export class DisclosureBudgetError extends Error{
 constructor(code){super('Disclosure budget refused ('+code+').');this.name='DisclosureBudgetError';this.code=code;}
}
const fail=code=>{throw new DisclosureBudgetError(code);};
export const DISCLOSURE_CLASSES=Object.freeze(['metadata','source_text','raw_binding','derived_result','private_field']);
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const closed=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x))&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{const d=Object.getOwnPropertyDescriptor(x,k);return d?.enumerable&&Object.hasOwn(d,'value');});
const bounded=(x,max)=>int(x,0,max)?x:fail('LIMITS');
export function createDisclosureBudget({maxBytes,maxFields,perRecipientBytes,perRecipientFields,maxClassBytes,maxRecipients=4096}={}){
 if(!int(maxBytes,1,1_000_000_000)||!int(maxFields,1,1_000_000)||!int(perRecipientBytes,1,maxBytes)||!int(perRecipientFields,1,maxFields)||!closed(maxClassBytes,DISCLOSURE_CLASSES)||!int(maxRecipients,1,4096))fail('LIMITS');
 const classLimits=Object.create(null);for(const k of DISCLOSURE_CLASSES)classLimits[k]=bounded(maxClassBytes[k],maxBytes);
 const total={bytes:0,fields:0},classes=Object.fromEntries(DISCLOSURE_CLASSES.map(k=>[k,{bytes:0,fields:0}])),recipients=new Map();let sequence=0;
 function reserve(request={}){
  if(!closed(request,['recipient','bytes','fields','exposureClass']))fail('REQUEST');
  const {recipient,bytes,fields,exposureClass}=request;
  if(typeof recipient!=='string'||!recipient.length||recipient.length>1024||/[\ud800-\udfff]/u.test(recipient)||/[\u0000-\u001f\u007f]/.test(recipient)||!int(bytes,0,maxBytes)||!int(fields,1,maxFields)||!DISCLOSURE_CLASSES.includes(exposureClass))fail('REQUEST');
  if(!recipients.has(recipient)&&recipients.size>=maxRecipients)fail('RECIPIENT_LIMIT');
  const prior=recipients.get(recipient)??{bytes:0,fields:0},byClass=classes[exposureClass];
  if(total.bytes+bytes>maxBytes||total.fields+fields>maxFields||prior.bytes+bytes>perRecipientBytes||prior.fields+fields>perRecipientFields||byClass.bytes+bytes>classLimits[exposureClass])fail('EXHAUSTED');
  total.bytes+=bytes;total.fields+=fields;prior.bytes+=bytes;prior.fields+=fields;byClass.bytes+=bytes;byClass.fields+=fields;recipients.set(recipient,prior);sequence++;
  return Object.freeze({sequence,recipient,exposureClass,bytes,fields,state:'charged',qualification:'Conservative cumulative exposure reservation; not proof that a remote recipient retained or processed the bytes.'});
 }
 function snapshot(){return Object.freeze({limits:Object.freeze({maxBytes,maxFields,perRecipientBytes,perRecipientFields,maxRecipients,maxClassBytes:Object.freeze({...classLimits})}),used:Object.freeze({...total}),classes:Object.freeze(Object.fromEntries(DISCLOSURE_CLASSES.map(k=>[k,Object.freeze({...classes[k]})]))),recipients:Object.freeze([...recipients].map(([recipient,v])=>Object.freeze({recipient,...v}))),sequence});}
 return Object.freeze({reserve,snapshot});
}
