#!/usr/bin/env python3
"""Independent bounded streaming counterfactual coverage reconstruction.
Fresh exact arithmetic via Python, not trust in producer coverage/cache.
"""
import json
from copy import deepcopy
from math import prod
from verify import canonical,keys,recompute
from verify_conflict import rawhash,require
from verify_reviewed_compiler import audit,host,pin,compact
from verify_living_version import reconstruct,check_wire,ERRORS
from verify_world_grid import rational,BASE,DECISIVE
VERSION='sutra-streaming-counterfactual-search/v1'
FULL='Entire declared finite domain exhausted for supplied admitted candidate programs. Absence of a witness is only within that declared domain, not semantic equivalence or empirical truth.'
PART='Only a contiguous declared-domain chunk was evaluated. Absence of a witness is not evidence of equivalence. Results are synthetic counterfactual calculations, not source revisions or physical claims.'
MAX_ASSIGNMENTS=4096
MAX_CHUNKS=64
def prepare(version_text,version_pin,domain_text,domain_pin):
    require(pin(domain_pin) and rawhash(domain_text)==domain_pin)
    version=reconstruct(version_text,version_pin);v=check_wire(version_text,6)
    domain=check_wire(domain_text,7)
    require(keys(domain,('version','versionDigest','axes')) and type(domain['version']) is int and domain['version']==1 and domain['versionDigest']==version_pin and isinstance(domain['axes'],list) and 1<=len(domain['axes'])<=6)
    _,bindings,_=host(v['contractText'],v['contractPin'])
    axes=[];seen=set()
    for a in domain['axes']:
        require(keys(a,('bindingId','values')) and a['bindingId'] in bindings and a['bindingId'] not in seen and isinstance(a['values'],list) and 2<=len(a['values'])<=32)
        values=[rational(x) for x in a['values']];require(len(set(values))==len(values))
        seen.add(a['bindingId']);axes.append(dict(bindingId=a['bindingId'],values=values))
    axes.sort(key=lambda a:a['bindingId']);total=prod(len(a['values']) for a in axes);require(1<=total<=1000000000)
    proposals={x['id']:x['proposalText'] for x in check_wire(v['batchText'],5)['proposals']}
    runs=[]
    for c in version['candidates']:
        state=BASE.get(c['obligations']['computation'])
        if not state or c['admission']!='ADMITTED':continue
        a=audit(v['contractText'],v['contractPin'],proposals[c['id']])['result']
        graph=json.loads(a['graphText']);inputs={n['id']:n['bindingId'] for n in a['nodes'] if n['kind']=='input'}
        target=a['target']['id'];used=set(next(n for n in a['nodes'] if n['id']==target)['bindings'])
        for n in graph['nodes']:
            if n['kind']=='input':n['basis']='streaming synthetic counterfactual '+inputs[n['id']]
        report=json.loads(recompute(compact(graph)));require(next(r for r in report['receipts'] if r['id']==target)['outcome']['status']==state)
        runs.append((c['id'],state,graph,inputs,target,bool(used&seen)))
    require(2<=len(runs)<=8)
    pairs=[tuple(sorted((a[0],b[0]))) for i,a in enumerate(runs) for b in runs[i+1:] if a[1]==b[1]]
    return axes,total,runs,pairs
def assignment_at(axes,index):
    result=[]
    for a in reversed(axes):
        index,remainder=divmod(index,len(a['values']))
        result.append(dict(bindingId=a['bindingId'],value=a['values'][remainder]))
    require(index==0)
    return result[::-1]
