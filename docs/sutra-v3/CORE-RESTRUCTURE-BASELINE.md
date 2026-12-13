# T01 — initial source baseline (2026-12-13)
Status: IN_PROGRESS. Source inventory completed; executable baseline not yet qualified.
 
- Main: `4444a6be10182fadb9eeecaf6dbe3deb8344bb97`.
- Active application: `apps/sutra-v2/`; consumer entry, current shared packages and existing release scripts remain the implementation base.
- Open PR #91: head `87fdd50bd3c54db0def3dbe372dcc1122550cd05`; modifies public admission, inference, associated tests and historical NVIDIA evidence. Candidate reference for T04, not automatically integrated.
- Open PR #92: head `15352444f739128c2082c5a846a68ffd0503f9e8`; modifies consumer peer/session, runtime, and related tests. Candidate reference for T06, not automatically integrated.
- Both PRs have base `c897ba138da205a11189527c33b2965e3fe283ab`; reconcile against pinned main rather than assuming they are current. PR #80 remains open as historical/contextual work, not an active checklist.
 
## T02 source observations
`apps/sutra-v2/index.html` line 6 initially checks Public AI. `src/consumer/main.mjs` lines 50–61 initialize the UI and check public status only while Public AI is selected. The mode-change handlers do not initiate another status check on selecting Public AI. Ordinary example buttons leave the selected route unchanged; only arithmetic and plan-comparison examples switch to local. These are source findings, not a browser reproduction.
 
## Execution environment
- `git ls-remote https://github.com/aprashnasuraj2-dev/videoj.git refs/heads/main`: failed with DNS resolution error in the local execution environment. GitHub connector reads/writes succeeded; a complete local checkout was not available.
- `node --version`: v22.16.0, not the runbook pin 22.23.5.
- `rustup --version`: command not found.
- Production `/build-info.json`: retrieval unavailable in the web client; current deployed revision not verified.
- `npm run build:pages`, `npm run test:knowledge`, `npm run test:investigation-browser`: NOT_RUN; missing checkout/toolchain. Automated browser journeys and live credential-dependent runs: NOT_RUN. No product failures or passes inferred from these infrastructure limitations.
 
## Next engineering action
Reproduce the initial mode/status defect using the existing browser harness on the pinned baseline, then implement T02 against the same shell and tests. Compare the two PR patches against the current main before reusing them. Do not change production or mark earlier evidence current. No recruitment or human testing is part of this work.
