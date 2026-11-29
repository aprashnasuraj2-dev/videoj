import test from 'node:test';import assert from 'node:assert/strict';
import {reviewedOperationState as classify} from '../src/reviewed-operation-state.js';
test('unknown remote outcomes cannot be labelled as refused or retried',()=>{const r=classify(Error('HISTORY_HOST_OUTCOME_UNKNOWN'));assert.equal(r.state,'unknown');assert.equal(r.retry,'RECONCILE_FIRST');assert.match(r.message,/No automatic retry/);});
test('explicit input refusal, stale recovery, local failure and cancellation are distinct',()=>{for(const [e,s] of [[Error('EXPRESSION_TOKEN'),'refused'],[Error('HISTORY_STALE_OR_ROLLED_BACK_HEAD'),'recoverable'],[new TypeError('private raw exception'),'failed'],[new DOMException('stop','AbortError'),'cancelled']]){const r=classify(e);assert.equal(r.state,s);assert.ok(!r.message.includes('private raw exception'));}assert.equal(classify(Error('HISTORY_HOST_OUTCOME_UNKNOWN')).state,'unknown');});

test('typed local binding refusal is not an unexpected failure',()=>{const e=Object.assign(Error('Local binding plan refused (PLAN_OR_DRAFT_MISMATCH).'),{code:'PLAN_OR_DRAFT_MISMATCH'});assert.equal(classify(e).state,'refused');assert.equal(classify(Object.assign(Error('private text'),{code:'PLAN_OR_DRAFT_MISMATCH'})).state,'failed');});

import {parseUniqueJson} from '../../../packages/sutra-consent/strict-json.js';
test('malformed, duplicate and escaped invalid JSON are typed input refusals, not internal failures',()=>{for(const text of ['{"a":1,"a":2}','{"a":}','"\\x"']){try{parseUniqueJson(text);assert.fail('invalid wire accepted');}catch(e){assert.equal(e.code,'STRICT_JSON_INVALID');assert.equal(classify(e).state,'refused');}}assert.equal(classify(new SyntaxError('unexpected internal syntax')).state,'failed');});
