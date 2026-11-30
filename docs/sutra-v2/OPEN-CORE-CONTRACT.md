# SUTRA Core v1 — candidate consumer guide

SUTRA Core reuses the existing reviewed semantic, exact quantity, frontier and portable knowledge kernels. The browser entry already published by SUTRA is `knowledge-runtime.js`; this candidate adds `coreContract` and `executeCore` to that entry. The build generates `sutra-core-contract.json` from the same immutable descriptor. No separate backend, solver, arbitrary code executor, API key or model is required for these operations.

## Consumer example

Load the version of the module you have reviewed from the same-origin release, or an explicitly trusted release origin allowed by your application's CSP. Importing code runs it in the consumer origin; do not import arbitrary peer JavaScript. Release qualification and pinned consumer integrity remain separate.

```js
import {coreContract, executeCore} from './knowledge-runtime.js';
const graphText = JSON.stringify({schemaVersion:1,nodes:[
  {id:'x',kind:'input',value:'2',dimension:[0,0,0],basis:'declared input'},
  {id:'y',kind:'input',value:'3',dimension:[0,0,0],basis:'declared input'},
  {id:'sum',kind:'derive',op:'add',args:['x','y']}
]});
const response = await executeCore(JSON.stringify({
  profile:coreContract.profile,operation:'evaluate_graph',input:{graphText}
}));
if(response.status==='completed'){
  console.log(response.result.report.receipts.find(r=>r.id==='sum').outcome.value);
}
```

Expected fixture result: `5/1`. This is exact arithmetic on caller declarations, not empirical verification.

| Family | Operation | Existing implementation |
|---|---|---|
| Understand | triage_reviewed | semantic-triage.js (reviewed candidates; no natural-language compiler claim) |
| Challenge | challenge_claim | portable-knowledge-operation.js / semantic-witness-search |
| Acquire | plan_observations | frontier.js (finite observation planning, no external fetch) |
| Compute | evaluate_graph | index.js exact quantity verifier |
| Revise | preview_revision, fork_investigation | portable-knowledge-operation.js / investigation-revision |
| Replay | replay_investigation, replay_graph | portable-knowledge-operation.js / index.js |

The top-level request is closed JSON text, max 256 KiB UTF-8 and max depth 16, with strict duplicate-key refusal. Inner kernels enforce their own tighter domain/graph/semantic/pin limits. Two large artifacts may exceed the combined envelope and be refused. Success only means the operation returned: its result may explicitly contain an unresolved, unsupported or false replay outcome. Refusals return a stable category without raw source/error text. No operation authorizes a provider request, publication, evidence adoption, external actions or a mutation of a caller workspace. Actual cross-origin import and independent consumer adoption are not claimed until tested on a real release.

Source tests compare every operation against its original engine and exercise malformed/tampered inputs. Built-entry tests check generated contract parity and an exact graph execution. Existing browser bridge and agent network are retained; adding new agent-callable operations must follow the existing consent and admission contracts rather than silently broadening them.


The manifest candidate now advertises get_core_contract and execute_core through both the page and read-only cross-site action bridge. Bridge requests are capped at 12,000 UTF-8 bytes and results at 48,000 bytes, below the existing transport limit. Larger local Core requests should use the reviewed module rather than the bridge. The action accepts only caller-supplied JSON text, never workspace state. A local two-origin fixture checks import and parity; it is not proof of independent adoption.
