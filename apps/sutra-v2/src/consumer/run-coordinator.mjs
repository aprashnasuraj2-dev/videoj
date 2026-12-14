const exact=v=>typeof v==='string'&&v.length>0&&v.length<=512;
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const snapshot=value=>structuredClone(value);
export function createRunPlan(input={}){
 const {taskId,rubricVersion,mode,routeRef,provider,model,rootNetwork,limits={},peerPin=null}=input;
 if(!exact(taskId)||!exact(rubricVersion)||!['public','byok'].includes(mode)||!exact(routeRef)||!exact(provider)||!exact(model))throw Error('COMPARISON_PLAN');
 if(!rootNetwork||!exact(rootNetwork.name)||!exact(rootNetwork.definitionDigest))throw Error('COMPARISON_ROOT');
 const normalizedLimits={maxModelCalls:limits.maxModelCalls??8,maxToolCalls:limits.maxToolCalls??6,maxTotalCalls:limits.maxTotalCalls??12};
 if(!integer(normalizedLimits.maxModelCalls,1,20)||!integer(normalizedLimits.maxToolCalls,0,24)||!integer(normalizedLimits.maxTotalCalls,1,24))throw Error('COMPARISON_LIMITS');
 if(peerPin!==null&&(!peerPin||!exact(peerPin.url)||!exact(peerPin.manifestDigest)||!exact(peerPin.definitionDigest)))throw Error('COMPARISON_PEER');
 return Object.freeze({taskId,rubricVersion,mode,routeRef,provider,model,rootNetwork:Object.freeze(snapshot(rootNetwork)),limits:Object.freeze(normalizedLimits),peerPin:peerPin?Object.freeze(snapshot(peerPin)):null});
}
const armRecord=(name,status,result,error,elapsedMs)=>Object.freeze({name,status,elapsedMs,...(result?{result:snapshot(result)}:{}),...(error?{error:error?.code??error?.name??'RUN_FAILED'}:{})});
export function createComparisonCoordinator({executeArm,now=()=>performance.now()}={}){
 if(typeof executeArm!=='function')throw Error('COMPARISON_EXECUTOR');
 let active=null;const stop=()=>active?.abort();
 async function run({plan,task,rubric}={}){
  if(active)throw Error('COMPARISON_ACTIVE');if(!plan||typeof task!=='string'||!task.trim()||task.length>2000||!rubric)throw Error('COMPARISON_INPUT');
  const root=new AbortController();active=root;
  const execute=async(name,peerPin)=>{
   if(root.signal.aborted)return armRecord(name,'cancelled',null,{code:'CANCELLED'},0);
   const started=now(),controller=new AbortController(),cancel=()=>controller.abort(root.signal.reason);root.signal.addEventListener('abort',cancel,{once:true});
   // Every arm receives the same independent ceiling. Sharing remaining calls
   // across arms would systematically disadvantage later arms.
   const budget={remaining:plan.limits.maxTotalCalls};
   try{
    const result=await executeArm({name,task,plan,rubric:snapshot(rubric),peerPin,signal:controller.signal,budget,history:[],toolState:new Map()});
    if(controller.signal.aborted)throw Object.assign(Error('cancelled'),{code:'CANCELLED'});
    if(!result||result.routeRef!==plan.routeRef||result.provider!==plan.provider||result.model!==plan.model)throw Object.assign(Error('route changed'),{code:'ROUTE_CHANGED'});
    return armRecord(name,'completed',result,null,Math.max(0,now()-started));
   }catch(error){return armRecord(name,error?.code==='CANCELLED'?'cancelled':'failed',null,error,Math.max(0,now()-started));}
   finally{root.signal.removeEventListener('abort',cancel);}
  };
  try{
   const direct=await execute('direct',null);
   if(root.signal.aborted)return Object.freeze({plan,comparable:false,status:'incomplete',arms:Object.freeze({direct,a:armRecord('baseline','cancelled',null,{code:'CANCELLED'},0),b:armRecord('peer','cancelled',null,{code:'CANCELLED'},0)})});
   const a=await execute('baseline',null);
   if(root.signal.aborted)return Object.freeze({plan,comparable:false,status:'incomplete',arms:Object.freeze({direct,a,b:armRecord('peer','cancelled',null,{code:'CANCELLED'},0)})});
   const b=plan.peerPin?await execute('peer',plan.peerPin):armRecord('peer','missing',null,{code:'PEER_REQUIRED'},0);
   const completed=[direct,a,b].every(x=>x.status==='completed');
   const same=completed&&[direct,a,b].every(x=>x.result.routeRef===plan.routeRef&&x.result.provider===plan.provider&&x.result.model===plan.model);
   return Object.freeze({plan,comparable:same,status:same?'complete':'incomplete',arms:Object.freeze({direct,a,b})});
  }finally{active=null;}
 }
 return Object.freeze({run,stop,get active(){return !!active;}});
}
