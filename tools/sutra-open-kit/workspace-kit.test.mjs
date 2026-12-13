import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {buildWorkspaceKit} from './workspace-kit.mjs';
import {verify} from './workspace-kit-verify.mjs';
test('exact detached shared SDK is deterministic, usable without checkout, and tamper evident',async t=>{
 const root=await mkdtemp(join(tmpdir(),'sutra-v3-sdk-test-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const a=join(root,'a'),b=join(root,'b'),m=await buildWorkspaceKit(a),n=await buildWorkspaceKit(b);
 assert.deepEqual(m,n);assert.deepEqual(await verify(a),m);
 const output=execFileSync(process.execPath,[join(a,'example.mjs')],{cwd:a,env:{},encoding:'utf8',timeout:30000});
 assert.match(output,/"scriptedModelCalls":3/);assert.match(output,/"actualProviderRequests":0/);assert.match(output,/"offlineModelCalls":0/);assert.match(output,/"fixtureMatched":1/);
 const p=join(a,'packages/sutra-workspace/index.mjs');await writeFile(p,Buffer.concat([await readFile(p),Buffer.from('\n// tamper\n')]));await assert.rejects(verify(a));
 await assert.rejects(buildWorkspaceKit(b));assert.deepEqual(await verify(b),n);
});
