// Request-scoped finite response profile. No resume, server requests,
// subscription, credentials, or implicit follow-up. Only the matching
// completed JSON-RPC result is admitted. Untrusted notifications are discarded.
import {parseUniqueJson} from './strict-json.js';
import {parseJsonRpcResult} from './bounded-response.js';
const encode=new TextEncoder();
export function parseMcpResponse(bytes,id,mediaType,invalid){
 if(mediaType==='application/json')return parseJsonRpcResult(bytes,id,invalid);
 if(mediaType!=='text/event-stream')return invalid('RESPONSE');
 let source;try{source=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{return invalid('JSON');}
 source=source.replace(/\r\n?/g,'\n');
 let result,frames=0,data=[],event='';
 for(const line of source.split('\n').slice(0,-1)){
  if(line===''){
   if(!data.length){event='';continue;}
   if(++frames>64||event&&event!=='message'||result!==undefined)return invalid('STREAM');
   const payload=data.join('\n');data=[];event='';
   if(!payload)continue;
   let message;try{message=parseUniqueJson(payload,{maxChars:32768,maxDepth:32});}catch{return invalid('JSON');}
   if(!message||typeof message!=='object'||Array.isArray(message)||message.jsonrpc!=='2.0')return invalid('RPC');
   if(!Object.hasOwn(message,'id')){
    if(!['notifications/progress','notifications/message'].includes(message.method)||Object.hasOwn(message,'result')||Object.hasOwn(message,'error'))return invalid('STREAM');
    continue;
   }
   result=parseJsonRpcResult(encode.encode(payload),id,invalid);continue;
  }
  if(line.startsWith(':'))continue;
  const i=line.indexOf(':'),field=i<0?line:line.slice(0,i),value=i<0?'':line.slice(i+1).replace(/^ /,'');
  if(field==='data')data.push(value);
  else if(field==='event')event=value;
  else if(field!=='id'&&field!=='retry')return invalid('STREAM');
 }
 if(data.length||result===undefined||!source.endsWith('\n\n'))return invalid('STREAM');
 return result;
}
