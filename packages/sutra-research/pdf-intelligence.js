// Full-document PDF intelligence for explicitly OCR-enabled research.
// All parser/raster/OCR binaries execute in a no-network Bubblewrap namespace.
// No OCR page is silently skipped: mixed/scanned documents above the fixed OCR
// page ceiling refuse rather than return a partial document.
import {spawn} from 'node:child_process';
import {digest} from './research-session.js';
import {PDF_INPUT_BYTES,PDF_OUTPUT_BYTES,sandboxProbeDocument} from './pdf-parser.js';

const fail=code=>Object.assign(Error('PDF intelligence refused: '+code),{code});
export const PDF_OCR_PAGE_LIMIT=12,PDF_WORD_LIMIT=100000,PDF_TABLE_LIMIT=100;
const MAX_BBOX_BYTES=2097152,MAX_RASTER_BYTES=8388608,MAX_TSV_BYTES=524288;
const XML_NUMBER=/^-?(?:\d+|\d+\.\d+|\.\d+)$/;
const binaries=Object.freeze({bbox:'/usr/bin/pdftotext',raster:'/usr/bin/pdftocairo',ocr:'/usr/bin/tesseract'});
const sharedBinds=Object.freeze([
 '--ro-bind','/usr/lib','/usr/lib','--ro-bind-try','/usr/lib64','/usr/lib64',
 '--ro-bind-try','/lib','/lib','--ro-bind-try','/lib64','/lib64',
 '--ro-bind-try','/usr/share/poppler','/usr/share/poppler',
 '--ro-bind-try','/usr/share/fonts','/usr/share/fonts','--ro-bind-try','/usr/share/fontconfig','/usr/share/fontconfig',
 '--ro-bind-try','/usr/share/tesseract-ocr','/usr/share/tesseract-ocr',
 '--ro-bind-try','/etc/fonts','/etc/fonts','--ro-bind-try','/etc/ld.so.cache','/etc/ld.so.cache'
]);
function pdf(body){if(!Buffer.isBuffer(body)||body.length<8||body.length>PDF_INPUT_BYTES||!body.subarray(0,5).equals(Buffer.from('%PDF-')))throw fail('PDF_INPUT');}
function finite(x,min=0,max=20000){return Number.isFinite(x)&&x>=min&&x<=max&&!Object.is(x,-0);}
function number(text){if(typeof text!=='string'||!XML_NUMBER.test(text))throw fail('BBOX_NUMBER');const n=Number(text);if(!finite(n))throw fail('BBOX_NUMBER');return n;}
function decodeXml(text){
 if(typeof text!=='string'||text.length>8192)throw fail('BBOX_TEXT');
 return text.replace(/&(?:#(x[0-9a-fA-F]+|\d+)|amp|lt|gt|quot|apos);/g,(m,n)=>{
  if(n){const cp=n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):parseInt(n,10);if(!Number.isInteger(cp)||cp<0||cp>0x10ffff||cp>=0xd800&&cp<=0xdfff)return '\uFFFD';return String.fromCodePoint(cp);}
  return ({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'"})[m]??m;
 });
}
function bwrap(binary){
 return [
  '--as=536870912','--cpu=12','--fsize=12582912','--nofile=64','--nproc=32','--','/usr/bin/bwrap',
  '--unshare-user','--unshare-pid','--unshare-net','--unshare-ipc','--unshare-uts','--disable-userns',
  '--new-session','--die-with-parent','--cap-drop','ALL','--clearenv',
  '--ro-bind',binary,binary,...sharedBinds,
  '--proc','/proc','--dev','/dev','--size','33554432','--tmpfs','/tmp','--chdir','/tmp',
  '--setenv','PATH','/usr/bin','--setenv','LANG','C.UTF-8','--setenv','HOME','/tmp',
  '--',binary
 ];
}
function sandbox(kind,args,input,{signal,spawnProcess=spawn,maxBytes,timeoutMs=15000}={}){
 const binary=binaries[kind];if(!binary||!Array.isArray(args)||!Buffer.isBuffer(input)||!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>MAX_RASTER_BYTES)throw fail('TOOL_CONFIG');
 const active=signal?AbortSignal.any([signal,AbortSignal.timeout(timeoutMs)]):AbortSignal.timeout(timeoutMs);
 return new Promise((resolve,reject)=>{
  if(active.aborted){reject(fail('PDF_CANCELLED'));return;}
  let child,done=false,total=0,err=0;const chunks=[];
  const finish=(e,v)=>{if(done)return;done=true;active.removeEventListener('abort',cancel);if(e){try{child?.kill('SIGKILL');}catch{}reject(e);}else resolve(v);};
  const cancel=()=>finish(fail('PDF_CANCELLED_OR_TIMEOUT'));active.addEventListener('abort',cancel,{once:true});
  try{
   child=spawnProcess('/usr/bin/prlimit',[...bwrap(binary),...args],{shell:false,stdio:['pipe','pipe','pipe'],env:{PATH:'/usr/bin:/bin',LANG:'C.UTF-8'},cwd:'/tmp',windowsHide:true});
   child.on('error',()=>finish(fail('PDF_INTELLIGENCE_SANDBOX')));
   child.stdin.on('error',()=>finish(fail('PDF_INPUT_PIPE')));
   child.stdout.on('error',()=>finish(fail('PDF_OUTPUT_PIPE')));
   child.stderr.on('error',()=>finish(fail('PDF_OUTPUT_PIPE')));
   child.stdout.on('data',chunk=>{if(done)return;total+=chunk.length;if(total>maxBytes){finish(fail('PDF_INTELLIGENCE_OUTPUT_LIMIT'));return;}chunks.push(chunk);});
   child.stderr.on('data',chunk=>{err+=chunk.length;if(err>32768)finish(fail('PDF_DIAGNOSTIC_LIMIT'));});
   child.on('close',(code,terminationSignal)=>{if(done)return;if(code!==0||terminationSignal){finish(fail('PDF_INTELLIGENCE_TOOL'));return;}finish(null,Buffer.concat(chunks,total));});
   if(active.aborted){cancel();return;}child.stdin.end(input);
  }catch{finish(fail('PDF_INTELLIGENCE_SANDBOX'));}
 });
}
export async function runSandboxedPdfBbox(body,{signal,spawnProcess=spawn}={}){
 pdf(body);return sandbox('bbox',['-bbox-layout','-enc','UTF-8','-','-'],body,{signal,spawnProcess,maxBytes:MAX_BBOX_BYTES});
}
export async function runSandboxedPdfRaster(body,page,{signal,spawnProcess=spawn}={}){
 pdf(body);if(!Number.isSafeInteger(page)||page<1||page>200)throw fail('PDF_PAGE');
 return sandbox('raster',['-png','-singlefile','-f',String(page),'-l',String(page),'-r','144','-','-'],body,{signal,spawnProcess,maxBytes:MAX_RASTER_BYTES,timeoutMs:20000});
}
export async function runSandboxedOcrTsv(image,{signal,spawnProcess=spawn}={}){
 if(!Buffer.isBuffer(image)||image.length<16||image.length>MAX_RASTER_BYTES)throw fail('OCR_INPUT');
 return sandbox('ocr',['stdin','stdout','-l','eng','--psm','6','--dpi','144','tsv'],image,{signal,spawnProcess,maxBytes:MAX_TSV_BYTES,timeoutMs:20000});
}
function parseBboxAttrs(tag){
 const attrs={};for(const m of tag.matchAll(/\b(width|height|xMin|yMin|xMax|yMax)="([^"]+)"/g)){if(Object.hasOwn(attrs,m[1]))throw fail('BBOX_XML');attrs[m[1]]=number(m[2]);}return attrs;
}
export function parsePdfBbox(output){
 const text=Buffer.isBuffer(output)?new TextDecoder('utf-8',{fatal:true}).decode(output):output;
 if(typeof text!=='string'||Buffer.byteLength(text)>MAX_BBOX_BYTES||!/<doc\b/.test(text))throw fail('BBOX_XML');
 const pages=[];let words=0,pageNo=0;
 for(const p of text.matchAll(/<page\b([^>]*)>([\s\S]*?)<\/page>/g)){
  pageNo++;if(pageNo>200)throw fail('PDF_PAGE_LIMIT');const a=parseBboxAttrs(p[1]);
  if(!finite(a.width,1)||!finite(a.height,1))throw fail('BBOX_PAGE');
  const row={page:pageNo,width:a.width,height:a.height,words:[]};
  for(const w of p[2].matchAll(/<word\b([^>]*)>([\s\S]*?)<\/word>/g)){
   if(++words>PDF_WORD_LIMIT)throw fail('PDF_WORD_LIMIT');const b=parseBboxAttrs(w[1]),value=decodeXml(w[2].replace(/<[^>]*>/g,''));
   if(!value.trim())continue;
   if(![b.xMin,b.yMin,b.xMax,b.yMax].every(Number.isFinite)||b.xMin<0||b.yMin<0||b.xMax<=b.xMin||b.yMax<=b.yMin||b.xMax>a.width+1||b.yMax>a.height+1)throw fail('BBOX_COORDINATE');
   row.words.push({text:value,x:b.xMin,y:b.yMin,width:b.xMax-b.xMin,height:b.yMax-b.yMin,source:'pdf_text'});
  }
  pages.push(row);
 }
 if(!pages.length)throw fail('BBOX_XML');return pages;
}
export function parseOcrTsv(output,page){
 const text=Buffer.isBuffer(output)?new TextDecoder('utf-8',{fatal:true}).decode(output):output;
 if(typeof text!=='string'||Buffer.byteLength(text)>MAX_TSV_BYTES)throw fail('OCR_TSV');
 const lines=text.replace(/\r/g,'').split('\n');if(lines.length<2||lines[0]!=='level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext')throw fail('OCR_TSV');
 let imageWidth=null,imageHeight=null;const words=[];
 for(let i=1;i<lines.length;i++){
  if(!lines[i])continue;const f=lines[i].split('\t');if(f.length<12)throw fail('OCR_TSV');
  const nums=f.slice(0,11).map((v,j)=>j===10?Number(v):Number.parseInt(v,10));if(nums.some(Number.isNaN))throw fail('OCR_TSV');
  const level=nums[0],left=nums[6],top=nums[7],width=nums[8],height=nums[9],conf=nums[10];
  if(level===1){if(width<=0||height<=0)throw fail('OCR_TSV');imageWidth=width;imageHeight=height;continue;}
  if(level!==5)continue;const value=f.slice(11).join('\t').trim();if(!value)continue;
  if(!Number.isInteger(left)||!Number.isInteger(top)||!Number.isInteger(width)||!Number.isInteger(height)||left<0||top<0||width<=0||height<=0||!Number.isFinite(conf)||conf<-1||conf>100)throw fail('OCR_TSV');
  words.push({text:value,left,top,width,height,confidence:conf});
 }
 if(!imageWidth||!imageHeight)throw fail('OCR_TSV');
 const sx=page.width/imageWidth,sy=page.height/imageHeight;
 return words.map(w=>({text:w.text,x:w.left*sx,y:w.top*sy,width:w.width*sx,height:w.height*sy,source:'ocr',confidence:w.confidence}));
}
const median=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[Math.floor(s.length/2)]:0;};
function linesFor(words){
 const sorted=[...words].sort((a,b)=>a.y+a.height/2-(b.y+b.height/2)||a.x-b.x),heights=sorted.map(w=>w.height),tol=Math.max(2,median(heights)*0.45),lines=[];
 for(const word of sorted){
  const cy=word.y+word.height/2,last=lines.at(-1);
  if(!last||Math.abs(cy-last.cy)>tol)lines.push({cy,words:[word]});
  else{last.words.push(word);last.cy=(last.cy*(last.words.length-1)+cy)/last.words.length;}
 }
 for(const line of lines)line.words.sort((a,b)=>a.x-b.x);return lines;
}
function unionBox(items){
 const x=Math.min(...items.map(w=>w.x)),y=Math.min(...items.map(w=>w.y)),right=Math.max(...items.map(w=>w.x+w.width)),bottom=Math.max(...items.map(w=>w.y+w.height));
 return {x,y,width:right-x,height:bottom-y};
}
function renderPages(pages){
 let text='',global=0;const pageMap=[],spans=[];
 for(let pi=0;pi<pages.length;pi++){
  const page=pages[pi],start=global,ls=linesFor(page.words);
  for(let li=0;li<ls.length;li++){
   for(let wi=0;wi<ls[li].words.length;wi++){
    if(wi){text+=' ';global++;}
    const w=ls[li].words[wi],s=global;text+=w.text;global+=w.text.length;
    spans.push(Object.freeze({page:page.page,startOffset:s,endOffset:global,coordinateSystem:'pdf-points-top-left',bbox:Object.freeze({x:w.x,y:w.y,width:w.width,height:w.height}),source:w.source,...(w.confidence===undefined?{}:{confidence:w.confidence})}));
   }
   if(li<ls.length-1){text+='\n';global++;}
  }
  pageMap.push(Object.freeze({page:page.page,startOffset:start,endOffset:global,width:page.width,height:page.height,coordinateSystem:'pdf-points-top-left'}));
  if(pi<pages.length-1){text+='\f';global++;}
 }
 if(Buffer.byteLength(text)>PDF_OUTPUT_BYTES)throw fail('PDF_OUTPUT_LIMIT');
 return {text,pageMap:Object.freeze(pageMap),spans:Object.freeze(spans)};
}
function tableRows(page){
 const gap=Math.max(18,page.width*0.025),rows=[];
 for(const line of linesFor(page.words)){
  const cells=[];let current=[];
  for(const w of line.words){
   if(current.length&&w.x-(current.at(-1).x+current.at(-1).width)>gap){cells.push(current);current=[];}current.push(w);
  }
  if(current.length)cells.push(current);
  if(cells.length>=2&&cells.length<=12&&cells.every(c=>c.length<=8))rows.push(cells);
 }
 return rows;
}
function tableCandidates(pages){
 const out=[];
 for(const page of pages){
  const rows=tableRows(page);let group=[];
  const flush=()=>{if(group.length<2){group=[];return;}const count=group[0].length;if(!group.every(r=>r.length===count)){group=[];return;}
   const starts=group.map(r=>r.map(c=>c[0].x)),tol=Math.max(12,page.width*0.02);
   if(starts.slice(1).some(row=>row.some((x,i)=>Math.abs(x-starts[0][i])>tol))){group=[];return;}
   const cells=group.map(r=>Object.freeze(r.map(c=>Object.freeze({text:c.map(w=>w.text).join(' '),bbox:Object.freeze(unionBox(c))}))));
   out.push(Object.freeze({page:page.page,kind:'coordinate_table_candidate',method:'aligned-gap-heuristic/v1',bbox:Object.freeze(unionBox(group.flat(2))),rows:Object.freeze(cells),semanticAuthority:'NONE'}));group=[];
  };
  for(const row of rows){if(group.length&&row.length!==group[0].length)flush();group.push(row);if(group.length>=50)flush();}flush();
  if(out.length>PDF_TABLE_LIMIT)throw fail('PDF_TABLE_LIMIT');
 }
 return Object.freeze(out);
}
export function verifyPdfSpan(span,doc){
 if(!span||!doc||doc.mediaType!=='application/pdf'||!Array.isArray(doc.spans)||typeof doc.text!=='string'||doc.textDigest!==digest(doc.text))return false;
 if(span.coordinateSystem!=='pdf-points-top-left'||!Number.isSafeInteger(span.page)||!Number.isSafeInteger(span.startOffset)||!Number.isSafeInteger(span.endOffset)||span.endOffset<=span.startOffset)return false;
 const exact=doc.spans.find(x=>x.page===span.page&&x.startOffset===span.startOffset&&x.endOffset===span.endOffset);
 return !!exact&&JSON.stringify(exact)===JSON.stringify(span)&&doc.text.slice(span.startOffset,span.endOffset).length>0;
}
export async function extractPdfIntelligence(body,url,{signal,bbox=runSandboxedPdfBbox,raster=runSandboxedPdfRaster,ocr=runSandboxedOcrTsv}={}){
 pdf(body);if(signal?.aborted)throw fail('PDF_CANCELLED');
 const pages=parsePdfBbox(await bbox(body,{signal}));
 const needs=pages.filter(p=>p.words.length<5||p.words.reduce((n,w)=>n+w.text.length,0)<20);
 if(needs.length>PDF_OCR_PAGE_LIMIT)throw fail('PDF_OCR_PAGE_LIMIT');
 for(const page of needs){
  if(signal?.aborted)throw fail('PDF_CANCELLED');
  const image=await raster(body,page.page,{signal}),ocrWords=parseOcrTsv(await ocr(image,{signal}),page);
  if(ocrWords.length)page.words=ocrWords;
 }
 const rendered=renderPages(pages);if(!rendered.text.trim())throw fail('PDF_OUTPUT');
 const ocrPages=pages.filter(p=>p.words.some(w=>w.source==='ocr')).map(p=>p.page);
 const tables=tableCandidates(pages);
 return Object.freeze({
  url,mediaType:'application/pdf',rawDigest:digest(body),textDigest:digest(rendered.text),text:rendered.text,links:Object.freeze([]),
  pageMap:rendered.pageMap,spans:rendered.spans,tables,parser:'linux-bwrap-poppler-tesseract/v1',retrievedAt:new Date().toISOString(),
  metadata:Object.freeze({ocr:ocrPages.length?'performed_bounded_full_pages':'not_needed',ocrPages:Object.freeze(ocrPages),ocrPageLimit:PDF_OCR_PAGE_LIMIT,tableExtraction:'aligned coordinate candidates; semantic table interpretation unverified',coordinates:'pdf-points-top-left'})
 });
}
export async function probePdfIntelligenceSandbox({signal,bbox=runSandboxedPdfBbox,raster=runSandboxedPdfRaster,ocr=runSandboxedOcrTsv}={}){
 try{
  const body=sandboxProbeDocument(),pages=parsePdfBbox(await bbox(body,{signal}));if(pages.length!==1||!pages[0].words.some(w=>/SUTRA/.test(w.text)))throw fail('PDF_INTELLIGENCE_PROBE');
  const image=await raster(body,1,{signal}),tsv=await ocr(image,{signal}),words=parseOcrTsv(tsv,pages[0]).map(w=>w.text).join(' ');
  if(!/SUTRA/i.test(words)||!/probe/i.test(words))throw fail('PDF_INTELLIGENCE_PROBE');
 }catch{throw fail('PDF_INTELLIGENCE_SANDBOX');}
 return true;
}
