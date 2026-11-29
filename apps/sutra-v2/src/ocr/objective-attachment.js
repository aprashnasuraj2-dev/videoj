// Optional OCR attachment for the existing SUTRA objective/evidence workflow.
// Adapted from the user-provided OCR lazy-load package. No image/OCR upload,
// hidden model call, result adoption, consent grant or persistence.
const MAX_BYTES=8*1024*1024,MAX_PIXELS=8_388_608,MAX_SOURCE=16384;
const E=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
const set=(button,enabled)=>{button.disabled=!enabled;};
export async function validateOCRImage(file){
 if(!file||!Number.isSafeInteger(file.size)||file.size<16||file.size>MAX_BYTES||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('OCR_FILE_TYPE_OR_SIZE');
 const b=new Uint8Array(await file.slice(0,16).arrayBuffer());
 const png=b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10;
 const jpeg=b[0]===255&&b[1]===216&&b[2]===255;
 const webp=String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP';
 if(!(file.type==='image/png'&&png||file.type==='image/jpeg'&&jpeg||file.type==='image/webp'&&webp))throw Error('OCR_SIGNATURE');
 return Object.freeze({bytes:file.size,mediaType:file.type});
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
 const heading=E('summary','Add image or screenshot · automatic local reading');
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
   const questionCandidate=objective.value.trim()||(
     recognized.length<=1000?recognized:'Investigate the user-supplied image as unverified source text.'
   );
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
