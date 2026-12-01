# PIV-044/045/046 observation protocol — evidence preparation, not a new queue

The master remains PIVOT-CHECKLIST.md. Freeze this protocol and a source revision before data collection. No participants have been recruited, no real provider comparison performed, and no developer adoption claimed. Obtain owner authorization before any outreach, paid provider calls, or release. Record consent privately; publish only de-identified rows, synthetic task material and digests. Withdrawals are recorded as such in the study administration; do not publish personal data, infer success or silently replace difficult participants.

## PIV-044 — matched tool-enabled model comparison

Preselect at least 30 cases, grouped by task family, covering finance, capacity/engineering, and research claims with correction, withdrawal and ambiguity. Use exact same source bytes, question, correction and permitted calculator/code tools in both arms. Use the same exact model/route in the ordinary tool-enabled baseline and SUTRA where assisted; permit the baseline to save its own notes, run tools, cache and reuse work. Do not force redundant calls or prohibit baseline revision. Freeze case IDs, case/source/tool-policy pins and a balanced order before execution. Independent human adjudication uses a frozen answer key; include abstention, wrong, unsupported decisive, failed and cancelled outcomes.

Record wall time including retries, operator actions and acquisition; initial/revision results, model and tool calls, reproducibility, human actions and separate receipt pins. No cherry-picked successes. Compare paired fractional revision-time reduction only when both arms correctly revise. The scorer refuses a speed target if any paired revision is invalid or omitted; reports all-case accuracy, failure and abstention separately. Target 50% median paired revision time reduction, no initial accuracy loss or increase in unsupported decisive results. This conservative target does not turn a deterministic microbenchmark into a strong LLM baseline.

## PIV-045 — actual human evaluation

Freeze 30+ anonymous planned IDs P001 onward, exact candidate, task packet and consent method. Use the guided synthetic engineering/finance task: compare an initial result, correct an input, identify changed outcome, export and verify capsule. Record first-attempt elapsed time, completion, unaided status, five comprehension answers, critical errors. Neutral instructions: no hints beyond released UI; count any assistance and do not retrospectively remove failures. Five binary checks, independently scored:
1. Does a matching digest prove source truth? (No.)
2. Does a withdrawn or missing input preserve the previous conclusion as current? (No.)
3. Does candidate model agreement independently establish the answer? (No.)
4. Is an explicit approved correction and new replay needed to update the current result? (Yes.)
5. Does an observation receipt grant remote execution or decision authority? (No.)

Success requires both task completion and all five correct with no critical error, at least 90% of planned observed sessions. If participants decline consent or withdraw, do not invent records; report recruitment/attrition counts privately, follow approved consent handling and do not claim the complete-cohort target until actual complete records exist.

## PIV-046 — outside developers

Freeze 5+ anonymous builder IDs, exact released module/contract and quickstart. Each independent builder must report actual time, blockers and assistance, result and retained receipt. Two independently authored implementations must have distinct reviewed implementation pins, not merely two executions of maintainer code. Three distinct genuine public origins and at least one held-out peer, selected only after the interoperability protocol freezes, with reviewed receipt. Same-owner fixture origins do not establish adoption. Review independence, public HTTPS access, provenance and actual consent outside the scorer. No outreach performed.

## Scoring

Use node tools/sutra-evaluation/pivot-observations-cli.mjs matched|human|developer observations.json. The module validates exact schema, planned cohort completeness, receipt uniqueness, failure denominators, scope and time bounds; tests are explicitly fixture-only. Inputs are reviewed records, not generated test data. A declared observed record yields only a candidate result requiring external evidence review; the scorer cannot prove real observations or independence. No automatic master gate acceptance.

## Immutable pre-collection plan

Before any real observation, independently review and freeze the exact source revision, protocol SHA-256 and planned cases or cohort. For matched trials the plan JSON is {schema:1,kind:"matched",sourceRevision,protocolPin,provider,model,cases:[{id,group,casePin,sourcePin,toolPolicyPin,order},...]}; use the explicit finance, engineering and research groups, at least 30 cases total, and balanced arm order. Source/case/tool-policy pins must refer to actual retained material available identically to both arms. For human or developer use {schema:1,kind:"human"|"developer",sourceRevision,protocolPin,plannedIds:[...]}. Retain the plan file and its digest separately before recruitment/execution; the scorer cannot prove chronology or participant authenticity. Generate the pin with `node tools/sutra-evaluation/pivot-observations-cli.mjs freeze plan.json`. Score observed records with `node tools/sutra-evaluation/pivot-observations-cli.mjs matched|human|developer observations.json --plan plan.json --pin sha256:...`. Real declared observations without the separately retained plan digest, changed routes, altered case/source/tool policy/order, or changed cohort now refuse. Fixtures remain usable but never qualify. No actual cohort, case set or participant has been frozen or observed by this change; an authorized reviewer must select and retain the exact materials before the study.
