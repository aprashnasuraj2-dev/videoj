# T01 — reproducible restructure baseline

Date: 2026-12-13  
Status: COMPLETE as a source and evidence baseline. Live production/default-inference qualification remains a separate T04/T14 dependency.

## Pinned starting state

- Repository: `aprashnasuraj2-dev/videoj`.
- `main`: `4444a6be10182fadb9eeecaf6dbe3deb8344bb97`.
- Working branch was created from that main state and is not behind main.
- Active application remains `apps/sutra-v2/`; existing runtime, inference, consent, workspace and knowledge packages remain authoritative.
- PR #91 remains open at `87fdd50bd3c54db0def3dbe372dcc1122550cd05`. Its NVIDIA/public-route changes were reviewed and ported selectively rather than merging the branch.
- PR #92 remains open at `15352444f739128c2082c5a846a68ffd0503f9e8`. Its required-peer work was reviewed and merged manually with newer MCP safety fixes on current main.
- Merged PRs #94–#97 already existed in main and were treated as current behavior, not reimplemented.

## Starting defects and constraints recorded before runtime edits

1. The V3 entry selected Public AI on first visit even when admission could be unavailable.
2. Selecting Public later did not itself initiate a fresh status request.
3. Required-peer logic in the reviewed branch needed reconciliation with newer MCP security changes.
4. Existing BYOK already contained the broad provider/account feature set and therefore had to be preserved rather than replaced.
5. The local execution environment had Node v22.16.0, could not resolve github.com for a normal checkout and did not have rustup. The runbook build/browser commands were therefore not claimed locally.
6. The connector returned no workflow runs directly attached to exact main `4444a6be...`; historical run evidence was retained as historical rather than promoted to a fresh baseline pass.
7. A fresh deployed `/build-info.json` identity was unavailable in the local/web execution context. Production was not changed to obtain one.

## Historical live observations retained, not relabeled as current candidate evidence

The repository's Dec 13 independent qualification report records a release-bound Deadline Desk run at `ac4062361e4ae1be4a2bdf6e090d3d6411194cee`: 6 model calls, 3 agent calls, 8,032 reported tokens and a real public board read. It also records a BacaJelas counterexample where collaboration was about 2.08× slower, used 5× model calls and 13.8× reported tokens while changing 2026 to 2024. A later run preserved 2026. Those observations motivate the controlled A/B design but are not evidence for the new candidate.

## Current implementation candidate

Application/runtime implementation through `173837d19bb3cd3233fd357c6d5d2950a681b8d6` is 25 commits ahead and 0 behind main before this documentation-only qualification update. Draft PR #98 contains the complete restructure implementation and remains unmerged.

The candidate's normal CI contains no production provider calls. The new built-browser comparison fixture intercepts the Public route and Deadline Desk publication locally and labels itself synthetic. Live provider/public-route evidence is kept separate.
