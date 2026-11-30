// Versioned deterministic case enumeration. Expected outputs are independent
// BigInt arithmetic, not copied from engine responses.
export const CONFORMANCE_PROFILE='sutra-core-conformance/v1';
const gcd=(a,b)=>b===0n?(a<0n?-a:a):gcd(b,a%b);
function ratio(n,d=1n){if(d<0n){n=-n;d=-d;}const g=gcd(n,d);return String(n/g)+'/'+String(d/g);}
const values=[-7n,-3n,-1n,0n,1n,2n,3n,5n,11n];
const input=(id,value,dimension=[0,0,0])=>({id,kind:'input',value:String(value),dimension,basis:'Conformance synthetic declaration'});
const text=nodes=>JSON.stringify({schemaVersion:1,nodes});
export function conformanceCases(){
 const cases=[];
 for(const a of values)for(const b of values)for(const op of ['add','sub','mul','div','gt']){
  const constraint=op==='gt',graphText=text([input('a',a),input('b',b),{id:'result',kind:constraint?'constraint':'derive',op,args:['a','b']}]);
  const outcome=constraint?{status:a>b?'constraint_satisfied':'constraint_refuted',comparison:'gt'}:op==='div'&&b===0n?{status:'indeterminate',reason:'DIVISION_BY_ZERO'}:{status:'computed',value:op==='add'?ratio(a+b):op==='sub'?ratio(a-b):op==='mul'?ratio(a*b):ratio(a,b),dimension:[0,0,0]};
  cases.push({id:op+'_'+a+'_'+b,graphText,outcome});
 }
 for(const op of ['add','sub','gt'])cases.push({id:'dimension_mismatch_'+op,graphText:text([input('a',1,[1,0,0]),input('b',2),{id:'result',kind:op==='gt'?'constraint':'derive',op,args:['a','b']}]),outcome:{status:'incompatible',reason:'DIMENSION_MISMATCH'}});
 for(const [id,nodes] of [['duplicate',[input('a',1),input('a',2)]],['missing',[input('a',1),{id:'result',kind:'derive',op:'add',args:['a','b']}]],['cycle',[input('a',1),{id:'result',kind:'derive',op:'add',args:['a','result']}]],['unknown_operation',[input('a',1),input('b',2),{id:'result',kind:'derive',op:'pow',args:['a','b']}]],['dimension_limit',[input('a',1,[17,0,0])]]])cases.push({id,graphText:text(nodes),refused:true});
 return cases;
}
