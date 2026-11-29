// Independent direct-set oracle against exact compiled binary, not Rust's
// implementation. Run in a fresh bounded CI process; no provider/network.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const pop=n=>{let c=0;for(;n;n>>>=1)c+=n&1;return c;};
export function oracle(n,m,sat,no,rows,budget){
 const worlds=Array.from({length:n},(_,i)=>i),all=(1<<m)-1;
 const alive=s=>worlds.filter(i=>rows.every((mask,j)=>!(s&(1<<j))||mask&(1<<i)));
 const classify=w=>!w.length?0:w.every(i=>sat&(1<<i))?1:w.every(i=>no&(1<<i))?2:w.some(i=>!((sat|no)&(1<<i)))?4:3;
 const order=Array.from({length:1<<m},(_,i)=>i).sort((a,b)=>pop(a)-pop(b)||a-b),prefix=order.slice(0,budget),families=[[],[],[]];
 for(const s of prefix){const kind=classify(alive(s));if(kind<3&&!order.some(p=>p!==s&&(p&s)===p&&classify(alive(p))===kind))families[kind].push(s);}
 const min=families[0].length?pop(families[0][0]):0xffffffff;
 const complete=prefix.length===order.length;
 const minComplete=min===0xffffffff?complete:order.filter(s=>pop(s)<=min).every(s=>prefix.includes(s));
 return {current:classify(alive(all)),surviving:alive(all).reduce((a,i)=>a|(1<<i),0),complete:Number(complete),evaluated:prefix.length,total:order.length,min,minComplete:Number(minComplete),families};
}
const pack=rows=>rows.reduce((a,v,i)=>a|(BigInt(v)<<BigInt(12*i)),0n);
export async function verifyWasm(bytes,expected){
 const sha256=createHash('sha256').update(bytes).digest('hex');assert.equal(sha256,expected);assert.ok(bytes.length>0&&bytes.length<=1048576);
 const mod=await WebAssembly.compile(bytes);assert.deepEqual(WebAssembly.Module.imports(mod),[]);
 const {exports:e}=await WebAssembly.instantiate(mod,{});assert.equal(typeof e.support_analyze,'function');assert.equal(typeof e.support_read,'function');assert.ok(e.memory instanceof WebAssembly.Memory);
 let cases=0;const start=performance.now(),initial=e.memory.buffer.byteLength;
 function check(n,sat,no,rows,budget){
  const m=rows.length,expected=oracle(n,m,sat,no,rows,budget),code=e.support_analyze(n,m,sat,no,pack(rows.slice(0,4)),pack(rows.slice(4)),budget)>>>0;assert.equal(code,0);
  const read=(f,i=0)=>e.support_read(f,i)>>>0;
  assert.deepEqual([0,1,2,3,4,5,6].map(f=>read(f)),[expected.current,expected.surviving,expected.complete,expected.evaluated,expected.total,expected.min,expected.minComplete]);
  for(let i=0;i<3;i++){assert.equal(read(7+i),expected.families[i].length);assert.deepEqual(Array.from({length:read(7+i)},(_,j)=>read(10+i,j)),expected.families[i]);assert.equal(read(10+i,read(7+i)),0xffffffff);}
  cases++;
 }
 for(let a=0;a<8;a++)for(let b=0;b<8;b++)for(let c=0;c<8;c++)for(let code=0;code<27;code++){
  let x=code,sat=0,no=0;for(let i=0;i<3;i++){const d=x%3;x=Math.floor(x/3);if(d===0)sat|=1<<i;if(d===1)no|=1<<i;}check(3,sat,no,[a,b,c],8);
 }
 for(const budget of [0,1,17,128,256])check(12,0x555,0xaaa,[0x7ff,0xbff,0xdff,0xeff,0xf7f,0xfbf,0xfdf,0xfef],budget);
 for(const input of [[0,0,0,0,0n,0n,0],[13,0,0,0,0n,0n,1],[3,9,1,2,0n,0n,8],[3,1,1,1,7n,0n,2],[3,1,1,2,8n,0n,2],[3,0,1,2,0n,0n,257]]){assert.equal(e.support_analyze(...input)>>>0,0xffffffff);assert.equal(e.support_read(0,0)>>>0,0xffffffff);}
 const after=e.memory.buffer.byteLength;assert.ok(initial<=after&&after<=16777216);
 assert.throws(()=>e.memory.grow(257),RangeError);
 return {schema:'sutra-wasm-resource/v1',sha256,bytes:bytes.length,cases,invalidControls:6,initialMemoryBytes:initial,finalMemoryBytes:after,maxMemoryBytes:16777216,elapsedMs:performance.now()-start,rssBytes:process.memoryUsage().rss,node:process.version,qualification:'Observed direct-set parity in independent Node WebAssembly runtime; no proof of arbitrary input performance or browser engine equivalence.'};
}
if(process.argv[2]){const bytes=readFileSync(process.argv[2]),expected=process.argv[3],output=process.argv[4];const result=await verifyWasm(bytes,expected);if(output)writeFileSync(output,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));}
