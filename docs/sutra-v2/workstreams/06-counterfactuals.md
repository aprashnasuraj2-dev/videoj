# Counterfactuals and adversarial challenge

Draft development only. Parent: `092c7971602ee9e294e467efbb0d72c44121e480`.

Existing open gates: V2-LK05, V2-LK06, V2-F05.

Initial slice: Generate material counterexamples, preserve explicit finite search coverage, and test invariant versus reversed conditional outcomes.

State: acceptance contract; implementation pending.

Acceptance: Challenge coincident arithmetic and incomplete worlds; distinguish found witness from proof of absence.

No merge, release, live inference or external contact authorized. Child JS CI is scoped; full integration gates remain mandatory. Record exact source and CI evidence here.


## Parallel session candidate
Implement actual grid expansion audit: recompute both pinned grids, require identical axes/order and immutable prefix, report newly discovered conditional witness pairs. Test joint-only witness discovered at budget 4 vs 3; changed axis ordering refused. No proof of equivalence or empirical completeness.
Exact child CI pending.


## V2-182 candidate
Domain expansion audit matches normalized assignments rather than order-local world IDs, recomputes exact common world rows and witnesses, and reports old evaluated worlds lost to truncation. Tests reordering/adding values, finite budget omission, and non-superset refusal. No empirical completeness claim.
Exact child CI pending.


## V2-183 candidate — resumable streaming counterfactual search
Add a separate large-domain search profile with up to six axes × 32 declared values, total domain capped at 1,000,000,000 assignments, but each call evaluates at most 4,096 worlds and never materializes the Cartesian product. Mixed-radix random access supports deterministic resume; candidate graphs are compiled once, unchanged candidates reuse baseline, chunks expose exact contiguous coverage, and merge refuses overlap or identity drift. The search may stop after all eligible pairs have witnesses, but only full domain exhaustion permits the bounded statement “no witness in this declared domain”; incomplete prefixes never imply equivalence. Regression searches a 262,144-world domain with <=128 evaluations and bounded output, then exhausts a 64-world domain via two chunks. Complexity remains linear in evaluated worlds/candidates; this is bounded scalability, not sublinear semantic proof. Exact child CI pending.


### V2-183 CI correction
Run 45757607945 failed because the regression incorrectly required a distinguishing witness inside the first 128 mixed-radix assignments of the 262,144-world scalability case. Incomplete chunks are specifically allowed to contain no witness. Correct the assertion to require explicit incomplete/non-equivalence qualification, and require an actual witness only after the separate 64-world domain is fully exhausted. Search implementation and coverage rules are unchanged. Prior failure retained; corrected CI pending.


### V2-183 root-cause correction
Corrected run 45758730031 revealed a substantive implementation defect rather than a test issue: the streaming profile read dependency bindings from `compiled.target.bindings`, a field that does not exist. JavaScript `new Set(undefined)` silently produced an empty set, so all candidates were classified static and no counterfactual graph was recomputed. Bindings now come from the compiler target row in `compiled.nodes`; regression explicitly requires fresh counterfactual executions. Both prior failed revisions remain evidence. Corrected CI pending.

## Phase 2 — replay-bound streaming coverage

The original merge accepted mutable, caller-constructed chunk counters, pair sets and witnesses; arbitrary counters could falsely claim domain exhaustion. Local chunks are now deeply frozen, and only actual same-process evaluations enter the fast merge. Imported chunks require a separately retained digest, exact bounded fresh replay, and equality across all fields. Each pair now counts decisive and unresolved evaluations separately; complete enumeration with unresolved arithmetic cannot claim proof of absence. Added cancellation and replay work limits; no claim of independent verification or semantic equivalence. Exact-head CI pending.

## Phase 2 — integrated resumable challenge review

The existing reviewed-investigation surface now offers streaming search over the same explicitly selected quantities, local chunk cancellation and resumption, separate pair-level decisive/unresolved coverage, actual witness assignments and exact export digests. A bounded session refuses more than 4,096 assignments/64 chunks and 256 KiB chunk data. Changing the version or axes invalidates coverage/export; no hypothetical value is adopted. Browser regression checks prefix versus exhausted domain, retained version, actual export and invalidation. Imported records require fresh replay through the existing kernel API; no new independent streaming oracle or human usability claim. Exact-head CI pending.

## Phase 2 — independent streaming coverage oracle

Python reconstructs each mixed-radix assignment, independently compiles admitted candidate graphs and evaluates every candidate with exact arithmetic, including producer baseline-reuse rows. It checks full chunk identity, pair coverage, first witnesses, stop semantics and four independently retained pins, bounded to 4,096 assignments and 64 chunks. Browser CI submits the actual downloaded artifact and eight repinned mutations. Explicit ASCII identifier order replaces locale-dependent ordering for portable replay. Intermediate acquisition run 46183105086 failed the pre-existing wrong-source positive fixture; the corrected fixture remains in history. No independent expert or semantic/empirical acceptance claim. Exact-head CI pending.

## Phase 2 — resource measurement and adversarial merge inputs
A fresh-process benchmark varies 2/4/8 candidate programs, 16/64/256 evaluated
worlds and near-ceiling 61-node graphs. A two-candidate control exhausts the
maximum 4096-world chunk. It records actual executed/reused counts, wall and
CPU time, peak process RSS and output bytes; all coverage and accounting
assertions remain mandatory. The maximum combined eight-candidate,
61-node, 4096-world case is not measured. Measurements are synthetic CI
observations, not production latency targets. Local fast-merge now checks
dense own data and process-local brand before reading caller-controlled
properties; imported chunks still require replay. Exact-head CI pending.

## Phase 2 — material perturbation regression matrix
Seven frozen synthetic contrast cases explicitly exercise year, sign, denominator (including division by zero), population, aggregation, units and causal assumptions. Each case declares expected distinguishing assignment and states before execution, preserves the exact reviewed source version, and independently replays both the actual chunks and a repinned witness mutation in Python. Unit mismatches are not implicitly converted; the alternate normalized quantity is a caller-declared binding. The causal case is conditional arithmetic over competing assumptions, not causal identification. No automatic semantic adoption or human correctness claim. Exact candidate CI required.
