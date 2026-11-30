// Shared synthetic declarations, not an ISP data export.
export const SUPPORT_SCOPE='support-resolution/synthetic/v1';
export const SUPPORT_BASIS='Synthetic declared support statistics';
export const SUPPORT_IDS=Object.freeze(['bu_ok','bu_total','br_ok','br_total','au_ok','au_total','ar_ok','ar_total']);
const input=(id,value,basis=SUPPORT_BASIS)=>({id,kind:'input',value:String(value),dimension:[0,0,0],basis});
const op=(id,operation,a,b)=>({id,kind:'derive',op:operation,args:[a,b]});
export function supportObservationNodes(alternate=false){return (alternate?[14,20,69,100,80,100,40,50]:[19,20,64,100,90,100,30,50]).map((x,i)=>input(SUPPORT_IDS[i],x));}
export function admitSupportObservation(receipt){
 if(receipt?.scope!==SUPPORT_SCOPE||receipt.authority!=='NONE'||!Array.isArray(receipt.inputs)||receipt.inputs.length!==8)throw Error('SUPPORT_SCOPE');
 const map=new Map(receipt.inputs.map(n=>[n.id,n]));
 const counts=SUPPORT_IDS.map(id=>{const n=map.get(id);if(!n||Object.keys(n).sort().join(',')!=='basis,dimension,id,kind,value'||n.kind!=='input'||n.basis!==SUPPORT_BASIS||JSON.stringify(n.dimension)!=='[0,0,0]'||typeof n.value!=='string'||!/^(?:0|[1-9][0-9]{0,5})$/.test(n.value))throw Error('SUPPORT_INPUT');return Number(n.value);});
 for(let i=0;i<8;i+=2)if(counts[i]>counts[i+1]||counts[i+1]<20)throw Error('SUPPORT_CELL');
 if(counts[0]+counts[2]!==83||counts[1]+counts[3]!==120||counts[4]+counts[6]!==120||counts[5]+counts[7]!==150)throw Error('SUPPORT_AGGREGATE_MISMATCH');
 return SUPPORT_IDS.map((id,i)=>input(id,counts[i]));
}
export function supportGraph(grouped=false,alternate=false,urbanPercent=50,admittedNodes=null){
 if(!Number.isInteger(urbanPercent)||urbanPercent<0||urbanPercent>100)throw RangeError('COMMON_MIX_RANGE');
 const nodes=grouped?[
  ...(admittedNodes??supportObservationNodes(alternate)),
  op('before_ok','add','bu_ok','br_ok'),op('before_total','add','bu_total','br_total'),
  op('after_ok','add','au_ok','ar_ok'),op('after_total','add','au_total','ar_total')
 ]:[input('before_ok',83),input('before_total',120),input('after_ok',120),input('after_total',150)];
 nodes.push(op('before_rate','div','before_ok','before_total'),op('after_rate','div','after_ok','after_total'),op('aggregate_change','sub','after_rate','before_rate'));
 if(grouped){
  nodes.push(input('urban_weight',urbanPercent+'/100','User-selected common urban share'),input('one',1,'Definition of total common share'),op('rural_weight','sub','one','urban_weight'));
  for(const prefix of ['bu','br','au','ar']){
   nodes.push(op(prefix+'_rate','div',prefix+'_ok',prefix+'_total'));
   nodes.push(op(prefix+'_weighted','mul',prefix+'_rate',prefix.endsWith('u')?'urban_weight':'rural_weight'));
  }
  nodes.push(op('before_adjusted','add','bu_weighted','br_weighted'),op('after_adjusted','add','au_weighted','ar_weighted'),op('adjusted_change','sub','after_adjusted','before_adjusted'));
 }
 return JSON.stringify({schemaVersion:1,nodes});
}
export function supportFrontier(urbanPercent=50){
 const world=(id,alternate)=>{const graph=JSON.parse(supportGraph(true,alternate,urbanPercent));graph.nodes.push(input('zero',0),{id:'improvement',kind:'constraint',op:'gt',args:['adjusted_change','zero']});return {id,graphText:JSON.stringify(graph),constraintId:'improvement'};};
 return JSON.stringify({version:1,decisionId:'adjusted_improvement',costUnit:'observation',worlds:[world('reversal',false),world('improvement',true)],observations:[{id:'grouped_breakdown',cost:1,outcomes:{reversal:'reversal',improvement:'improvement'}}]});
}