def reconstruct_chunk(prepared,version_pin,domain_pin,cursor,n,stop_reason):
    axes,total,runs,pairs=prepared
    require(type(n) is int and 1<=n<=MAX_ASSIGNMENTS and cursor+n<=total and stop_reason in ('CHUNK_LIMIT','ALL_ELIGIBLE_PAIRS_DISTINGUISHED','DOMAIN_EXHAUSTED'))
    found={};counts={p:[0,0] for p in pairs};fresh=reused=0
    for index in range(cursor,cursor+n):
        assignment=assignment_at(axes,index);replace={a['bindingId']:a['value'] for a in assignment};states={}
        for i,baseline,graph,inputs,target,dynamic in runs:
            # Fresh replay verifies the result even for producer-declared
            # baseline reuses; counters are reconstructed from dependencies.
            g=deepcopy(graph)
            for node in g['nodes']:
                if node['kind']=='input' and inputs[node['id']] in replace:node['value']=replace[inputs[node['id']]]
            out=json.loads(recompute(compact(g)));state=next((r['outcome']['status'] for r in out['receipts'] if r['id']==target),'unresolved')
            if dynamic:fresh+=1
            else:
                require(state==baseline);reused+=1
            states[i]=state
        for left,right in pairs:
            a,b=states[left],states[right];p=(left,right)
            if a in DECISIVE and b in DECISIVE:
                counts[p][0]+=1
                if a!=b and p not in found:found[p]=dict(left=left,right=right,index=index,assignment=assignment,leftState=a,rightState=b)
            else:counts[p][1]+=1
        if stop_reason=='ALL_ELIGIBLE_PAIRS_DISTINGUISHED' and len(found)==len(pairs):require(index==cursor+n-1)
    complete=cursor+n==total
    require((stop_reason=='DOMAIN_EXHAUSTED')==complete)
    if stop_reason=='ALL_ELIGIBLE_PAIRS_DISTINGUISHED':require(len(found)==len(pairs))
    return dict(version=VERSION,versionPin=version_pin,domainPin=domain_pin,axes=axes,
        coverage=dict(totalAssignments=total,fromIndex=cursor,evaluatedAssignments=n,nextCursor=cursor+n,complete=complete),
        eligiblePairs=[dict(left=a,right=b) for a,b in pairs],
        pairCoverage=[dict(left=a,right=b,decisive=counts[(a,b)][0],unresolved=counts[(a,b)][1]) for a,b in pairs],
        witnesses=list(found.values()),executions=dict(fresh=fresh,baselineReused=reused),stopReason=stop_reason,decisionAuthority='NONE',qualification=FULL if complete else PART)
def verify(data,expected,version_pin,domain_pin,chunks_pin):
    if not all(pin(p) for p in (expected,version_pin,domain_pin,chunks_pin)):return dict(status='REFUSED',reason='PIN_REQUIRED')
    if not isinstance(data,bytes) or not 1<=len(data)<=262144:return dict(status='REFUSED',reason='SIZE')
    try:
        text=data.decode('utf-8',errors='strict');require(rawhash(text)==expected)
        b=check_wire(text,8)
        require(keys(b,('schema','versionText','versionPin','domainText','domainPin','chunksText','chunksPin')) and b['schema']=='sutra-streaming-review/v1' and b['versionPin']==version_pin and b['domainPin']==domain_pin and b['chunksPin']==chunks_pin and rawhash(b['chunksText'])==chunks_pin)
        chunks=check_wire(b['chunksText'],16);require(isinstance(chunks,list) and 1<=len(chunks)<=MAX_CHUNKS)
        prepared=prepare(b['versionText'],version_pin,b['domainText'],domain_pin)
        cursor=0;verified=[]
        for c in chunks:
            n=c['coverage']['evaluatedAssignments'];require(type(n) is int and 1<=n<=MAX_ASSIGNMENTS and cursor+n<=MAX_ASSIGNMENTS)
            actual=reconstruct_chunk(prepared,version_pin,domain_pin,cursor,n,c['stopReason'])
            require(canonical(actual)==canonical(c));verified.append(actual);cursor+=n
        return dict(status='VERIFIED',profile=VERSION,coverage=dict(totalAssignments=prepared[1],evaluatedAssignments=cursor,complete=cursor==prepared[1]),chunks=len(verified),decisionAuthority='NONE',qualification='Fresh independent conditional replay of declared assignments and pair coverage only; not semantic equivalence, empirical truth, or proof of producer cache use.')
    except ERRORS+(IndexError,):return dict(status='REFUSED',reason='REPLAY_REFUSED')
