import http from 'node:http';
import {createPrivateKey,createPublicKey,sign,verify} from 'node:crypto';
const V=Buffer.from('SUTRA/shared-authority-witness-view/v1\0');
const T=Buffer.from('SUTRA/shared-authority-witness-transition/v1\0');
const A=Buffer.from('SUTRA/shared-authority-witness-attestation/v1\0');
const ctx=Buffer.from(process.env.CTX??'','hex');
const genesis=Buffer.from(process.env.GENESIS??'','hex');
const authority=createPublicKey(Buffer.from(process.env.AUTHORITY??'','base64').toString());
const authorityRaw=Buffer.from(authority.export({format:'der',type:'spki'})).subarray(-32);
const witness=createPrivateKey(Buffer.from(process.env.WITNESS??'','base64').toString());
let sequence=0,head=Buffer.from(genesis);
const view=()=>{
 const body=Buffer.alloc(68);body.writeUInt32BE(sequence,0);genesis.copy(body,4);head.copy(body,36);
 return Buffer.concat([body,sign(null,Buffer.concat([V,ctx,authorityRaw,body]),witness)]);
};
const server=http.createServer(async(req,res)=>{
 const chunks=[];for await(const c of req)chunks.push(c);const body=Buffer.concat(chunks);
 res.setHeader('content-type','application/octet-stream');res.setHeader('cache-control','no-store');
 if(req.method!=='POST'||req.url?.includes('?')||req.headers['content-type']!=='application/octet-stream'){res.statusCode=400;return res.end();}
 if(req.url==='/witness/view'){
  if(body.length!==32){res.statusCode=400;return res.end();}
  const v=view(),sig=sign(null,Buffer.concat([A,ctx,authorityRaw,body,v]),witness);
  return res.end(Buffer.concat([body,v,sig]));
 }
 if(req.url==='/witness'){
  if(body.length!==128){res.statusCode=400;return res.end();}
  const before=body.subarray(0,32),after=body.subarray(32,64),sig=body.subarray(64);
  if(!before.equals(head)||after.equals(before)||!verify(null,Buffer.concat([T,ctx,before,after]),authority,sig)){res.statusCode=409;return res.end();}
  head=Buffer.from(after);sequence++;return res.end(view());
 }
 res.statusCode=400;res.end();
});
server.listen(0,'127.0.0.1',()=>process.stdout.write(String(server.address().port)+'\n'));
process.on('SIGTERM',()=>server.close(()=>process.exit(0)));
