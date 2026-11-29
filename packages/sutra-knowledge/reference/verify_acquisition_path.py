#!/usr/bin/env python3
"""Independent replay of manual declared source-bound acquisition receipts."""
from verify import canonical,keys
from verify_conflict import rawhash,require
from verify_reviewed_compiler import pin,ident,text
from verify_living_version import check_wire,ERRORS
from verify_robust_acquisition import calculate
MAX_BYTES=262144
PATH_QUAL='Recomputed synthetic policy and caller-declared labels only. No real observation receipt, source authentication, external contact or action approval.'
RECEIPT_QUAL='Exact caller-declared observation labels are bound to pinned text and spans. No authentication, measurement validity, causal inference, external contact or action approval.'
def reconstruct(b):
    version_pin,grid_pin,policy_pin,trace_pin,receipts_pin=(b[k] for k in ('versionPin','gridPin','policyPin','tracePin','receiptsPin'))
    require(all(pin(p) for p in (version_pin,grid_pin,policy_pin,trace_pin,receipts_pin)))
    require(rawhash(b['traceText'])==trace_pin and rawhash(b['receiptsText'])==receipts_pin)
    t=check_wire(b['traceText'],4);e=check_wire(b['receiptsText'],7)
    require(len(b['traceText'].encode('utf-8'))<=8192 and len(b['receiptsText'].encode('utf-8'))<=131072)
    require(keys(t,('version','policyPin','events')) and type(t['version']) is int and t['version']==1 and t['policyPin']==policy_pin and isinstance(t['events'],list) and len(t['events'])<=6)
    require(keys(e,('version','tracePin','receipts')) and type(e['version']) is int and e['version']==1 and e['tracePin']==trace_pin and isinstance(e['receipts'],list) and len(e['receipts'])==len(t['events']))
    result=calculate(b['versionText'],version_pin,b['gridText'],grid_pin,b['policyText'],policy_pin)
    require(result['status']=='FINITE_DECLARED_POLICY')
    node=result['plan'];cost=exposure=0;steps=[];evidence=[]
    for event,receipt in zip(t['events'],e['receipts']):
        require(keys(event,('actionId','outcome')) and node['kind']=='observe' and event['actionId']==node['actionId'] and isinstance(event['outcome'],str))
        action,outcome=event['actionId'],event['outcome']
        branch=next(x for x in node['branches'] if x['outcome']==outcome)
        require(keys(receipt,('actionId','outcome','sourceId','sourceText','sourcePin','start','end')) and receipt['actionId']==action and receipt['outcome']==outcome and receipt['sourceId']==node['sourceId'] and ident(receipt['sourceId']) and text(receipt['sourceText'],16384) and pin(receipt['sourcePin']) and rawhash(receipt['sourceText'])==receipt['sourcePin'])
        raw=receipt['sourceText'].encode('utf-16-le');start,end=receipt['start'],receipt['end']
        require(type(start) is int and type(end) is int and 0<=start<end<=len(raw)//2)
        prefix=raw[:2*start].decode('utf-16-le');quote=raw[2*start:2*end].decode('utf-16-le');raw[2*end:].decode('utf-16-le');require(quote==outcome)
        byte_start=len(prefix.encode('utf-8'));byte_end=byte_start+len(quote.encode('utf-8'))
        evidence.append(dict(actionId=action,outcome=outcome,sourceId=receipt['sourceId'],sourcePin=receipt['sourcePin'],span=dict(sourceId=receipt['sourceId'],start=byte_start,end=byte_end,quote=quote)))
        cost+=node['acquisitionCostUpper']+node['readCostUpper'];exposure+=node['exposure']
        steps.append(dict(actionId=action,outcome=outcome,beforeCells=node['cells'],afterCells=branch['next']['cells']))
        node=branch['next']
    path=dict(version=1,versionPin=version_pin,gridPin=grid_pin,policyPin=policy_pin,tracePin=trace_pin,status='DECLARED_TERMINAL' if node['kind']=='stop' else 'AWAITING_DECLARED_OBSERVATION',steps=steps,survivingCells=node['cells'],costUpper=cost,exposure=exposure,declaredDecision=node['decision'] if node['kind']=='stop' else None,nextAction=node['actionId'] if node['kind']=='observe' else None,decisionAuthority='NONE',qualification=PATH_QUAL)
    return dict(version=1,receiptsPin=receipts_pin,path=path,evidence=evidence,observationAuthentication='NOT_ESTABLISHED',decisionAuthority='NONE',qualification=RECEIPT_QUAL)
def verify(data,expected,version_pin,grid_pin,policy_pin,trace_pin,receipts_pin):
    pins=(expected,version_pin,grid_pin,policy_pin,trace_pin,receipts_pin)
    if not all(pin(p) for p in pins):return dict(status='REFUSED',reason='PIN_REQUIRED')
    if not isinstance(data,bytes) or not 1<=len(data)<=MAX_BYTES:return dict(status='REFUSED',reason='SIZE')
    try:
        wire=data.decode('utf-8',errors='strict');require(rawhash(wire)==expected)
        b=check_wire(wire,20);require(keys(b,('schema','versionText','versionPin','gridText','gridPin','policyText','policyPin','traceText','tracePin','receiptsText','receiptsPin','result')) and b['schema']=='sutra-manual-acquisition-path/v1')
        require([b[k] for k in ('versionPin','gridPin','policyPin','tracePin','receiptsPin')]==list(pins[1:]))
        actual=reconstruct(b);require(canonical(actual)==canonical(b['result']))
        return dict(status='VERIFIED',result=actual,qualification='Independent exact declared-policy and source-span replay. No source authentication or decision authority.')
    except ERRORS+(IndexError,):return dict(status='REFUSED',reason='REPLAY_REFUSED')
