// Loopback-only ephemeral integration fixture. Never referenced by production.
import {InferenceQuota} from '../quota.js';
import {durableReviewAlarm,reviewRoute,serveDurableReview} from '../durable-review.js';
export class ReviewFixture extends InferenceQuota {
 async alarm(){
  const saved=await this.ctx.storage.get('durable-review/v1');
  const logical=Math.max(Date.now(),saved?.nextAt??0);
  this.clock=()=>logical;
  await durableReviewAlarm(this,async(_,s,now)=>{
   if(s.step===0)return {text:'Analyst: Saturday can reach people with evening shifts.'};
   if(s.step===1&&s.attempts===0)return {wait:'PROVIDER',nextAt:now+60000};
   if(s.step===1){if(s.notes.length!==1)throw Error('Expected one persisted analyst handoff');return {text:'Critic: weekday regulars might not be free on Saturday.'};}
   if(s.notes.map(x=>x.stage).join(',')!=='analyst,critic')throw Error('Both review steps must be retained');
   return {text:'Recommendation: Choose Saturday if it reaches shift workers. Hypothetical counterexample: weekday regulars may not be free. What to measure: Compare unique attendees on both schedules.'};
  });
  this.clock=Date.now;
  const changed=await this.ctx.storage.get('durable-review/v1');
  if(changed?.state==='queued')await this.ctx.storage.setAlarm(Date.now()+(changed.reason==='PROVIDER'?6500:600));
 }
}
export default {async fetch(request,env){
 const {pathname}=new URL(request.url);
 if(pathname==='/health')return Response.json({fixture:true});
 if(!reviewRoute(pathname))return new Response('',{status:404});
 const origin='https://sutra.test';
 const input=new Request(origin+pathname,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,'CF-Connecting-IP':'192.0.2.42'},body:await request.text()});
 return serveDurableReview(input,{...env,SUTRA_ALLOWED_ORIGIN:origin,SUTRA_DURABLE_REVIEW:'true',SUTRA_CLIENT_HASH_SECRET:'x'.repeat(32)},pathname);
}};
