"""Independent replay using Fraction, not the JS scaled-integer algorithm.
Reads a JSON bundle on stdin; output only a success marker or refusal.
"""
import hashlib
import json
import re
import sys
from fractions import Fraction
def require(ok):
    if not ok:
        raise ValueError("PROFILE_REFUSED")
def unique(pairs):
    result = {}
    for key, val in pairs:
        require(key not in result)
        result[key] = val
    return result
def rat(x):
    if x is None:
        return None
    return {"n": str(x.numerator), "d": str(x.denominator)}
def number(s):
    require(isinstance(s, str) and re.fullmatch(r"-?(?:0|[1-9][0-9]{0,8})(?:\.[0-9]{1,6})?", s))
    x = Fraction(s)
    require(not (s.startswith("-") and x == 0))
    return x
def label(s):
    return isinstance(s, str) and re.fullmatch(r"[A-Za-z][A-Za-z0-9_-]{0,63}", s)
def summarize(values, lo, hi):
    obs = sorted(v for v in values if v is not None)
    n, N = len(obs), len(values)
    m = N - n
    require(N > 0)
    mean = sum(obs, Fraction()) / n if n else None
    median = (obs[(n-1)//2] + obs[n//2])/2 if n else None
    var = sum((x-mean)**2 for x in obs)/(n-1) if n > 1 else None
    return {"total": N, "observed": n, "missing": m, "missingFraction": rat(Fraction(m,N)),
            "mean": rat(mean), "median": rat(median), "min": rat(obs[0] if n else None),
            "max": rat(obs[-1] if n else None), "sampleVariance": rat(var),
            "meanLower": rat((sum(obs,Fraction())+m*lo)/N),
            "meanUpper": rat((sum(obs,Fraction())+m*hi)/N)}
def difference(a,b):
    if a is None or b is None:
        return None
    return rat(Fraction(int(a["n"]),int(a["d"]))-Fraction(int(b["n"]),int(b["d"])))
def replay(bundle):
    require(set(bundle)=={"sourceText","sourcePin","options","profile"})
    s, p, opt = bundle["sourceText"], bundle["sourcePin"], bundle["options"]
    require(isinstance(s,str) and len(s)<=262144 and re.fullmatch(r"[\x09\x0a\x20-\x7e]+",s))
    require(p=="sha256:"+hashlib.sha256(s.encode()).hexdigest())
    require(set(opt)=={"unit","condition","lower","upper","referenceGroup","comparisonGroup"})
    unit, condition, ref, cmp = (opt[k] for k in ("unit","condition","referenceGroup","comparisonGroup"))
    require(all(label(x) for x in (unit,condition,ref,cmp)) and ref!=cmp)
    lo, hi = number(opt["lower"]), number(opt["upper"])
    require(lo<=hi)
    lines=s.removesuffix("\n").split("\n")
    require(lines[0]=="id\tgroup\tvalue\tcondition" and 3<=len(lines)<=4097)
    rows, seen, offset = [], set(), len(lines[0])+1
    groups={ref:[],cmp:[]}
    for idx,line in enumerate(lines[1:],2):
        parts=line.split("\t")
        require(len(parts)==4)
        ident,g,raw,c=parts
        require(label(ident) and ident not in seen and g in groups and c==condition)
        seen.add(ident)
        val=number(raw) if raw else None
        require(val is None or lo<=val<=hi)
        groups[g].append(val)
        start=offset+len(ident)+1+len(g)+1
        rows.append({"id":ident,"group":g,"value":rat(val),"locator":{"line":idx,"startOffset":start,"endOffset":start+len(raw),"coordinateSystem":"utf16-source-text"}})
        offset+=len(line)+1
    a,b=summarize(groups[ref],lo,hi),summarize(groups[cmp],lo,hi)
    expected={"version":"sutra-pinned-table-profile/v1","sourcePin":p,"unit":unit,"condition":condition,
              "support":{"lower":opt["lower"],"upper":opt["upper"]},"reference":{"id":ref,**a},"comparison":{"id":cmp,**b},
              "observedMeanDifference":difference(b["mean"],a["mean"]),
              "boundedMeanDifference":{"lower":difference(b["meanLower"],a["meanUpper"]),"upper":difference(b["meanUpper"],a["meanLower"])},
              "missingnessDifference":difference(b["missingFraction"],a["missingFraction"]),"observations":rows,
              "causalStatus":"NOT_IDENTIFIED","obligations":["sampling_frame","assignment_mechanism","confounding","measurement_validity","missingness_mechanism","support_validity"]}
    # Canonical JSON comparison also distinguishes booleans from numbers.
    require(json.dumps(expected,sort_keys=True)==json.dumps(bundle["profile"],sort_keys=True))
if __name__=="__main__":
    try:
        raw=sys.stdin.buffer.read(2_000_001)
        require(len(raw)<=2_000_000)
        replay(json.loads(raw,object_pairs_hook=unique))
    except (ValueError, TypeError, KeyError, ArithmeticError, UnicodeError):
        sys.exit("PROFILE_REFUSED")
    print("PROFILE_REPLAY_OK")
