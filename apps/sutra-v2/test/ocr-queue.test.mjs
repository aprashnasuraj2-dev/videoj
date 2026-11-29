// Hermetic lazy browser OCR contract. Mock worker does not assert actual OCR accuracy.
import test from 'node:test';
import assert from 'node:assert/strict';
import {OCRQueue,OCRRegion,ViewportRegion,ImageTiler} from '../src/ocr/index.js';
import {validateOCRImage,reviewedOCRText} from '../src/ocr/objective-attachment.js';
const oldCanvas=globalThis.OffscreenCanvas;
class FakeCanvas{
 constructor(w,h){this.width=w;this.height=h;}
 getContext(){return {drawImage(){}};}
 async convertToBlob(){return new Blob([new Uint8Array([137,80,78,71])],{type:'image/png'});}
}
const source=(w=600,h=400)=>({width:w,height:h,closed:false,close(){this.closed=true;}});
const region=(w=600,h=400)=>new OCRRegion({id:'sample',pageIndex:0,x:0,y:0,width:w,height:h,priority:0});
const backend=text=>{let loads=0,calls=0,terminated=0;return {
 get loads(){return loads;},get calls(){return calls;},get terminated(){return terminated;},
 factory:async()=>{loads++;return {recognize:async image=>{calls++;assert.equal(typeof image.convertToBlob,'function','Tesseract browser adapter requires a canvas, not ImageData');return {data:{text,confidence:88,words:[{text,confidence:88,bbox:{x0:0,y0:0,x1:20,y1:10}}]}};},terminate:async()=>{terminated++;}};}
};};
test('user-chosen image stays local and recognition is loaded only on demand',async()=>{
 globalThis.OffscreenCanvas=FakeCanvas;
 const mock=backend('Local report: 2.5 kN'),q=new OCRQueue({workerFactory:mock.factory}),bitmap=source(),events=[];
 try{
  q.setPageSource(0,bitmap);q.registerPage(0,[region()]);
  q.on('region-completed',e=>events.push(e));
  assert.equal(mock.loads,0);assert.equal(q.getStats().completed,0);
  const [first,same]=await Promise.all([q.getResult('sample'),q.getResult('sample')]);
  assert.equal(first.text,'Local report: 2.5 kN');assert.equal(same.text,first.text);
  assert.ok(Math.abs(first.confidence-.88)<1e-12);assert.equal(first.qualification,'UNVERIFIED_LOCAL_OCR_NOT_SOURCE_TRUTH');
  assert.equal(mock.loads,1);assert.equal(mock.calls,1);assert.equal(events.length,1);
  const cached=await q.getResult('sample');assert.equal(cached.fromCache,true);assert.equal(mock.calls,1);
 }finally{await q.destroy();assert.equal(bitmap.closed,true);globalThis.OffscreenCanvas=oldCanvas;}
 assert.equal(mock.terminated,1);
});
test('separate images with identical region coordinates cannot borrow cached text',async()=>{
 globalThis.OffscreenCanvas=FakeCanvas;
 const texts=['FIRST IMAGE','SECOND IMAGE'];
 try{
  for(const txt of texts){
   const m=backend(txt),q=new OCRQueue({workerFactory:m.factory});
   q.setPageSource(0,source());q.registerPage(0,[region()]);
   assert.equal((await q.getResult('sample')).text,txt);
   await q.destroy();
  }
 }finally{globalThis.OffscreenCanvas=oldCanvas;}
});
test('cancel before recognition prevents completion and does not leave promise waiting',async()=>{
 globalThis.OffscreenCanvas=FakeCanvas;
 const mock=backend('Should not publish'),q=new OCRQueue({workerFactory:mock.factory});
 try{
  q.setPageSource(0,source());q.registerPage(0,[region()]);
  const pending=q.getResult('sample');q.cancelRegion('sample');
  await assert.rejects(pending,/OCR_CANCELLED/);
  await assert.rejects(q.getResult('sample'),/OCR_CANCELLED/);
  assert.equal(q.getStats().completed,0);
 }finally{await q.destroy();globalThis.OffscreenCanvas=oldCanvas;}
});
test('bounds refuse excess image pixels, tile fan-out, concurrency and unknown regions',async()=>{
 assert.throws(()=>new OCRQueue({maxConcurrentJobs:2}),/OCR_CONCURRENCY_LIMIT/);
 assert.throws(()=>new ImageTiler({tileWidth:4096}),/OCR_TILE_SIZE/);
 const q=new OCRQueue({workerFactory:backend('x').factory});
 try{
  assert.throws(()=>q.setPageSource(0,source(5000,3000)),/OCR_IMAGE_BOUNDS/);
  q.setPageSource(0,source(2048,2048));
  assert.throws(()=>q.registerPage(0,[region(4096,4096)]),/OCR_REGION/);
  q.registerPage(0,[region(2048,2048)]);
  await assert.rejects(q.getResult('unknown'),/OCR_REGION_UNKNOWN/);
 }finally{await q.destroy();}
});
test('image signature must match MIME and OCR answer is not silently truncated into question',async()=>{
 const png=new Uint8Array(32);
 png.set([137,80,78,71,13,10,26,10],0);png.set([73,72,68,82],12);
 png.set([0,0,0,20,0,0,0,10],16);
 const file=new File([png],'example.png',{type:'image/png'});
 assert.deepEqual(await validateOCRImage(file),{bytes:32,mediaType:'image/png',width:20,height:10});
 const oversized=new Uint8Array(png);oversized.set([0,0,16,0,0,0,16,0],16);
 await assert.rejects(validateOCRImage(new File([oversized],'oversized.png',{type:'image/png'})),/OCR_IMAGE_BOUNDS/);
 const bad=new File([png],'renamed.jpg',{type:'image/jpeg'});
 await assert.rejects(validateOCRImage(bad),/OCR_SIGNATURE/);
 await assert.rejects(validateOCRImage(new File(['<svg xmlns="x"/>'],'x.svg',{type:'image/svg+xml'})),/OCR_FILE_TYPE_OR_SIZE/);
 assert.equal(reviewedOCRText('  review me  '),'review me');
 assert.throws(()=>reviewedOCRText('a'.repeat(1001),{limit:1000}),/OCR_TEXT_BOUNDS/);
});
