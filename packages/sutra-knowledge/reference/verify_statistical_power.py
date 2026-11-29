"""Independent standard-library normal CDF and quantile check."""
import json, math, sys
from statistics import NormalDist
normal=NormalDist()
def power(n,d,alpha):
    z=normal.inv_cdf(1-alpha/2)
    shift=abs(d)*math.sqrt(n/2)
    return normal.cdf(-z-shift)+1-normal.cdf(z-shift)
rows=json.load(open(sys.argv[1],encoding='utf-8'))
assert isinstance(rows,list) and len(rows)>=4
for r in rows:
    n=r["analyzedPerGroup"]
    a=r["adjustedAlpha"]
    d=r["standardizedEffect"]
    assert power(n,d,a)>=r["targetPower"]-1e-7
    if n>1: assert power(n-1,d,a)<r["targetPower"]+1e-7
    assert abs(power(n,d,a)-r["achievedPower"])<2e-6
    assert r["recruitedPerGroup"]==math.ceil(n/(1-r["attrition"]))
    assert r["decisionAuthority"]=="NONE"
print(json.dumps({"checked":len(rows),"status":"INDEPENDENT_NORMAL_CDF_PARITY"}))
