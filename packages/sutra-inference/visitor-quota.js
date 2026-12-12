// Tab-local conservative reservations, not provider tokenization, quota or billing.
export function createVisitorQuota({clock=Date.now,maxRequestsPerMinute=60,maxOutputTokensPerMinute=32768}={}){
 const fail=code=>{const e=Error(code);e.code=code;throw e;};
 const valid=v=>Number.isSafeInteger(v)&&v>=1&&v<=120;
 const validTokens=v=>Number.isSafeInteger(v)&&v>=16&&v<=245760;
 if(!valid(maxRequestsPerMinute)||!validTokens(maxOutputTokensPerMinute)||typeof clock!=='function')fail('LOCAL_QUOTA_CONFIG');
 let limit=maxRequestsPerMinute,tokenLimit=maxOutputTokensPerMinute,last=-1;const reservations=[];
 const current=()=>{const now=clock();if(!Number.isSafeInteger(now)||now<0||now<last)fail('LOCAL_QUOTA_CLOCK');last=now;while(reservations.length&&now-reservations[0].time>=60000)reservations.shift();return now;};
 const output=()=>reservations.reduce((n,r)=>n+r.tokens,0);
 return Object.freeze({
  configure(value,tokens=tokenLimit){if(!valid(value)||!validTokens(tokens))fail('LOCAL_QUOTA_CONFIG');current();limit=value;tokenLimit=tokens;},
  reserve(tokens=512){if(!Number.isSafeInteger(tokens)||tokens<16||tokens>2048)fail('LOCAL_QUOTA_CONFIG');const now=current();if(reservations.length>=limit)fail('LOCAL_REQUEST_LIMIT');if(output()+tokens>tokenLimit)fail('LOCAL_OUTPUT_LIMIT');reservations.push({time:now,tokens});},
  snapshot(){current();const used=output();return Object.freeze({requestsPerMinute:limit,reservedRequests:reservations.length,remaining:Math.max(0,limit-reservations.length),outputTokensPerMinute:tokenLimit,reservedOutputTokens:used,remainingOutputTokens:Math.max(0,tokenLimit-used)});}
 });
}
