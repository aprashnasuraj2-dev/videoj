// Clean adaptation of llmwork error-classify.ts and quota/cooldown architecture.
// MIT Copyright (c) 2026 Tashfeen Ahmed; see docs/engineering/LLMWORK-LICENSE.txt.
// Only actual structured HTTP status determines quota, credit and auth. Do
// not infer daily exhaustion or retryability from arbitrary provider prose.
export function classifyProviderStatus(status){
 if(status===401)return 'AUTHENTICATION';
 if(status===402)return 'PAYMENT_REQUIRED';
 if(status===403)return 'FORBIDDEN';
 if(status===404||status===410)return 'MODEL_OR_ENDPOINT_NOT_FOUND';
 if(status===429)return 'QUOTA';
 if(status===408||status>=500&&status<=599)return 'UNAVAILABLE';
 return 'REQUEST_REJECTED';
}
export function retryAfterMillis(value,now){
 if(typeof value!=='string'||value.length>128||!Number.isSafeInteger(now))return null;
 let ms;
 if(/^\d{1,10}$/.test(value.trim()))ms=Number(value.trim())*1000;
 else if(/^[A-Za-z]{3}, \d{2} [A-Za-z]{3} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(value))ms=Date.parse(value)-now;
 else return null;
 // An invalid or expired value is unknown. Never shorten provider cooldowns.
 return Number.isSafeInteger(ms)&&ms>0&&ms<=7*86400000?ms:null;
}
