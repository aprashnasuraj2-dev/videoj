import test from 'node:test';
import assert from 'node:assert/strict';
import {failureExplanation} from './failure-explanation.mjs';
test('failure guidance distinguishes account, cost, quota and public route refusal',()=>{
 for(const [code,pattern] of [['AUTHENTICATION',/authentication/],['PAYMENT_REQUIRED',/payment or credits/],['QUOTA',/quota limit/],['MODEL_OR_ENDPOINT_NOT_FOUND',/Rediscover/],['PUBLIC_ROUTE_UNAVAILABLE',/Developer-provided AI is unavailable/],['COMPARISON_ROUTE_NOT_FIXED',/controlled comparison.*fixed physical provider\/model/],['PUBLIC_ROUTE_PIN_MISMATCH',/route changed after review/],['PUBLISHER_ROUTE_MISMATCH',/rejected the fixed comparison route/],['MCP_INVOCATION_REQUIRED',/MCP read/]])assert.match(failureExplanation({code},'byok').message,pattern);
 assert.equal(failureExplanation(Error('ROUTE_APPROVAL_DENIED'),'byok').code,'ROUTE_APPROVAL_DENIED');
});
test('unknown failure prose and prototype properties are never displayed',()=>{
 for(const error of [Error('secret-key https://private.example'),{code:'constructor'},{code:'PRIVATE_TOKEN'},{code:'__proto__'},null]){
  const f=failureExplanation(error,'public');assert.equal(f.code,'RUN_FAILED');assert.doesNotMatch(f.message,/secret-key|private.example|PRIVATE_TOKEN/);
 }
});

test('runtime provider-prefixed errors keep the correct fixed guidance',()=>{
 assert.equal(failureExplanation({code:'PROVIDER_QUOTA'},'byok').code,'PROVIDER_QUOTA');assert.match(failureExplanation({code:'PROVIDER_QUOTA'},'byok').message,/quota limit/);assert.equal(failureExplanation({code:'PROVIDER_constructor'},'byok').code,'RUN_FAILED');
});

test('model discovery and routing errors have actionable fixed guidance',()=>{for(const code of ['CATALOG_REFRESH_REQUIRED','NO_ELIGIBLE_MODEL','MODEL_POOL_CONFIG','MODEL_POOL_LIMIT','MODEL_OUTPUT_LIMIT'])assert.equal(failureExplanation(Error(code),'byok').code,code);});


test('bounded stream and fixed-route cooldown failures remain distinct',()=>{for(const [code,pattern] of [['TTFT_TIMEOUT',/first-token deadline/],['IDLE_TIMEOUT',/inactivity deadline/],['TOTAL_TIMEOUT',/total request deadline/],['MAX_TOKENS',/output limit/],['CONTENT_FILTER',/content filter/],['INCOMPLETE_STREAM',/valid completion signal/],['COMPARISON_ROUTE_COOLDOWN',/fixed physical comparison route.*cooling down/]])assert.match(failureExplanation({code},'public').message,pattern);});
