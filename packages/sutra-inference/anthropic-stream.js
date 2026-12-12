// Narrow Claude Messages SSE profile: text and caller-side tool_use only.
// See https://platform.claude.com/docs/en/build-with-claude/streaming
// Do not resume, splice, or expose unvalidated partial content.
import {readSse,stop,plain} from './protocol.js';
import {parseUniqueJson} from '../sutra-runtime/strict-json.js';
const modelOk=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/.test(v);
const tokenCount=v=>Number.isSafeInteger(v)&&v>=0&&v<=1000000;
export async function readAnthropicStream(response,{signal,onProgress}={}){
 let message=null,active=null,reason=null,events=0,contentChars=0,toolFragments=0;
 const blocks=[],ids=new Set(),usage={};
 const updateUsage=raw=>{
  if(raw===undefined)return;
  if(!plain(raw))stop('STREAM_SHAPE');
  for(const k of ['input_tokens','output_tokens','cache_creation_input_tokens','cache_read_input_tokens']){
   if(raw[k]===undefined)continue;
   if(!tokenCount(raw[k])||usage[k]!==undefined&&raw[k]<usage[k])stop('USAGE_INCONSISTENT');
   usage[k]=raw[k];
  }
 };
 const observe=()=>{try{onProgress?.(Object.freeze({events,contentChars,toolFragments}));}catch{}};
 for await(const {data:d} of readSse(response,{signal,profile:'anthropic'})){
  if(signal?.aborted)stop('CANCELLED');
  if(++events>16384)stop('STREAM_SIZE');
  if(d.type==='ping'){observe();continue;}
  if(d.type==='message_start'){
   if(message||!plain(d.message)||d.message.type!=='message'||d.message.role!=='assistant'||!modelOk(d.message.model)||!Array.isArray(d.message.content)||d.message.content.length||d.message.stop_reason!==null)stop('STREAM_SHAPE');
   message=d.message;updateUsage(message.usage);
  }else{
   if(!message)stop('STREAM_SHAPE');
   if(d.type==='content_block_start'){
    if(active||reason||blocks.length>=24||d.index!==blocks.length||!plain(d.content_block))stop('STREAM_SHAPE');
    const b=d.content_block;
    if(b.type==='text'&&typeof b.text==='string'){active={type:'text',text:b.text};contentChars+=b.text.length;}
    else if(b.type==='tool_use'&&typeof b.id==='string'&&b.id.length>0&&b.id.length<=100&&!ids.has(b.id)&&/^[A-Za-z0-9_]{1,80}$/.test(b.name??'')&&plain(b.input)&&Object.keys(b.input).length===0&&ids.size<2){ids.add(b.id);active={type:'tool_use',id:b.id,name:b.name,partial:''};}
    else stop('STREAM_SHAPE');
   }else if(d.type==='content_block_delta'){
    if(!active||reason||d.index!==blocks.length||!plain(d.delta))stop('STREAM_SHAPE');
    if(active.type==='text'&&d.delta.type==='text_delta'&&typeof d.delta.text==='string'){active.text+=d.delta.text;contentChars+=d.delta.text.length;}
    else if(active.type==='tool_use'&&d.delta.type==='input_json_delta'&&typeof d.delta.partial_json==='string'){active.partial+=d.delta.partial_json;toolFragments++;if(active.partial.length>8000)stop('OUTPUT_SIZE');}
    else stop('STREAM_SHAPE');
   }else if(d.type==='content_block_stop'){
    if(!active||reason||d.index!==blocks.length)stop('STREAM_SHAPE');
    if(active.type==='tool_use'){
     let input;try{input=active.partial?parseUniqueJson(active.partial,{maxChars:8000,maxDepth:16}):{};}catch{stop('TOOL_SHAPE');}
     if(!plain(input))stop('TOOL_SHAPE');blocks.push({type:'tool_use',id:active.id,name:active.name,input});
    }else blocks.push(active);
    active=null;
   }else if(d.type==='message_delta'){
    if(active||!blocks.length||!plain(d.delta)||!['end_turn','tool_use','stop_sequence'].includes(d.delta.stop_reason??reason))stop('INCOMPLETE_RESULT');
    if(d.delta.stop_reason!=null){if(reason&&reason!==d.delta.stop_reason)stop('STREAM_SHAPE');reason=d.delta.stop_reason;}
    updateUsage(d.usage);
   }else if(d.type==='message_stop'){
    if(active||!reason||!blocks.length)stop('INCOMPLETE_RESULT');
    observe();return {type:'message',role:'assistant',model:message.model,content:blocks,stop_reason:reason,usage};
   }else stop('STREAM_EVENT');
  }
  if(contentChars>16000)stop('OUTPUT_SIZE');observe();
 }
 stop('INCOMPLETE_STREAM');
}
