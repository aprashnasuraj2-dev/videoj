# SUTRA Workspace SDK (V3 candidate)
Shared framework-neutral functions used by the actual consumer UI. No duplicate implementation. The public entry exports closed portable starter creation, inspection and re-admission; task brief creation/format/parse; metadata-only execution record projection; living outcome creation/parse/revision/comparison. No UI, storage, provider contact or inference occurs through these functions. Caller-provided data can contain private information; inspect before sharing. Graph admission is not execution permission. Execution records are unsigned historical claims; digests are not signatures or factual proofs. For execution use the separate reviewed runtime and explicit caller adapter/consent. Private package: no npm publication is asserted. Apache-2.0 with existing runtime upstream notices retained. Node 22+ or modern browser with Web Crypto.


## Selective Living Outcome refresh

`createOutcomeDependencies(result)` retains only bounded peer-read identity and digests. `compareOutcomeDependencies(previous, current)` distinguishes unchanged, result-only, artifact-only, combined, missing and added dependencies. `planOutcomeRefresh(previous, current, { bindings })` can narrow a refresh to named claims only when the caller supplies an explicit dependency-to-claim binding; without one it conservatively requires review of the retained answer.

```js
import {planOutcomeRefresh} from './index.mjs';

const plan = planOutcomeRefresh(previous.dependencies, current.dependencies, {
  bindings: [{
    origin: 'https://peer.example',
    network: 'deadline_desk',
    endpoint: 'https://peer.example/mcp',
    tool: 'find_open_calls',
    claimIds: ['deadline-summary']
  }]
});

if (plan.needsReview) {
  for (const impact of plan.impacts) {
    // impact.change is result, artifact, artifact-and-result, missing or added.
    // claimIds is empty unless an explicit binding established selective scope.
    console.log(impact.scope, impact.claimIds);
  }
}
```

This is refresh planning, not truth verification or background monitoring. It performs no network request and never overwrites the retained answer.
