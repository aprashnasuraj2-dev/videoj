// Canonical host-visible operation state. This classifies execution knowledge,
// not factual truth, provider billing, or whether a remote side effect stopped.
export const OUTCOME_STATES=Object.freeze(['not_started','awaiting_approval','running','refused','failed','cancelled','outcome_unknown','recoverable','verified_complete']);
const statuses=new Set(['queued','idle','not-run','waiting','executing','validating','running','working','refused','blocked','failed','cancelled','stopped','unknown','timeout','stale','partial','paused','incomplete','unadmitted','completed','proposal-admitted','abstained','rejected']);
const phases=new Set(['consent-requested','consent-granted','consent-denied','dispatch-attempt','response','refused','cancelled','skip-budget','skip-profile']);
export function classifyOutcomeState({status,phase,dispatched=false,responseObserved=false,recoverable=false}={}){
 if(typeof status!=='string'||!statuses.has(status)||phase!==undefined&&(typeof phase!=='string'||!phases.has(phase))||typeof dispatched!=='boolean'||typeof responseObserved!=='boolean'||typeof recoverable!=='boolean')throw TypeError('OUTCOME_STATE_INPUT');
 if(responseObserved&&!dispatched)throw TypeError('OUTCOME_STATE_RESPONSE_WITHOUT_DISPATCH');
 if(dispatched&&!responseObserved&&(['failed','cancelled','stopped','unknown','timeout','stale','partial','refused','completed','blocked','abstained','rejected','paused','incomplete','unadmitted','proposal-admitted'].includes(status)||recoverable||['response','refused','cancelled'].includes(phase)))return 'outcome_unknown';
 if(recoverable||['partial','paused','stale','incomplete','unadmitted'].includes(status))return 'recoverable';
 if(phase==='consent-requested'||status==='waiting')return 'awaiting_approval';
 if(['executing','validating','running','working','proposal-admitted'].includes(status)||phase==='consent-granted'||phase==='dispatch-attempt')return 'running';
 if(['queued','idle','not-run'].includes(status)||['skip-budget','skip-profile'].includes(phase))return 'not_started';
 if(status==='completed'||phase==='response')return 'verified_complete';
 if(status==='failed'||status==='timeout')return 'failed';
 if(status==='cancelled'||status==='stopped')return 'cancelled';
 if(['refused','blocked','abstained','rejected'].includes(status)||phase==='consent-denied'||phase==='refused')return 'refused';
 if(status==='unknown')return 'outcome_unknown';
 return 'recoverable';
}
export function describeOutcomeState(state){
 if(!OUTCOME_STATES.includes(state))throw TypeError('OUTCOME_STATE');
 return ({not_started:'Not started',awaiting_approval:'Awaiting approval',running:'Running',refused:'Refused',failed:'Failed',cancelled:'Cancelled locally',outcome_unknown:'Remote outcome unknown',recoverable:'Recoverable',verified_complete:'Verified complete'})[state];
}
