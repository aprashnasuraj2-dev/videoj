import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {extractPdfIntelligence,parsePdfBbox,parseOcrTsv,verifyPdfSpan,PDF_OCR_PAGE_LIMIT,runSandboxedPdfBbox,runSandboxedPdfRaster,runSandboxedOcrTsv} from '../pdf-intelligence.js';

const body=Buffer.from('%PDF-1.7 deterministic fixture bytes');
const word=(x,y,x2,y2,text)=>`<word xMin="${x}" yMin="${y}" xMax="${x2}" yMax="${y2}">${text}</word>`;
const page=(words,width=612,height=792)=>`<page width="${width}" height="${height}"><flow><block><line>${words}</line></block></flow></page>`;
const doc=pages=>Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><doc>${pages.join('')}</doc>`);
const tsv=(rows,width=1224,height=1584)=>Buffer.from([
 'level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext',
 `1\t1\t0\t0\t0\t0\t0\t0\t${width}\t${height}\t-1\t`,
 ...rows
].join('\n'));

test('native PDF bbox extraction preserves exact word coordinates and detects aligned table candidates',async()=>{
 const rows=[
  [[72,80,105,92,'Year'],[250,80,305,92,'Revenue'],[400,80,430,92,'Cost']],
  [[72,110,105,122,'2025'],[250,110,280,122,'100'],[400,110,425,122,'80']],
  [[72,140,105,152,'2026'],[250,140,280,152,'120'],[400,140,425,152,'90']]
 ];
 const xml=doc([page(rows.flat().map(w=>word(...w)).join(''))]);
 const out=await extractPdfIntelligence(body,'https://example.org/table.pdf',{bbox:async()=>xml,raster:async()=>assert.fail('OCR should not run'),ocr:async()=>assert.fail('OCR should not run')});
 assert.equal(out.metadata.ocr,'not_needed');assert.equal(out.pageMap.length,1);assert.equal(out.spans.length,9);
 assert.match(out.text,/Year Revenue Cost/);assert.ok(out.tables.length>=1);
 const table=out.tables[0];assert.equal(table.page,1);assert.equal(table.semanticAuthority,'NONE');assert.equal(table.rows.length,3);assert.equal(table.rows[1][1].text,'100');
 const span=out.spans.find(x=>out.text.slice(x.startOffset,x.endOffset)==='Revenue');assert.ok(span);assert.equal(span.bbox.x,250);assert.equal(verifyPdfSpan(span,out),true);
 assert.equal(verifyPdfSpan({...span,bbox:{...span.bbox,x:251}},out),false);
});

test('sparse scanned pages are OCRed page-by-page and OCR pixel boxes normalize to PDF points',async()=>{
 const native=[
  word(72,80,110,92,'Native'),word(115,80,145,92,'page'),word(150,80,185,92,'with'),
  word(190,80,230,92,'enough'),word(235,80,270,92,'text'),word(275,80,315,92,'words')
 ].join('');
 const xml=doc([page(native),page('')]);
 const rasterCalls=[];
 const ocrOut=tsv([
  '5\t1\t1\t1\t1\t1\t144\t200\t120\t40\t96.0\tScanned',
  '5\t1\t1\t1\t1\t2\t280\t200\t80\t40\t95.0\tevidence'
 ]);
 const out=await extractPdfIntelligence(body,'https://example.org/mixed.pdf',{
  bbox:async()=>xml,
  raster:async(_body,p)=>{rasterCalls.push(p);return Buffer.alloc(64,1);},
  ocr:async()=>ocrOut
 });
 assert.deepEqual(rasterCalls,[2]);assert.deepEqual(out.metadata.ocrPages,[2]);assert.equal(out.metadata.ocr,'performed_bounded_full_pages');
 assert.match(out.text,/Native page with enough text words\fScanned evidence/);
 const scanned=out.spans.find(s=>s.page===2&&out.text.slice(s.startOffset,s.endOffset)==='Scanned');
 assert.equal(scanned.source,'ocr');assert.equal(scanned.confidence,96);assert.equal(scanned.bbox.x,72);assert.equal(scanned.bbox.y,100);assert.equal(scanned.bbox.width,60);assert.equal(scanned.bbox.height,20);
 assert.equal(verifyPdfSpan(scanned,out),true);
});

test('full-document OCR refuses rather than silently truncating scanned pages beyond the fixed ceiling',async()=>{
 const xml=doc(Array.from({length:PDF_OCR_PAGE_LIMIT+1},()=>page('')));
 let rasterCalls=0;
 await assert.rejects(extractPdfIntelligence(body,'https://example.org/too-many-scans.pdf',{bbox:async()=>xml,raster:async()=>{rasterCalls++;return Buffer.alloc(64);},ocr:async()=>tsv([])}),e=>e.code==='PDF_OCR_PAGE_LIMIT');
 assert.equal(rasterCalls,0);
});

test('bbox and OCR parsers reject malformed geometry, forged dimensions and malformed TSV',()=>{
 assert.throws(()=>parsePdfBbox('<doc><page width="612" height="792"><word xMin="1" yMin="1" xMax="700" yMax="2">bad</word></page></doc>'),e=>e.code==='BBOX_COORDINATE');
 assert.throws(()=>parsePdfBbox('<doc><page width="0" height="792"></page></doc>'),e=>e.code==='BBOX_PAGE');
 const p={page:1,width:612,height:792};
 assert.throws(()=>parseOcrTsv('wrong header\n',p),e=>e.code==='OCR_TSV');
 assert.throws(()=>parseOcrTsv(tsv(['5\t1\t1\t1\t1\t1\t-1\t2\t3\t4\t90\tbad']),p),e=>e.code==='OCR_TSV');
});

test('bbox, raster and OCR subprocess envelopes stay fixed, credential-free and network-isolated',async()=>{
 const invocations=[];
 const fake=output=>(command,args,options)=>{invocations.push({command,args,options});const child=new EventEmitter();child.stdin=new EventEmitter();child.stdout=new EventEmitter();child.stderr=new EventEmitter();child.kill=()=>{};child.stdin.end=()=>queueMicrotask(()=>{child.stdout.emit('data',output);child.emit('close',0,null);});return child;};
 const bboxOut=doc([page(word(72,80,110,92,'SUTRA')+word(115,80,145,92,'probe')+word(150,80,190,92,'enough')+word(195,80,230,92,'safe')+word(235,80,275,92,'words'))]);
 await runSandboxedPdfBbox(body,{spawnProcess:fake(bboxOut)});
 await runSandboxedPdfRaster(body,1,{spawnProcess:fake(Buffer.alloc(64,1))});
 await runSandboxedOcrTsv(Buffer.alloc(64,1),{spawnProcess:fake(tsv(['5\t1\t1\t1\t1\t1\t10\t10\t30\t10\t90\tprobe']))});
 assert.equal(invocations.length,3);
 for(const call of invocations){
  assert.equal(call.command,'/usr/bin/prlimit');assert.equal(call.options.shell,false);
  assert.deepEqual(Object.keys(call.options.env).sort(),['LANG','PATH']);
  assert.ok(call.args.includes('--unshare-net'));assert.ok(call.args.includes('--disable-userns'));assert.ok(call.args.includes('--clearenv'));assert.ok(call.args.includes('--cap-drop'));assert.ok(!call.args.includes('/home'));
 }
 assert.ok(invocations[0].args.includes('/usr/bin/pdftotext'));assert.ok(invocations[1].args.includes('/usr/bin/pdftocairo'));assert.ok(invocations[2].args.includes('/usr/bin/tesseract'));
});
