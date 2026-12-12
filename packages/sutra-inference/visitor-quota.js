// Conservative in-memory visitor-owned request limiter. Not provider quota,
// billing evidence, cross-tab enforcement or proof of tokenization.
export function createVisitorQuota({clock=Date.now,maxRequestsPerMinute=60}={}){
 const fail=code=>{const e=Error(code);e.code=code;throw e;};
 let limit=maxRequestsPerMinute,last=-1;const times=[];
 const valid=v=>Number.isSafeInteger(v)&&v>=1&&v<=120;
 if(!valid(limit)||typeof clock!=='function')fail('LOCAL_QUOTA_CONFIG');
 const current=()=>{const now=clock();if(!Number.isSafeInteger(now)||now<0||now<last)fail('LOCAL_QUOTA_CLOCK');last=now;while(times.length&&now-times[0]>=60000)times.shift();return now;};
 return Object.freeze({
  configure(value){if(!valid(value))fail('LOCAL_QUOTA_CONFIG');current();limit=value;},
  reserve(){const now=current();if(times.length>=limit)fail('LOCAL_REQUEST_LIMIT');times.push(now);},
  snapshot(){current();return Object.freeze({requestsPerMinute:limit,reservedRequests:times.length,remaining:Math.max(0,limit-times.length)});}
 });
}
