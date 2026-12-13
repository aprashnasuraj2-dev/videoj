import test from 'node:test';import assert from 'node:assert/strict';import {providers} from '../../../../packages/sutra-inference/byok-accounts.js';
test('BYOK registry preserves every supported integration in the restructure',()=>{
 assert.deepEqual(Object.keys(providers),['otari','otari_eu','openrouter','openai','anthropic','gemini','groq','nvidia','cerebras','custom']);
 for(const id of Object.keys(providers))assert.ok(providers[id].label);
 assert.equal(providers.custom.base,undefined);
 assert.equal(providers.nvidia.base,'https://integrate.api.nvidia.com/v1');
});
