// Adapted from the user-supplied MIT OCR lazy-load package (2026-11-29).
// Browser-only; no OCR bytes are sent to SUTRA's host, providers or peers.
// Each queue owns one ImageBitmap at a time and never persists extracted text.
const STOP=code=>{throw Error('OCR_'+code);};
const MAX_PIXELS=8_388_608,MAX_REGIONS=16,MAX_TEXT=16_384,MAX_TILES=32;
const validInt=x=>Number.isSafeInteger(x)&&x>=0;
const safeText=s=>typeof s==='string'&&!/[\u0000\ud800-\udfff]/u.test(s);
const now=()=>globalThis.performance?.now?.()??Date.now();
function clippedText(text){
 if(!safeText(text))STOP('TEXT');
 return text.slice(0,MAX_TEXT);
}
async function defaultWorkerFactory(language){
 const {createWorker}=await import('tesseract.js');
 // Self-host the worker/core/language assets from the exact built SUTRA revision.
 // Never fall back to CDN endpoints under the existing self-only CSP.
 const base=new URL('ocr-assets/v1/',document.baseURI);
 return createWorker(language,1,{
  workerPath:new URL('worker.min.js',base).href,
  corePath:new URL('core',base).href,
  langPath:new URL('lang',base).href,
  workerBlobURL:false,
  cacheMethod:'auto'
 });
}
export class OCRRegion{
 constructor({id,x,y,width,height,pageIndex,priority=0}={}){
  Object.assign(this,{id,x,y,width,height,pageIndex,priority});
 }
}
export class ViewportRegion{
 constructor({id,element,bounds,pageIndex,imageIndex=0,priority=0}={}){
  Object.assign(this,{id,element,bounds,pageIndex,imageIndex,priority,isVisible:false,wasVisible:false});
 }
}
export class ViewportDetector{
 constructor({rootMargin='300px',onRegionEnter=()=>{},onRegionLeave=()=>{}}={}){
  this.rootMargin=rootMargin;this.onRegionEnter=onRegionEnter;this.onRegionLeave=onRegionLeave;this.regions=new Map();this.elements=new WeakMap();this.observer=null;
 }
 observe(container=globalThis.window){
  if(typeof IntersectionObserver!=='function')return false;
  this.observer?.disconnect();
  const root=container&&container!==globalThis.window?container:null;
  this.observer=new IntersectionObserver(entries=>{
   for(const entry of entries){
    const id=this.elements.get(entry.target),region=this.regions.get(id);
    if(!region)continue;
    const was=region.isVisible;region.isVisible=entry.isIntersecting;region.wasVisible ||=region.isVisible;
    region.bounds=entry.boundingClientRect;region.priority=entry.isIntersecting?Math.floor((1-entry.intersectionRatio)*10):100;
    if(region.isVisible&&!was)this.onRegionEnter(region);
    if(!region.isVisible&&was)this.onRegionLeave(region);
   }
  },{root,rootMargin:this.rootMargin,threshold:[0,.1,.5,1]});
  for(const region of this.regions.values())this.observer.observe(region.element);
  return true;
 }
 addRegion(region){
  if(!region?.element||typeof region.id!=='string')STOP('VIEWPORT_REGION');
  if(this.regions.has(region.id))this.removeRegion(region.id);
  const value={...region,isVisible:false,wasVisible:false};
  this.regions.set(region.id,value);this.elements.set(region.element,region.id);this.observer?.observe(region.element);
 }
 getRegion(id){return this.regions.get(id);}
 removeRegion(id){const value=this.regions.get(id);if(value)this.observer?.unobserve(value.element);this.regions.delete(id);}
 destroy(){this.observer?.disconnect();this.observer=null;this.regions.clear();}
}
export class ImageTiler{
 constructor({tileWidth=1024,tileHeight=1024}={}){
  if(!validInt(tileWidth)||!validInt(tileHeight)||tileWidth<128||tileWidth>1024||tileHeight<128||tileHeight>1024)STOP('TILE_SIZE');
  this.tileWidth=tileWidth;this.tileHeight=tileHeight;
 }
 tiles(region){
  const tiles=[];
  // Overlap prevents most line endings being lost; preserve deterministic tile order.
  const overlap=24,stepX=this.tileWidth-overlap,stepY=this.tileHeight-overlap;
  for(let y=region.y;y<region.y+region.height;y+=stepY){
   for(let x=region.x;x<region.x+region.width;x+=stepX){
    tiles.push({x,y,width:Math.min(this.tileWidth,region.x+region.width-x),height:Math.min(this.tileHeight,region.y+region.height-y)});
    if(tiles.length>MAX_TILES)STOP('TOO_MANY_TILES');
   }
  }
  return tiles;
 }
 imageData(source,tile){
  const canvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(tile.width,tile.height):document.createElement('canvas');
  canvas.width=tile.width;canvas.height=tile.height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)STOP('CANVAS_UNAVAILABLE');
  ctx.drawImage(source,tile.x,tile.y,tile.width,tile.height,0,0,tile.width,tile.height);
  // Tesseract.js v5 expects an image Blob/canvas, not raw RGBA ImageData.
  // The library encodes this bounded tile as PNG before worker recognition.
  return canvas;
 }
}
export class OCREngine{
 constructor({language='eng',workerFactory=defaultWorkerFactory}={}){
  if(!/^[a-z]{3}(?:\+[a-z]{3}){0,2}$/.test(language)||typeof workerFactory!=='function')STOP('ENGINE_CONFIG');
  this.language=language;this.workerFactory=workerFactory;this.worker=null;this.initPromise=null;this.disposed=false;
 }
 async initialize(){
  if(this.disposed)STOP('DESTROYED');
  if(!this.initPromise){
   this.initPromise=Promise.resolve().then(()=>this.workerFactory(this.language)).then(async worker=>{
    if(!worker||typeof worker.recognize!=='function'||typeof worker.terminate!=='function')STOP('WORKER');
    if(this.disposed){await worker.terminate();STOP('DESTROYED');}
    this.worker=worker;return worker;
   }).catch(e=>{this.initPromise=null;throw e;});
  }
  return this.initPromise;
 }
 async recognize(imageData){
  const worker=await this.initialize();
  if(this.disposed)STOP('DESTROYED');
  const response=await worker.recognize(imageData);
  const data=response?.data;
  if(!data||typeof data.text!=='string')STOP('RESULT');
  return {text:clippedText(data.text),confidence:Number.isFinite(data.confidence)?Math.max(0,Math.min(1,data.confidence/100)):0,words:Array.isArray(data.words)?data.words.slice(0,500).map(w=>({text:String(w.text??'').slice(0,160),confidence:Number(w.confidence??0)/100,bbox:w.bbox??null})):[]};
 }
 async terminate(){
  this.disposed=true;const worker=this.worker;this.worker=null;
  if(worker)await worker.terminate().catch(()=>{});
  else if(this.initPromise)await this.initPromise.catch(()=>{});
 }
}
export class OCRQueue{
 constructor({language='eng',maxConcurrentJobs=1,viewportRootMargin='300px',tileWidth=1024,tileHeight=1024,enableCache=true,workerFactory}={}){
  if(maxConcurrentJobs!==1)STOP('CONCURRENCY_LIMIT');
  this.engine=new OCREngine({language,workerFactory});this.imageTiler=new ImageTiler({tileWidth,tileHeight});
  this.viewportDetector=new ViewportDetector({rootMargin:viewportRootMargin,onRegionEnter:r=>{void this.getResult(r.id).catch(()=>{});}});
  this.enableCache=enableCache;this.pages=new Map();this.regions=new Map();this.events=new Map();this.pending=[];this.running=false;this.destroyed=false;
 }
 initialize(){return this.engine.initialize();}
 setPageSource(pageIndex,source){
  if(this.destroyed||!validInt(pageIndex)||pageIndex>3||!source||!validInt(source.width)||!validInt(source.height)||source.width<1||source.height<1||source.width*source.height>MAX_PIXELS)STOP('IMAGE_BOUNDS');
  if(this.pages.has(pageIndex)||this.regions.size)STOP('IMAGE_ALREADY_SET');
  this.pages.set(pageIndex,source);
 }
 registerPage(pageIndex,regions){
  const source=this.pages.get(pageIndex);
  if(!source||!Array.isArray(regions)||!regions.length||this.regions.size+regions.length>MAX_REGIONS)STOP('PAGE');
  for(const region of regions){
   if(!region||typeof region.id!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(region.id)||this.regions.has(region.id)||region.pageIndex!==pageIndex||![region.x,region.y,region.width,region.height].every(validInt)||!region.width||!region.height||region.x+region.width>source.width||region.y+region.height>source.height)STOP('REGION');
   this.imageTiler.tiles(region);
   this.regions.set(region.id,{region:{...region},state:'pending',result:null,resolve:null,reject:null,promise:null,abort:new AbortController()});
  }
 }
 observeViewport(container){return this.viewportDetector.observe(container);}
 addViewportRegion(region){
  if(!this.regions.has(region?.id))STOP('REGION_UNKNOWN');
  this.viewportDetector.addRegion(region);
 }
 on(type,listener){
  if(typeof listener!=='function')STOP('LISTENER');
  if(!this.events.has(type))this.events.set(type,new Set());
  this.events.get(type).add(listener);
  return ()=>this.events.get(type)?.delete(listener);
 }
 emit(type,regionId,data){for(const fn of this.events.get(type)||[])try{fn({type,regionId,data});}catch{}}
 getResult(regionId){
  const entry=this.regions.get(regionId);
  if(!entry||this.destroyed)return Promise.reject(Error('OCR_REGION_UNKNOWN'));
  if(entry.state==='completed')return Promise.resolve({...entry.result,fromCache:true});
  if(entry.state==='cancelled')return Promise.reject(Error('OCR_CANCELLED'));
  if(entry.promise)return entry.promise;
  entry.promise=new Promise((resolve,reject)=>{entry.resolve=resolve;entry.reject=reject;});
  entry.state='queued';this.pending.push(entry);this.pending.sort((a,b)=>(a.region.priority??0)-(b.region.priority??0));this.emit('region-queued',regionId);
  void this.pump();
  return entry.promise;
 }
 async pump(){
  if(this.running||this.destroyed)return;
  this.running=true;
  try{
   while(this.pending.length&&!this.destroyed){
    const item=this.pending.shift(),{region,abort}=item;
    if(abort.signal.aborted)continue;
    item.state='processing';this.emit('region-processing',region.id);
    const started=now();let output='',weightedConfidence=0,weight=0,words=[];
    try{
     for(const tile of this.imageTiler.tiles(region)){
      if(this.destroyed||abort.signal.aborted)STOP('CANCELLED');
      this.emit('region-loading-tile',region.id,{tile});
      const result=await this.engine.recognize(this.imageTiler.imageData(this.pages.get(region.pageIndex),tile));
      if(this.destroyed||abort.signal.aborted)STOP('CANCELLED');
      const segment=result.text.trim();if(segment){
       if(output.length+segment.length+1>MAX_TEXT)STOP('TEXT_LIMIT');
       output+=(output?'\n':'')+segment;weightedConfidence+=result.confidence*segment.length;weight+=segment.length;
      }
      words.push(...result.words.slice(0,Math.max(0,500-words.length)));
     }
     if(!output.trim())STOP('EMPTY');
     const answer=Object.freeze({regionId:region.id,text:output,confidence:weight?weightedConfidence/weight:0,words:words.slice(0,500),processingTimeMs:now()-started,fromCache:false,qualification:'UNVERIFIED_LOCAL_OCR_NOT_SOURCE_TRUTH'});
     item.state='completed';item.result=answer;item.resolve(answer);this.emit('region-completed',region.id,{result:answer});
    }catch(error){
     if(abort.signal.aborted||this.destroyed){item.state='cancelled';item.reject(Error('OCR_CANCELLED'));this.emit('region-cancelled',region.id);}
     else{item.state='error';item.reject(error);this.emit('region-error',region.id,{error:String(error?.message??'OCR_FAILED')});}
    }
   }
  }finally{this.running=false;}
 }
 cancelRegion(id){
  const item=this.regions.get(id);
  if(!item||item.state==='completed'||item.state==='cancelled')return;
  item.abort.abort();item.state='cancelled';this.pending=this.pending.filter(i=>i!==item);
  if(item.reject)item.reject(Error('OCR_CANCELLED'));
  this.emit('region-cancelled',id);
 }
 async destroy(){
  if(this.destroyed)return;this.destroyed=true;
  for(const id of this.regions.keys())this.cancelRegion(id);
  this.viewportDetector.destroy();this.events.clear();this.pending=[];this.regions.clear();
  for(const bitmap of this.pages.values())bitmap.close?.();
  this.pages.clear();await this.engine.terminate();
 }
 getStats(){return {total:this.regions.size,pending:this.pending.length,processing:this.running?1:0,completed:[...this.regions.values()].filter(x=>x.state==='completed').length};}
}
