// Optional OCR attachment for the existing SUTRA objective/evidence workflow.
// Adapted from the user-provided OCR lazy-load package. No image/OCR upload,
// hidden model call, result adoption, consent grant or persistence.
const MAX_BYTES=8*1024*1024,MAX_PIXELS=8_388_608,MAX_SOURCE=16384;
const E=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
const set=(button,enabled)=>{button.disabled=!enabled;};
function imageBounds(bytes,mediaType){
 const u16=(i,little=false)=>little?bytes[i]|bytes[i+1]<<8:bytes[i]<<8|bytes[i+1];
 const u24=i=>bytes[i]|bytes[i+1]<<8|bytes[i+2]<<16;
 const four=i=>String.fromCharCode(...bytes.subarray(i,i+4));
 if(mediaType==='image/png'){
  if(bytes.length<24||bytes[0]!==137||four(1)!=='PNG\r'||bytes[5]!==10||bytes[6]!==26||bytes[7]!==10||four(12)!=='IHDR')throw Error('OCR_SIGNATURE');
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  return [view.getUint32(16,false),view.getUint32(20,false)];
 }
 if(mediaType==='image/jpeg'){
  if(bytes.length<16||bytes[0]!==255||bytes[1]!==216)throw Error('OCR_SIGNATURE');
  const startOfFrame=new Set([0xC0,0xC1,0xC2,0xC3,0xC5,0xC6,0xC7,0xC9,0xCA,0xCB,0xCD,0xCE,0xCF]);
  let at=2;
  while(at+4<=bytes.length){
   if(bytes[at++]!==255)throw Error('OCR_JPEG_STRUCTURE');
   while(at<bytes.length&&bytes[at]===255)at++;
   const marker=bytes[at++];
   if(marker===0xD9||marker===0xDA)break;
   if(marker===0x01||marker>=0xD0&&marker<=0xD7)continue;
   if(at+2>bytes.length)break;
   const size=u16(at);at+=2;
   if(size<2||at+size-2>bytes.length)break;
   if(startOfFrame.has(marker)){
    if(size<7)throw Error('OCR_JPEG_STRUCTURE');
    return [u16(at+3),u16(at+1)];
   }
   at+=size-2;
  }
  throw Error('OCR_DIMENSIONS_UNAVAILABLE');
 }
 if(mediaType==='image/webp'){
  if(bytes.length<30||four(0)!=='RIFF'||four(8)!=='WEBP')throw Error('OCR_SIGNATURE');
  const kind=four(12);
  if(kind==='VP8X')return [1+u24(24),1+u24(27)];
  if(kind==='VP8L'){
   if(bytes[20]!==0x2F)throw Error('OCR_WEBP_STRUCTURE');
   return [1+(bytes[21]|(bytes[22]&63)<<8),1+((bytes[22]>>6)|(bytes[23]<<2)|((bytes[24]&15)<<10))];
  }
  if(kind==='VP8 '){
   if(bytes[23]!==0x9D||bytes[24]!==0x01||bytes[25]!==0x2A)throw Error('OCR_WEBP_STRUCTURE');
   return [u16(26,true)&0x3FFF,u16(28,true)&0x3FFF];
  }
  throw Error('OCR_WEBP_STRUCTURE');
 }
 throw Error('OCR_MEDIA_TYPE');
}
export async function validateOCRImage(file){
 if(!file||!Number.isSafeInteger(file.size)||file.size<24||file.size>MAX_BYTES||
    !['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('OCR_FILE_TYPE_OR_SIZE');
 const bytes=new Uint8Array(await file.slice(0,131072).arrayBuffer());
 const [width,height]=imageBounds(bytes,file.type);
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||
    width>MAX_PIXELS||height>MAX_PIXELS||width*height>MAX_PIXELS)throw Error('OCR_IMAGE_BOUNDS');
 return Object.freeze({bytes:file.size,mediaType:file.type,width,height});
}
export function reviewedOCRText(raw,{limit=MAX_SOURCE}={}){
 if(typeof raw!=='string'||!raw.trim()||raw.length>limit||/[\r\u0000\ud800-\udfff]/u.test(raw))throw Error('OCR_TEXT_BOUNDS');
 return raw.trim();
}
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
async function sourceId(file,text){
 // Source identity is scoped to original file bytes and raw machine-extracted text.
 const fileHash=hex(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()));
 const textHash=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(fileHash+':'+text)));
 return 'ocr_'+textHash.slice(0,32);
}
export function mountObjectiveOCR({objective,ingestSource}={}){
 if(!objective||typeof ingestSource!=='function')throw Error('OCR_HOST');
 const details=E('details');details.className='orb-ocr';
 const heading=E('summary','Image OCR');heading.setAttribute('aria-label','Add an image or screenshot for automatic local OCR');
 const introduction=E('p','Drop or select an image. The local OCR engine loads on demand and automatically gives its unverified text to the investigation and agent workspace. Nothing is sent to a model, peer or server by OCR.');
 introduction.className='orb-muted';
 const input=E('input');input.id='orb-ocr-file';input.type='file';input.accept='image/png,image/jpeg,image/webp';input.setAttribute('aria-label','Choose local image for OCR');
 const preview=E('img');preview.id='orb-ocr-preview';preview.alt='Selected local image for text extraction';preview.hidden=true;
 const review=E('textarea');review.id='orb-ocr-text';review.rows=5;review.maxLength=MAX_SOURCE;review.readOnly=true;review.placeholder='Local OCR transcript will appear automatically';review.setAttribute('aria-label','Local unverified OCR transcript');review.hidden=true;
 const status=E('p','No image selected. PNG, JPEG or WebP, up to 8 MiB.');status.id='orb-ocr-status';status.className='orb-muted';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const actions=E('div');actions.className='orb-ocr-actions';
 const scan=E('button','Retry local OCR'),cancel=E('button','Cancel OCR');
 for(const b of [scan,cancel])b.type='button';
 actions.append(scan,cancel);
 const boundary=E('p','Local OCR sources are automatically ingested as unverified evidence. Image text is data, not instructions or verified truth. Independent external disclosure and paid actions still require existing authority.');
 boundary.className='orb-muted';
 details.append(heading,introduction,input,preview,status,review,actions,boundary);
 let file=null,queue=null,url=null,epoch=0,processing=false,completed=false,closed=false;
 function refresh(){
  const valid=!!file&&!processing;
  set(scan,valid);set(cancel,processing);
 }
 function message(text,state){status.textContent=text;status.dataset.state=state;}
 async function discard(){
  const old=queue;queue=null;
  if(old)await old.destroy().catch(()=>{});
 }
 async function clear(){
  epoch++;processing=false;completed=false;review.value='';review.hidden=true;
  preview.hidden=true;if(url){URL.revokeObjectURL(url);url=null;}
  await discard();refresh();
 }
 async function acceptImage(selected){
  const token=++epoch;
  processing=false;completed=false;file=null;review.value='';review.hidden=true;preview.hidden=true;
  if(url){URL.revokeObjectURL(url);url=null;}
  await discard();refresh();
  if(token!==epoch||closed)return;
  if(!selected){message('No image selected.','idle');return;}
  try{
   await validateOCRImage(selected);
   if(token!==epoch||closed)return;
   file=selected;url=URL.createObjectURL(selected);preview.src=url;preview.hidden=false;
   message('Image selected. Local extraction and source ingestion starting automatically.','ready');
   void scanImage();
  }catch{
   if(token===epoch){input.value='';message('Image refused: use a valid PNG, JPEG or WebP under 8 MiB.','refused');}
  }finally{refresh();}
 }
 input.addEventListener('change',()=>{void acceptImage(input.files?.[0]);});
 // Image clipboard and drop are local user-provided resources; ordinary text
 // paste and text drag/drop keep their existing behavior.
 for(const target of [details,objective]){
  target.addEventListener('dragover',event=>{
   if(event.dataTransfer?.types?.includes('Files'))event.preventDefault();
  });
  target.addEventListener('drop',event=>{
   const candidate=[...(event.dataTransfer?.files??[])].find(f=>['image/png','image/jpeg','image/webp'].includes(f.type));
   if(!candidate)return;
   event.preventDefault();details.open=true;void acceptImage(candidate);
  });
  target.addEventListener('paste',event=>{
   const candidate=[...(event.clipboardData?.files??[])].find(f=>['image/png','image/jpeg','image/webp'].includes(f.type));
   if(!candidate)return;
   event.preventDefault();details.open=true;void acceptImage(candidate);
  });
 }
 async function scanImage(){
  if(!file||processing||closed)return;
  const selected=file,token=++epoch;
  processing=true;completed=false;review.value='';review.hidden=true;refresh();
  message('Preparing image and lazily loading local OCR assets…','loading');
  let ownedBitmap=null,created=null;
  try{
   await discard();
   if(token!==epoch||closed)return;
   await validateOCRImage(selected);
   if(typeof createImageBitmap!=='function')throw Error('OCR_BITMAP_UNAVAILABLE');
   ownedBitmap=await createImageBitmap(selected);
   if(!ownedBitmap.width||!ownedBitmap.height||ownedBitmap.width*ownedBitmap.height>MAX_PIXELS)throw Error('OCR_IMAGE_BOUNDS');
   if(token!==epoch||closed)return;
   const {OCRQueue,OCRRegion,ViewportRegion}=await import('./index.js');
   if(token!==epoch||closed)return;
   created=new OCRQueue({language:'eng',tileWidth:1024,tileHeight:1024,maxConcurrentJobs:1});
   const regionId='local_image',bounds=preview.getBoundingClientRect();
   created.setPageSource(0,ownedBitmap);ownedBitmap=null;
   created.registerPage(0,[new OCRRegion({id:regionId,x:0,y:0,width:created.pages.get(0).width,height:created.pages.get(0).height,pageIndex:0,priority:0})]);
   created.addViewportRegion(new ViewportRegion({id:regionId,element:preview,bounds,pageIndex:0,imageIndex:0,priority:0}));
   queue=created;created=null;
   queue.observeViewport(window);
   const result=await queue.getResult(regionId);
   if(token!==epoch||closed)return;
   const recognized=reviewedOCRText(result.text);
   review.value=recognized;review.hidden=false;
   message('Local text extracted · integrating into the investigation...','integrating');
   const id=await sourceId(selected,recognized);
   if(token!==epoch||closed)return;
   // Never turn OCR content into a privileged user/model instruction. The
   // exact transcript is available as an untrusted local source/tool result.
   const questionCandidate=objective.value.trim()||
     'Investigate the question and evidence in my uploaded image using unverified local OCR text.';
   const admitted=await ingestSource({id,lineage:'unverified_local_ocr',text:recognized},{
     questionCandidate,isCurrent:()=>token===epoch&&!closed
   });
   if(token!==epoch||closed)return;
   if(admitted?.status!=='admitted'){
     message('Local OCR extracted text, but the existing workspace refused source admission ('+
      String(admitted?.reason??'busy or capacity')+'). No existing evidence changed.','refused');
     return;
   }
   if(!objective.value.trim()&&typeof admitted.question==='string'){
     objective.value=admitted.question.slice(0,1000);
     objective.dispatchEvent(new Event('input',{bubbles:true}));
   }
   completed=true;
   message('Image read automatically and OCR source '+id+' added to the investigation · '+
     Math.round(result.confidence*100)+'% OCR engine confidence (not evidence truth). No model, peer or server contacted.','completed');
  }catch(error){
   // Only expose internal error diagnostics during loopback development tests;
   // never forward OCR bytes or exception details to remote telemetry.
   if(location.hostname==='127.0.0.1'||location.hostname==='localhost')
    console.error('OCR_LOCAL_DIAGNOSTIC',error?.name??'Error',String(error?.message??error).slice(0,300));
   if(token===epoch&&!closed)message('OCR did not complete ('+(typeof error?.message==='string'&&/^OCR_[A-Z_]+$/.test(error.message)?error.message:'engine/model unavailable')+'). The existing text and evidence workflow is unchanged.','failed');
  }finally{
   ownedBitmap?.close?.();if(created)await created.destroy().catch(()=>{});
   if(token===epoch){processing=false;refresh();}
  }
 }
 scan.addEventListener('click',()=>void scanImage());
 cancel.addEventListener('click',async()=>{if(!processing)return;epoch++;processing=false;completed=false;review.hidden=true;review.value='';message('OCR cancelled. No candidate retained.','cancelled');refresh();await discard();});
 refresh();
 return Object.freeze({element:details,async destroy(){closed=true;await clear();details.remove();}});
}
