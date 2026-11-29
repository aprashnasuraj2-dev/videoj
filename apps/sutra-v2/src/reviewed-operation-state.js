// Presentation boundary only. Never infer a remote effect's outcome from a local exception.
const known=/^(DRAFT|COMPILER|SEMANTIC|REVISION|CASE|RESTORE|CLARIFICATION|EXPRESSION|WORLD_GRID|COUNTERFACTUAL|BRANCH|TABLE|HISTORY|ACQUISITION|INTERVAL|BINOMIAL|FISHER|QUESTION|TEXT_FILE|PROBE_SUITE|EVIDENCE_RECOVERY|PROVENANCE|BINDING_SUGGESTION|MAPPING_REVIEW|MERGE_HISTORY|LOCAL_BINDING|DRAFT_CHECKPOINT|WORKSPACE_CHECKPOINT|EVIDENCE_PIN_CARD|STRICT_JSON)_[A-Z0-9_]{1,64}$/;
export function reviewedOperationState(error){
 const localBinding=typeof error?.code==='string'&&/^[A-Z0-9_]{1,64}$/.test(error.code)&&error.message==='Local binding plan refused ('+error.code+').'?'LOCAL_BINDING_'+error.code:null;
 const strictJson=error instanceof SyntaxError&&error.code==='STRICT_JSON_INVALID'&&error.message==='Invalid, ambiguous or excessive JSON.'?'STRICT_JSON_INVALID':null;
 const code=typeof error?.message==='string'&&known.test(error.message)?error.message:localBinding??strictJson;
 if(code==='HISTORY_HOST_OUTCOME_UNKNOWN')return Object.freeze({state:'unknown',message:'UNKNOWN: remote write outcome was not confirmed. Verify the retained digest before any new write. No automatic retry.',retry:'RECONCILE_FIRST'});
 if(error?.name==='AbortError')return Object.freeze({state:'cancelled',message:'CANCELLED: local work stopped. Cancellation alone does not establish a remote outcome.',retry:'EXPLICIT_NEW_OPERATION'});
 if(code&&/(?:STALE_OR_ROLLED_BACK_HEAD|MISSING_INPUT|MISSING_BINDING|RECOVERY_REQUIRED)$/.test(code))return Object.freeze({state:'recoverable',message:'RECOVERABLE: '+code+'. Review retained evidence or restore the required input before a new operation.',retry:'REVIEW_FIRST'});
 if(code)return Object.freeze({state:'refused',message:'REFUSED: '+code+'.',retry:'CHANGE_INPUT'});
 return Object.freeze({state:'failed',message:'FAILED: the local operation did not complete. No verified result was produced.',retry:'EXPLICIT_NEW_OPERATION'});
}
