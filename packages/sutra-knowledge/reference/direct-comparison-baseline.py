"""Independent, deliberately simple direct-comparison baseline.
Input contains question, reviewed bindings, aliases, and sources only.
No SUTRA imports, no expected labels, no compiled programs, no network.
"""
import json
import itertools
import operator
import re
import sys
import time
from fractions import Fraction

OPS = {"not greater than": operator.le, "not less than": operator.ge,
       "no more than": operator.le, "no less than": operator.ge,
       "greater than": operator.gt, "higher than": operator.gt,
       "less than": operator.lt, "lower than": operator.lt,
       "at least": operator.ge, "at most": operator.le, "equal to": operator.eq}
PATTERN = re.compile(r"Is (.+?) (" + "|".join(OPS) + r") (.+)\?")
YES, NO, ABSTAIN = "CONDITIONALLY_SATISFIED", "CONDITIONALLY_REFUTED", "ABSTAIN"

def compare(case):
    if set(case) != {"question", "sources", "bindings", "aliases"}:
        raise ValueError("BASELINE_INPUT")
    if len(case["question"]) > 2048 or len(case["bindings"]) > 128:
        raise ValueError("BASELINE_LIMIT")
    match = PATTERN.fullmatch(case["question"])
    if not match:
        return ABSTAIN, 0
    left, relation, right = match.groups()
    aliases = {a["alias"]: a["bindingIds"] for a in case["aliases"]}
    if left not in aliases or right not in aliases:
        return ABSTAIN, 0
    if len(aliases[left]) * len(aliases[right]) > 64:
        return ABSTAIN, 0
    sources = {s["id"]: s["text"] for s in case["sources"]}
    bindings = {}
    for id_, source, token, type_ in case["bindings"]:
        if not re.fullmatch(r"-?\d+(?:\.\d+)?%?", token) or sources[source].count(token) != 1:
            raise ValueError("BASELINE_BINDING")
        value = Fraction(token[:-1]) / 100 if token.endswith("%") else Fraction(token)
        bindings[id_] = (value, type_)
    outcomes = []
    for a, b in itertools.product(aliases[left], aliases[right]):
        x, tx = bindings[a]
        y, ty = bindings[b]
        outcomes.append((YES if OPS[relation](x, y) else NO) if tx == ty else ABSTAIN)
    return (outcomes[0] if outcomes and len(set(outcomes)) == 1 else ABSTAIN), len(outcomes)

def main():
    raw = sys.stdin.buffer.read(2_000_001)
    if len(raw) > 2_000_000:
        raise ValueError("BASELINE_LIMIT")
    cases = json.loads(raw)
    if not isinstance(cases, list) or not 1 <= len(cases) <= 100:
        raise ValueError("BASELINE_CASES")
    rows = []
    for case in cases:
        start = time.perf_counter_ns()
        answer, count = compare(case)
        rows.append({"answer": answer, "candidateCount": count,
                     "elapsedNs": time.perf_counter_ns() - start})
    print(json.dumps(rows, separators=(",", ":")))

if __name__ == "__main__":
    main()
