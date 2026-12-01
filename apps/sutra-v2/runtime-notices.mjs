// Build-time collection only: no remote fetch, no execution of package code.
import {createHash} from 'node:crypto';
import {readFile,readdir,lstat,mkdir,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
const sha=bytes=>'sha256:'+createHash('sha256').update(bytes).digest('hex');
const blob=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
const maxNoticeBytes=262144;
const packagePath=/^node_modules\/(?:@[a-z0-9_.-]+\/)?[a-z0-9_.-]+$/i;
const noticeName=/^(?:licen[cs]e|copying|notice|copyright|authors)(?:[._-][a-z0-9_.-]+)?$/i;
const nativePath=/^[a-z0-9-]+\/[a-z0-9_.-]+\.txt$/i;
async function exactNotice(path){
 const meta=await lstat(path);
 if(!meta.isFile()||meta.size>maxNoticeBytes)throw Error('Non-regular or oversized notice: '+path);
 const bytes=await readFile(path);
 if(bytes.length!==meta.size)throw Error('Notice size changed');
 new TextDecoder('utf-8',{fatal:true}).decode(bytes);
 return bytes;
}
export async function collectRuntimeNotices(app,dist){
 const lockBytes=await readFile(resolve(app,'package-lock.json'));
 const lock=JSON.parse(lockBytes);
 const target=resolve(dist,'third-party-notices');
 const packages=[],reviewRequired=[];
 async function publish(relative,bytes){
  const file=resolve(target,relative);
  await mkdir(dirname(file),{recursive:true});
  await writeFile(file,bytes);
  return {path:'third-party-notices/'+relative,bytes:bytes.length,sha256:sha(bytes)};
 }
 for(const [key,entry] of Object.entries(lock.packages).filter(([key,entry])=>key&&!entry.dev).sort(([a],[b])=>a.localeCompare(b))){
  if(!packagePath.test(key)||key.split('/').some(s=>s==='.'||s==='..'))throw Error('Review new nested or unsafe runtime package path: '+key);
  const name=key.slice('node_modules/'.length),dir=resolve(app,key);
  if(!(await lstat(dir)).isDirectory())throw Error('Non-directory installed package: '+name);
  const meta=JSON.parse(await readFile(resolve(dir,'package.json'),'utf8'));
  if(meta.name!==name||meta.version!==entry.version)throw Error('Installed package does not match lock: '+name);
  const notices=[];
  for(const file of (await readdir(dir)).filter(f=>noticeName.test(f)).sort()){
   const bytes=await exactNotice(resolve(dir,file));
   notices.push({sourceFile:file,...await publish('npm/'+name+'/'+file+'.txt',bytes)});
  }
  const installedLicense=typeof meta.license==='string'?meta.license:null;
  const declaredLicense=typeof entry.license==='string'?entry.license:null;
  if(!declaredLicense||installedLicense!==declaredLicense)reviewRequired.push({package:name,reason:'LICENSE_METADATA_REVIEW'});
  if(!notices.length)reviewRequired.push({package:name,reason:'NO_ROOT_NOTICE_FILE_FOUND'});
  packages.push({name,version:meta.version,declaredLicense,installedLicense,notices});
 }
 const nativeDir=resolve(app,'third-party-notices/ocr-native');
 const nativeManifest=JSON.parse(await readFile(resolve(nativeDir,'manifest.json'),'utf8'));
 if(nativeManifest.schema!=='sutra-ocr-native-notices/v1'||nativeManifest.upstream.version!==lock.packages['node_modules/tesseract.js-core']?.version)throw Error('OCR native notice version requires review');
 const nativeNotices=[],seen=new Set();
 for(const notice of nativeManifest.notices){
  if(!nativePath.test(notice.file)||notice.file.split('/').some(s=>s==='.'||s==='..')||seen.has(notice.file)||!/^[a-f0-9]{40}$/.test(notice.blobSha))throw Error('Invalid OCR notice pin');
  seen.add(notice.file);
  const bytes=await exactNotice(resolve(nativeDir,notice.file));
  if(blob(bytes)!==notice.blobSha)throw Error('OCR notice upstream blob mismatch: '+notice.file);
  nativeNotices.push({...notice,...await publish('ocr-native/'+notice.file,bytes)});
 }
 const nativeFiles=['tesseract-core-lstm.wasm','tesseract-core-lstm.wasm.js','tesseract-core-simd-lstm.wasm','tesseract-core-simd-lstm.wasm.js'];
 if(!Array.isArray(nativeManifest.binaryReferences)||JSON.stringify(nativeManifest.binaryReferences.map(x=>x.path))!==JSON.stringify(nativeFiles))throw Error('OCR native binary reference inventory');
 const binaries=[];
 for(const reference of nativeManifest.binaryReferences){
  if(!/^[a-f0-9]{40}$/.test(reference.gitBlob)||!Number.isSafeInteger(reference.bytes)||reference.bytes<1||reference.bytes>8388608)throw Error('Invalid native binary reference');
  const installed=await readFile(resolve(app,'node_modules/tesseract.js-core',reference.path)),published=await readFile(resolve(dist,'ocr-assets/v1/core',reference.path));
  if(!installed.equals(published))throw Error('OCR native installed/published mismatch: '+reference.path);
  const actual={gitBlob:blob(installed),sha256:sha(installed),bytes:installed.length};
  binaries.push({reference,actual,referenceMatch:actual.gitBlob===reference.gitBlob&&actual.bytes===reference.bytes});
 }
 const nativeReferenceMatch=binaries.every(x=>x.referenceMatch);
 console.log('OCR_NATIVE_LINEAGE '+JSON.stringify({upstream:nativeManifest.upstream,referenceMatch:nativeReferenceMatch,binaries,authority:'NONE'}));
 const modelDir=resolve(app,'third-party-notices/ocr-model');
 const model=JSON.parse(await readFile(resolve(modelDir,'manifest.json'),'utf8'));
 if(model.schema!=='sutra-ocr-model-notices/v1'||model.package!=='@tesseract.js-data/eng'||model.version!==lock.packages['node_modules/'+model.package]?.version||model.installedPath!=='4.0.0_best_int/eng.traineddata.gz'||model.publishedPath!=='ocr-assets/v1/lang/eng.traineddata.gz')throw Error('OCR model notice version or path requires review');
 const modelNotices=[],modelSeen=new Set();
 for(const notice of model.notices){
  if(!/^[a-z-]+-LICENSE\.txt$/.test(notice.file)||modelSeen.has(notice.file)||!/^[a-f0-9]{40}$/.test(notice.blobSha))throw Error('Invalid OCR model license pin');
  modelSeen.add(notice.file);const bytes=await exactNotice(resolve(modelDir,notice.file));
  if(blob(bytes)!==notice.blobSha)throw Error('OCR model license upstream blob mismatch: '+notice.file);
  modelNotices.push({...notice,...await publish('ocr-model/'+notice.file,bytes)});
 }
 if(modelNotices.length!==2)throw Error('Review model source notice set');
 const modelBytes=await readFile(resolve(app,'node_modules',model.package,model.installedPath));
 const publishedBytes=await readFile(resolve(dist,model.publishedPath));
 if(!modelBytes.equals(publishedBytes))throw Error('OCR model installed/published mismatch');
 const actualBlob=blob(modelBytes),referenceMatch=actualBlob===model.reference.gitBlob&&modelBytes.length===model.reference.bytes;
 const modelEvidence={package:model.package,version:model.version,installedPath:model.installedPath,publishedPath:model.publishedPath,reference:model.reference,actual:{gitBlob:actualBlob,sha256:sha(modelBytes),bytes:modelBytes.length},referenceMatch,notices:modelNotices,qualification:model.qualification};
 console.log('OCR_MODEL_LINEAGE '+JSON.stringify({actual:modelEvidence.actual,reference:model.reference,referenceMatch,authority:'NONE'}));
 const report={schema:'sutra-third-party-notices/v1',authority:'NONE',packageLockSha256:sha(lockBytes),packages,native:{upstream:nativeManifest.upstream,qualification:nativeManifest.qualification,notices:nativeNotices,buildReferences:nativeManifest.buildReferences,binaries,referenceMatch:nativeReferenceMatch},model:modelEvidence,reviewRequired:[...reviewRequired,{package:'OCR native potential linkage',reason:'BINARY_COMPOSITION_AND_CORRESPONDING_SOURCE_REVIEW'},...(!nativeReferenceMatch?[{package:'tesseract.js-core',reason:'NATIVE_REFERENCE_BYTES_MISMATCH'}]:[]),{package:'eng.traineddata',reason:referenceMatch?'TRAINEDDATA_UPSTREAM_AND_DISTRIBUTION_REVIEW':'TRAINEDDATA_REFERENCE_BYTES_MISMATCH'}],qualification:'Conservative non-dev lock closure and source-submodule notices, not a complete SBOM, final binary linkage audit, legal clearance, or public release approval.'};
 await publish('manifest.json',Buffer.from(JSON.stringify(report,null,2)+'\n'));
 return report;
}
