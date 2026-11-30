import {validateSourceProvenance} from '../../../packages/sutra-knowledge/source-provenance.js';
const encoder=new TextEncoder(),pin=/^sha256:[a-f0-9]{64}$/;
const fail=code=>{throw Error('BROWSER_WEB_HANDOFF_'+code);};
async function digest(text){return 'sha256:'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(text))),b=>b.toString(16).padStart(2,'0')).join('');}
export async function prepareBrowserWebSourceCandidate(source){
 if(!source||source.schema!=='sutra-browser-source/v1'||source.truthStatus!=='unverified'||source.verification!=='retrieved_source_claim'||source.operation!=='fetch'&&source.operation!=='read')fail('SOURCE');
 const snapshot=JSON.stringify(source);if(snapshot.length>524288)fail('SOURCE_SIZE');
 const s=JSON.parse(snapshot),text=s.text;
 if(typeof text!=='string'||!text.trim()||text.length>16384||encoder.encode(text).length>16384||/[\r\u0000\ud800-\udfff]/u.test(text))fail('SOURCE_TEXT');
 if(!pin.test(s.rawDigest)||!pin.test(s.textDigest)||await digest(text)!==s.textDigest)fail('SOURCE_DIGEST');
 for(const raw of [s.requestedUrl,s.finalUrl]){
  let u;try{u=new URL(raw);}catch{fail('SOURCE_URL');}
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)fail('SOURCE_URL');
 }
 if(typeof s.parser!=='string'||!s.parser||typeof s.mediaType!=='string'||typeof s.retrievedAt!=='string'||!Number.isFinite(Date.parse(s.retrievedAt)))fail('SOURCE_META');
 const reportPin=await digest(snapshot);
 const provenance=validateSourceProvenance({version:1,reportPin,documentId:'browser_source',sourceDigest:s.textDigest,rawDigest:s.rawDigest,requestedUrl:s.requestedUrl,finalUrl:s.finalUrl,retrievedAt:s.retrievedAt,mediaType:s.mediaType,parser:s.parser,extractionTruncated:s.extractionTruncated===true,pages:[],passages:[]},text,s.textDigest);
 Object.freeze(provenance.pages);Object.freeze(provenance.passages);Object.freeze(provenance);
 return Object.freeze({selection:null,provenance,id:'research_'+s.textDigest.slice(7,39),lineage:'unverified_external',text,sourceId:'browser_source',sourceDigest:s.textDigest,reportPin,url:s.finalUrl,extractionTruncated:s.extractionTruncated===true,truthStatus:'UNVERIFIED',adoption:'NONE'});
}
