// Aggregate evidence only, never credentials, messages, or inferred charges.
// One lease per reserved adapter invocation. Unknown outcomes stay unknown.
export function createVisitorUsage(){
 const totals={reservations:0,dispatched:0,active:0,completed:0,notDispatched:0,unknownOutcome:0,reportedCalls:0,missingUsage:0,promptTokens:0,completionTokens:0,totalTokens:0,outputCeilingExceeded:0,reservedOutputTokens:0};
 const safe=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000;
 const add=(k,n=1)=>{if(!Number.isSafeInteger(totals[k]+n))throw Error('LOCAL_USAGE_OVERFLOW');totals[k]+=n;};
 return Object.freeze({
  snapshot:()=>Object.freeze({...totals,authority:'provider-reported-partial-not-billing'}),
  reserve(maxOutputTokens){
   if(!Number.isSafeInteger(maxOutputTokens)||maxOutputTokens<16||maxOutputTokens>2048)throw Error('LOCAL_USAGE_CONFIG');
   add('reservations');add('active');add('reservedOutputTokens',maxOutputTokens);
   let dispatched=false,settled=false;
   return Object.freeze({
    dispatch(){if(settled||dispatched)throw Error('LOCAL_USAGE_DISPATCH');dispatched=true;add('dispatched');},
    finish(success,usage){
     if(settled)return;settled=true;totals.active--;
     if(!dispatched){add('notDispatched');return;}
     if(!success){add('unknownOutcome');return;}
     add('completed');
     if(!usage||!['promptTokens','completionTokens','totalTokens'].every(k=>safe(usage[k]))||usage.promptTokens+usage.completionTokens!==usage.totalTokens){add('missingUsage');return;}
     add('reportedCalls');for(const k of ['promptTokens','completionTokens','totalTokens'])add(k,usage[k]);
     if(usage.completionTokens>maxOutputTokens)add('outputCeilingExceeded');
    }
   });
  }
 });
}
