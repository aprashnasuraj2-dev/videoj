import test from 'node:test';import assert from 'node:assert/strict';import {describeTaskConfiguration} from './task-configuration.mjs';
test('local snapshot reports configured incompatibility without claiming admission',()=>{
 const s=describeTaskConfiguration({mode:'byok',local:{source:'generated',name:'club',roles:['planner','specialist'],digests:{definition:'a'.repeat(64)}},account:{account:{provider:'openai',model:'example'},strategy:'manual',roleOverrides:[],maxCalls:8,maxOutput:512,fallback:false,allowPaid:false},workspaceTool:true}).join('\n');
 assert.match(s,/not execution or approval/);assert.match(s,/Incompatible selection/);assert.match(s,/openai \/ example/);assert.match(s,/maximum attempts: 8/);
});
test('configuration does not display credential-bearing malformed MCP URLs',()=>{
 const s=describeTaskConfiguration({mode:'public',mcp:{url:'https://user:secret@example.test/?token=private'}}).join('\n');assert.match(s,/unresolved destination/);assert.doesNotMatch(s,/secret|private/);assert.match(s,/not established/);
 assert.match(describeTaskConfiguration({mode:'local'}).join('\n'),/zero model inference/);
});
