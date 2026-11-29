"""Independent replay of all 200 frozen cases and matched arm scores."""
import hashlib
import json
import math
import sys
from fractions import Fraction
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from verify_pinned_table_profile import replay, require, rat, unique
PIN='sha256:0dd9a9355ab7e37a99d82227c8d57810843d72934eae86b5eb32bead0536405d'
ARMS=['full','completeCase','noBounds','ignoreCondition','ignoreSupport']
def accepted(lo,hi):
    return {'status':'accepted','lower':rat(lo),'upper':rat(hi)}
def declined(status):
    return {'status':status,'lower':None,'upper':None}
def observations(rows):
    return [[Fraction(x[2]) for x in rows if x[1]==g and x[2]] for g in ('control','treated')]
def point(rows):
    a,b=observations(rows)
    if not a or not b:return declined('abstained')
    value=sum(b)/len(b)-sum(a)/len(a)
    return accepted(value,value)
def bounds(rows,opt,ignore_condition=False,ignore_support=False):
    lo,hi=Fraction(opt['lower']),Fraction(opt['upper'])
    if not ignore_condition and any(x[3]!=opt['condition'] for x in rows):return declined('refused')
    values=[Fraction(x[2]) for x in rows if x[2]]
    if ignore_support:lo=min(lo,*values);hi=max(hi,*values)
    elif any(not lo<=x<=hi for x in values):return declined('refused')
    a,b=observations(rows)
    N=[sum(x[1]==g for x in rows) for g in ('control','treated')]
    amin,amax=(sum(a)+(N[0]-len(a))*lo)/N[0],(sum(a)+(N[0]-len(a))*hi)/N[0]
    bmin,bmax=(sum(b)+(N[1]-len(b))*lo)/N[1],(sum(b)+(N[1]-len(b))*hi)/N[1]
    return accepted(bmin-amax,bmax-amin)
def value(r):
    return Fraction(int(r['n']),int(r['d']))
def same(a,b):
    return json.dumps(a,sort_keys=True)==json.dumps(b,sort_keys=True)
def verify(corpus,report):
    require(report['schema']=='sutra-pinned-table-benchmark-report/v1' and report['corpusPin']==PIN)
    require(report['qualification']==corpus['qualification'])
    require(len(corpus['cases'])==len(report['results'])==200)
    require(len({x['id'] for x in corpus['cases']})==200)
    metrics={arm:dict.fromkeys(['eligible','invalid','eligibleAnswered','eligibleCovered','eligibleWrong','eligibleAbstained','invalidAnswered','completeExact'],0) for arm in ARMS}
    strata={}
    for c,r in zip(corpus['cases'],report['results']):
        require(c['id']==r['id'])
        s,o=c['sourceText'],c['options']
        rows=[x.split('\t') for x in s.splitlines()[1:]]
        require(len(rows)==len(c['hiddenValues'])==4 and all(len(x)==4 for x in rows))
        for x,y in zip(rows,c['hiddenValues']):require(not x[2] or Fraction(x[2])==Fraction(y))
        hidden=list(map(Fraction,c['hiddenValues']))
        truth=(hidden[2]+hidden[3]-hidden[0]-hidden[1])/2
        full=bounds(rows,o);cc=point(rows)
        expected={'full':full,'completeCase':cc,'noBounds':cc if full['status']=='accepted' else declined('refused'),
                  'ignoreCondition':bounds(rows,o,ignore_condition=True),'ignoreSupport':bounds(rows,o,ignore_support=True)}
        require(same(r['answers'],expected))
        stratum=c['stratum'];strata[stratum]=strata.get(stratum,0)+1
        eligible=stratum not in ('mixed_condition','outside_support')
        require(eligible==(full['status']=='accepted'))
        if stratum=='complete':require(all(x[2] for x in rows))
        if stratum=='missing_reversal':require(not rows[3][2] and value(cc['lower'])*truth<0)
        if stratum=='all_missing':require(not rows[2][2] and not rows[3][2])
        if stratum=='mixed_condition':require(any(x[3]!=o['condition'] for x in rows))
        if stratum=='outside_support':require(any(x[2] and Fraction(x[2])>Fraction(o['upper']) for x in rows))
        if eligible:replay({'sourceText':s,'sourcePin':'sha256:'+hashlib.sha256(s.encode()).hexdigest(),'options':o,'profile':r['profile']})
        else:require(r['profile'] is None)
        for arm,a in expected.items():
            m=metrics[arm]
            if not eligible:
                m['invalid']+=1;m['invalidAnswered']+=int(a['status']=='accepted');continue
            m['eligible']+=1
            if a['status']!='accepted':m['eligibleAbstained']+=1;continue
            m['eligibleAnswered']+=1
            lo,hi=value(a['lower']),value(a['upper'])
            covered=lo<=truth<=hi
            m['eligibleCovered']+=int(covered);m['eligibleWrong']+=int(not covered)
            m['completeExact']+=int(stratum=='complete' and lo==truth==hi)
    require(strata=={s:40 for s in ['complete','missing_reversal','all_missing','mixed_condition','outside_support']})
    require(same(metrics,report['metrics']))
    resources=report['resources']
    require(all(type(resources[x]) in (float,int) and math.isfinite(resources[x]) and resources[x]>=0 for x in ('elapsedMs','rssStartBytes','rssEndBytes')))
    require(metrics['full']['eligibleCovered']==120 and metrics['full']['invalidAnswered']==0)
    require(metrics['completeCase']['eligibleWrong']==40 and metrics['completeCase']['invalidAnswered']==80)
    print(json.dumps({'status':'INDEPENDENT_REPLAY_OK','cases':200,'metrics':metrics}))
if __name__=='__main__':
    raw=Path(__file__).resolve().parent.parent.joinpath('evaluation/pinned-table-benchmark-v1.json').read_bytes()
    require('sha256:'+hashlib.sha256(raw).hexdigest()==PIN)
    require(Path(sys.argv[1]).stat().st_size<=2_000_000)
    verify(json.loads(raw,object_pairs_hook=unique),json.loads(Path(sys.argv[1]).read_bytes(),object_pairs_hook=unique))
