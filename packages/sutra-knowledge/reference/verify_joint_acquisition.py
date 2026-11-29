#!/usr/bin/env python3
"""Independent set-recursion oracle for exact joint scenario policy bundles."""
from fractions import Fraction
from verify import keys,canonical
from verify_conflict import require,rawhash
from verify_living_version import check_wire,ERRORS
from verify_robust_acquisition import calculate
from verify_reviewed_compiler import pin,ident
QUAL='Finite caller-declared joint outcome support and nonnegative cost intervals. Regret is relative to a clairvoyant terminal decision, not a policy oracle. Expected value uses only explicitly declared joint weights; those weights are not calibrated probabilities. Cost endpoints optimize separately, not one fixed policy interval. No empirical validity or action authority.'
def integer(x,upper):return type(x) is int and 0<=x<=upper
def compute(b, replan=False):
    vp,gp,pp,jp=(b[k] for k in ('versionPin','gridPin','policyPin','jointPin'))
    require(all(pin(x) for x in (vp,gp,pp,jp)) and rawhash(b['jointText'])==jp)
    j=check_wire(b['jointText'],12);p=check_wire(b['policyText'],10)
    require(keys(j,('version','policyPin','sourceCostLower','readCostLower','scenarios','weightBasis')) and type(j['version']) is int and j['version']==1 and j['policyPin']==pp)
    base=calculate(b['versionText'],vp,b['gridText'],gp,b['policyText'],pp);require(base['status']=='FINITE_DECLARED_POLICY')
    cells={c['id']:c for c in base['cells']};actions={a['id']:a for a in p['actions']};sources={s['id']:s for s in p['sourceCosts']}
    def lower(rows,expected,field):
        require(isinstance(rows,list) and len(rows)==len(expected))
        out={}
        for r in rows:
            require(keys(r,('id','lower')) and r['id'] in expected and r['id'] not in out and integer(r['lower'],expected[r['id']][field]))
            out[r['id']]=r['lower']
        return out
    sl=lower(j['sourceCostLower'],sources,'costUpper');rl=lower(j['readCostLower'],actions,'readCostUpper')
    weighted=j['weightBasis'] is not None
    if weighted:
        w=j['weightBasis'];require(keys(w,('kind','description')) and w['kind']=='CALLER_DECLARED_JOINT_WEIGHTS' and isinstance(w['description'],str) and bool(w['description'].strip()) and len(w['description'].encode('utf-16-le'))//2<=512)
    require(isinstance(j['scenarios'],list) and 1<=len(j['scenarios'])<=128)
    marginal={(cid,a['id'],o['label']) for a in base['availableActions'] for o in a['outcomeCells'] for cid in o['cells']}
    seen=set();signatures=set();rows={}
    for r in j['scenarios']:
        require(keys(r,('id','cellId','outcomes','weight')) and ident(r['id']) and r['id'] not in rows and r['cellId'] in cells and isinstance(r['outcomes'],list) and len(r['outcomes'])==len(actions))
        require(integer(r['weight'],1000000) and r['weight']>0 if weighted else r['weight'] is None)
        labels={}
        for o in r['outcomes']:
            require(keys(o,('actionId','label')) and o['actionId'] not in labels and (r['cellId'],o['actionId'],o['label']) in marginal)
            labels[o['actionId']]=o['label'];seen.add((r['cellId'],o['actionId'],o['label']))
        sig=(r['cellId'],tuple(sorted(labels.items())));require(sig not in signatures);signatures.add(sig)
        rows[r['id']]=(r['cellId'],labels,r['weight'] if weighted else 1)
    require(seen==marginal and {r[0] for r in rows.values()}==set(cells))
    active=frozenset(rows);remaining=frozenset(actions);acquired=frozenset(p['initiallyAcquired']);left=p['exposureBudget'];committed=0;steps=[]
    if replan:
        attempt_pin=b['attemptPin'];require(pin(attempt_pin) and rawhash(b['attemptText'])==attempt_pin)
        trace=check_wire(b['attemptText'],12)
        require(keys(trace,('version','jointPin','attempts')) and type(trace['version']) is int and trace['version']==1 and trace['jointPin']==jp and isinstance(trace['attempts'],list) and len(trace['attempts'])<=6)
        for a in trace['attempts']:
            require(keys(a,('actionId','status','outcome')) and a['status'] in ('OBSERVED','FAILED_UNKNOWN') and a['actionId'] in remaining)
            require(a['outcome'] is None if a['status']=='FAILED_UNKNOWN' else ident(a['outcome']))
            action=actions[a['actionId']];src=action['sourceId'];require(action['exposure']<=left)
            before=sorted(active);committed+=(0 if src in acquired else sources[src]['costUpper'])+action['readCostUpper'];left-=action['exposure'];remaining=remaining-{a['actionId']}
            if a['status']=='OBSERVED':
                active=frozenset(i for i in active if rows[i][1][a['actionId']]==a['outcome']);require(bool(active));acquired=acquired|{src}
            steps.append(dict(a,beforeScenarioIds=before,afterScenarioIds=sorted(active),committedUpperCost=committed,remainingExposure=left))
    def solve(criterion,bound):
        expected=criterion=='expected';memo={};all_ids=active
        def weight(active):return sum(rows[i][2] for i in active)
        def loss(i,d):
            state=cells[rows[i][0]]['state'];return d['loss'][state]-(min(x['loss'][state] for x in p['decisions']) if criterion=='regret' else 0)
        def score(active,d):
            return sum(rows[i][2]*loss(i,d) for i in active) if expected else max(loss(i,d) for i in active)
        def visit(active,remaining,acquired,left):
            key=(active,remaining,acquired,left)
            if key in memo:return memo[key]
            require(len(memo)<12000)
            value,_,decision=min((score(active,d),d['id']!='abstain',d['id']) for d in p['decisions'])
            best=dict(kind='stop',decision=decision,scenarioIds=sorted(active),objective=value,exposure=0)
            for aid in sorted(remaining):
                a=actions[aid]
                if a['exposure']>left:continue
                groups={label:frozenset(i for i in active if rows[i][1][aid]==label) for label in sorted({rows[i][1][aid] for i in active})}
                if len(groups)==1:continue
                src=a['sourceId'];sc=0 if src in acquired else sources[src]['costUpper'] if bound=='upper' else sl[src];rc=a['readCostUpper'] if bound=='upper' else rl[aid]
                branches=[dict(outcome=l,next=visit(sub,remaining-{aid},acquired|{src},left-a['exposure'])) for l,sub in groups.items()]
                value=(sc+rc)*weight(active)+sum(b['next']['objective'] for b in branches) if expected else sc+rc+max(b['next']['objective'] for b in branches)
                if value<best['objective']:best=dict(kind='observe',actionId=aid,sourceId=src,scenarioIds=sorted(active),sourceCost=sc,readCost=rc,objective=value,exposure=a['exposure']+max(b['next']['exposure'] for b in branches),branches=branches)
            memo[key]=best;return best
        plan=visit(all_ids,remaining,acquired,left)
        stack=[plan];expanded=0
        while stack:
            node=stack.pop();expanded+=1;require(expanded<=4096)
            if node['kind']=='observe':stack.extend(b['next'] for b in node['branches'])
        no=min(score(all_ids,d) for d in p['decisions']);den=weight(all_ids) if expected else 1
        lower=sum(rows[i][2]*min(loss(i,d) for d in p['decisions']) for i in all_ids) if expected else max(min(loss(i,d) for d in p['decisions']) for i in all_ids)
        net=Fraction(no-plan['objective'],den)
        return dict(criterion=criterion,costBound=bound,objectiveDenominator=den,noObservation=no,perfectInformationLowerBound=lower,netInformationValue=f'{net.numerator}/{net.denominator}',plan=plan,statesEvaluated=len(memo),expandedNodes=expanded)
    strategies=[solve(c,bound) for c in ['minimax','regret']+(['expected'] if weighted else []) for bound in ['lower','upper']]
    if replan:
        return dict(version='sutra-joint-acquisition-replan/v1',versionPin=vp,gridPin=gp,policyPin=pp,jointPin=jp,attemptPin=attempt_pin,status='DECLARED_REPLAN',steps=steps,survivingScenarioIds=sorted(active),committedUpperCost=committed,remainingExposure=left,consumedActions=sorted(set(actions)-remaining),confirmedAcquiredSources=sorted(acquired),strategies=strategies,decisionAuthority='NONE',qualification='Recorded attempts are caller declarations, not authenticated measurements. Failed or unknown contact never narrows scenarios or establishes source reuse. Prior upper cost and exposure are committed conservatively; plan objectives cover additional cost only. Every retry is a distinct declared action with fresh consent outside this planner.')
    return dict(version='sutra-joint-acquisition/v1',versionPin=vp,gridPin=gp,policyPin=pp,jointPin=jp,status='DECLARED_JOINT_SCENARIO_POLICY',scenarioCount=len(rows),weightBasis=j['weightBasis'],unconstrainedUpperMinimax=base['plan']['worstObjective'],strategies=strategies,decisionAuthority='NONE',qualification=QUAL)
def verify(b):
    try:
        require(keys(b,('versionText','versionPin','gridText','gridPin','policyText','policyPin','jointText','jointPin','result')))
        result=compute(b);require(canonical(result)==canonical(b['result']))
        return 'VERIFIED'
    except ERRORS+(IndexError,StopIteration):return 'REFUSED'

def verify_bytes(data,expected,version_pin,grid_pin,policy_pin,joint_pin):
    pins=(expected,version_pin,grid_pin,policy_pin,joint_pin)
    if not all(pin(p) for p in pins):return dict(status='REFUSED',reason='PIN_REQUIRED')
    if not isinstance(data,bytes) or not 1<=len(data)<=262144:return dict(status='REFUSED',reason='SIZE')
    try:
        text=data.decode('utf-8',errors='strict');require(rawhash(text)==expected)
        b=check_wire(text,40)
        require([b[k] for k in ('versionPin','gridPin','policyPin','jointPin')]==list(pins[1:]))
        require(verify(b)=='VERIFIED')
        return dict(status='VERIFIED',profile='sutra-joint-acquisition/v1',decisionAuthority='NONE',qualification=QUAL)
    except ERRORS+(IndexError,StopIteration):return dict(status='REFUSED',reason='REPLAY_REFUSED')

def verify_replan(b):
    try:
        require(keys(b,('versionText','versionPin','gridText','gridPin','policyText','policyPin','jointText','jointPin','attemptText','attemptPin','result')))
        actual=compute(b,replan=True);require(canonical(actual)==canonical(b['result']))
        return 'VERIFIED'
    except ERRORS+(IndexError,StopIteration):return 'REFUSED'
