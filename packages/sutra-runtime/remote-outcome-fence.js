// Per-client, bounded contact ledger. Unknown is sticky for this authority;
// constructing a replacement client requires a fresh host decision.
import {classifyOutcomeState} from './outcome-state.js';
export function createRemoteOutcomeFence({maxAttempts=12}={}){
 if(!Number.isSafeInteger(maxAttempts)||maxAttempts<1||maxAttempts>64)throw TypeError('REMOTE_FENCE_CONFIG');
 const attempts=[];let unknown=false;
 const error=code=>{throw Object.assign(Error('Remote contact refused ('+code+').'),{code});};
 const check=()=>{if(unknown)error('OUTCOME_UNKNOWN');};
 function begin(){
  check();if(attempts.length>=maxAttempts)error('ATTEMPT_LIMIT');
  const row={status:'queued',dispatched:false,responseObserved:false};attempts.push(row);
  return Object.freeze({
   dispatch(){check();if(row.status!=='queued')error('ATTEMPT_STATE');row.dispatched=true;row.status='executing';},
   observed(){if(row.status!=='executing'||!row.dispatched)error('ATTEMPT_STATE');row.responseObserved=true;},
   finish(status){if(!['completed','failed','cancelled','refused'].includes(status)||!['queued','executing'].includes(row.status))error('ATTEMPT_STATE');
    if(status==='completed'&&!row.responseObserved)error('ATTEMPT_STATE');row.status=status;
    if(row.dispatched&&!row.responseObserved)unknown=true;
   }
  });
 }
 function snapshot(){
  const rows=attempts.map(r=>Object.freeze({...r,outcomeState:classifyOutcomeState(r)}));
  return Object.freeze({schema:'sutra-remote-outcome-fence/v1',qualification:'RPC transport outcome only; not application admission or factual truth.',outcomeState:unknown?'outcome_unknown':rows.some(r=>r.status==='executing')?'running':rows.at(-1)?.outcomeState??'not_started',attempts:Object.freeze(rows),blocked:unknown});
 }
 return Object.freeze({check,begin,snapshot});
}
