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
 // Source identity is scoped to both original file bytes and manually reviewed text.
 const fileHash=hex(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()));
 const textHash=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(fileHash+':'+text)));
 return 'ocr_'+textHash.slice(0,32);
}
export function mountObjectiveOCR({objective,stageSource}={}){
 if(!objective||typeof stageSource!=='function')throw Error('OCR_HOST');
 const details=E('details');details.className='orb-ocr';
 const heading=E('summary','Add image or screenshot (local OCR)');
 const introduction=E('p','Optional. Tesseract runs in this browser after you request extraction. Engine files and the English language model are hosted on this site; nothing from the selected image is sent to a model, peer or SUTRA host. OCR text is unverified and requires review.');
 introduction.className='orb-muted';
 const input=E('input');input.id='orb-ocr-file';input.type='file';input.accept='image/png,image/jpeg,image/webp';input.setAttribute('aria-label','Choose local image for OCR');
 const preview=E('img');preview.id='orb-ocr-preview';preview.alt='Selected local image for text extraction';preview.hidden=true;
 const review=E('textarea');review.id='orb-ocr-text';review.rows=5;review.maxLength=MAX_SOURCE;review.placeholder='OCR text will appear here for review and correction';review.setAttribute('aria-label','Review extracted OCR text');review.hidden=true;
 const status=E('p','No image selected. PNG, JPEG or WebP, up to 8 MiB.');status.id='orb-ocr-status';status.className='orb-muted';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const actions=E('div');actions.className='orb-ocr-actions';
 const scan=E('button','Extract text on this device'),cancel=E('button','Cancel OCR'),use=E('button','Use as question'),append=E('button','Append to question'),evidence=E('button','Stage text as evidence');
 for(const b of [scan,cancel,use,append,evidence])b.type='button';
 actions.append(scan,cancel,use,append,evidence);
 const boundary=E('p','Extraction is not source verification. Corrections are allowed; manually choose whether text becomes a question or a source. External disclosure still uses the existing exact consent path.');
 boundary.className='orb-muted';
 details.append(heading,introduction,input,preview,status,review,actions,boundary);
 let file=null,queue=null,url=null,epoch=0,processing=false,completed=false,closed=false;
 function refresh(){
  const valid=!!file&&!processing;
  set(scan,valid);set(cancel,processing);set(use,completed&&!processing);
  set(append,completed&&!processing);set(evidence,completed&&!processing);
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
 input.addEventListener('change',async()=>{
  const token=++epoch;
  processing=false;completed=false;file=null;review.value='';review.hidden=true;preview.hidden=true;
  if(url){URL.revokeObjectURL(url);url=null;}
  void discard();refresh();
  const selected=input.files?.[0];if(!selected){message('No image selected.','idle');return;}
  try{
   await validateOCRImage(selected);
   if(token!==epoch||closed)return;
   file=selected;url=URL.createObjectURL(selected);preview.src=url;preview.hidden=false;
   message('Image selected. OCR has not started; select Extract to load the local engine.','ready');
  }catch{
   if(token===epoch){input.value='';message('Image refused: use a valid PNG, JPEG or WebP under 8 MiB.','refused');}
  }finally{refresh();}
 });
 scan.addEventListener('click',async()=>{
  if(!file||processing||closed)return;
  const selected=file,token=++epoch;
  processing=true;completed=false;review.value='';review.hidden=true;refresh();
  message('Preparing image and lazily loading local OCR assets…','loading');
  let ownedBitmap=null,created=null;
  try{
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
   review.value=reviewedOCRText(result.text);
   review.hidden=false;completed=true;
   message('OCR candidate ready · '+Math.round(result.confidence*100)+'% engine confidence (not truth confidence). Review before using or staging.','completed');
  }catch(error){
   if(token===epoch&&!closed)message('OCR did not complete ('+(typeof error?.message==='string'&&/^OCR_[A-Z_]+$/.test(error.message)?error.message:'engine/model unavailable')+'). The existing text and evidence workflow is unchanged.','failed');
  }finally{
   ownedBitmap?.close?.();if(created)await created.destroy().catch(()=>{});
   if(token===epoch){processing=false;refresh();}
  }
 });
 cancel.addEventListener('click',async()=>{if(!processing)return;epoch++;processing=false;completed=false;review.hidden=true;review.value='';message('OCR cancelled. No candidate retained.','cancelled');refresh();await discard();});
 review.addEventListener('input',()=>{if(completed)message('Edited local OCR text. Recheck meaning, quantities and source reliability before admission.','edited');});
 use.addEventListener('click',()=>{
  if(!completed)return;
  try{
   const text=reviewedOCRText(review.value,{limit:1000});
   if(objective.value.trim())throw Error('OCR_EXISTING_OBJECTIVE');
   objective.value=text;objective.dispatchEvent(new Event('input',{bubbles:true}));
   message('Reviewed OCR text copied into the question draft. Analyze or choose the existing workflow explicitly.','question');
  }catch{message('Question not changed. Clear the existing question first, or shorten OCR text to at most 1,000 characters.','refused');}
 });
 append.addEventListener('click',()=>{
  if(!completed)return;
  try{
   const text=reviewedOCRText(review.value,{limit:1000}),combined=(objective.value.trim()?objective.value.trim()+'\n':'')+text;
   if(combined.length>1000)throw Error('OCR_QUESTION_LIMIT');
   objective.value=combined;objective.dispatchEvent(new Event('input',{bubbles:true}));
   message('Reviewed OCR text appended; no model called or permission granted.','question');
  }catch{message('Append refused: combined question would exceed 1,000 characters. Stage as evidence instead.','refused');}
 });
 evidence.addEventListener('click',async()=>{
  if(!completed||processing||!file)return;
  const token=epoch,selected=file;
  try{
   const text=reviewedOCRText(review.value),id=await sourceId(selected,text);
   if(token!==epoch||closed)return;
   const accepted=stageSource({id,lineage:'unverified_local_ocr',text});
   message(accepted?'Local OCR candidate staged in existing evidence form. Inspect and click Add Source; no truth or quantity admitted.':'Evidence form was occupied or busy; existing work preserved.','source');
  }catch{if(token===epoch)message('OCR source not staged. Text bounds, source identity or workspace admission refused.','refused');}
 });
 refresh();
 return Object.freeze({element:details,async destroy(){closed=true;await clear();details.remove();}});
}
