#!/usr/bin/env python3
"""Independent exact history replay. No claims about producer locking or storage."""
from hashlib import sha256
from verify import keys,canonical
from verify_conflict import require
from verify_reviewed_compiler import pin,ident
from verify_living_version import reconstruct,check_wire,ERRORS,compare
VERSION='sutra-investigation-history/v1'
MAX_BYTES=262144
QUAL='Exact versions and declared branch heads replayed within a bounded single-parent history. No automatic merge, durable storage, cross-process concurrency, semantic truth or action authority.'
def verify(data,expected):
    if not pin(expected):return dict(status='REFUSED',reason='PIN_REQUIRED')
    if not isinstance(data,bytes) or not 1<=len(data)<=MAX_BYTES:return dict(status='REFUSED',reason='SIZE_OR_TYPE')
    if 'sha256:'+sha256(data).hexdigest()!=expected:return dict(status='REFUSED',reason='PIN_MISMATCH')
    try:
        h=check_wire(data.decode('utf-8',errors='strict'),8)
        require(keys(h,('version','versions','branches')) and h['version']==VERSION and isinstance(h['versions'],list) and 1<=len(h['versions'])<=12 and isinstance(h['branches'],list) and 1<=len(h['branches'])<=8)
        known={};root=None;rows=[]
        for v in h['versions']:
            require(keys(v,('digest','versionText')) and pin(v['digest']) and v['digest'] not in known)
            r=reconstruct(v['versionText'],v['digest']);parent=r['previousDigest']
            if parent is None:
                require(root is None);root=v['digest']
            else:require(parent in known)
            known[v['digest']]=parent
            rows.append(dict(digest=v['digest'],parent=parent,question=r['originalQuestion']['text'],triage=r['triage'],candidates=[dict(id=c['id'],status=c['obligations']['computation']) for c in r['candidates']]))
        require(root is not None)
        heads={}
        for b in h['branches']:
            require(keys(b,('name','head')) and ident(b['name']) and b['name'] not in heads and b['head'] in known);heads[b['name']]=b['head']
        # Walk each ancestry chain independently; no reuse of producer state.
        reachable=set()
        for head in heads.values():
            chain=set()
            while head is not None:
                require(head not in chain);chain.add(head);head=known[head]
            require(root in chain);reachable.update(chain)
        require(reachable==set(known))
        view=dict(version=VERSION,digest=expected,root=root,branches=[dict(name=k,head=heads[k]) for k in sorted(heads)],versions=rows,decisionAuthority='NONE',qualification=QUAL)
        return dict(status='VERIFIED',profile=VERSION,result=view,qualification='Independent bounded parent closure and conditional replay; no semantic or empirical truth, producer locking, storage durability or identity assurance.')
    except ERRORS:return dict(status='REFUSED',reason='REPLAY_REFUSED')

COMPARISON='sutra-history-lineage-comparison/v1'
COMPARISON_QUAL='Exact retained ancestry and each forward revision replayed. Endpoint changes do not erase intermediate reversals. Structural conflicts are not empirical contradictions; no safe merge, semantic truth, or action authority is established.'

def endpoint_objects(version_text, report):
    v=check_wire(version_text,6)
    c=check_wire(v['contractText'],9);b=check_wire(v['batchText'],5);a=check_wire(v['annotationText'],12)
    anns={x['id']:x for x in a['candidates']}
    admitted={x['id'] for x in report['candidates'] if x['admission']=='ADMITTED'}
    proposals=[]
    for p in b['proposals']:
        body=p['proposalText']
        if p['id'] in admitted:
            body=check_wire(body,9);body={k:val for k,val in body.items() if k!='contractDigest'}
        proposals.append(dict(id=p['id'],proposal=body,annotation=anns[p['id']],admission='ADMITTED' if p['id'] in admitted else 'REFUSED'))
    return dict(question=[dict(id='question',**c['question'])],sources=c['sources'],bindings=c['bindings'],candidates=proposals)

def identity(x):
    return None if x is None else 'sha256:'+sha256(canonical(x).encode('utf-8')).hexdigest()

def changes_for(kind, base, left, right):
    maps=[{x['id']:x for x in rows} for rows in (base,left,right)]
    rows=[]
    for i in sorted(set().union(*(set(m) for m in maps))):
        b,l,r=(m.get(i) for m in maps)
        lc,rc=canonical(b)!=canonical(l),canonical(b)!=canonical(r)
        if not lc and not rc:continue
        category=('SAME_CHANGE' if canonical(l)==canonical(r) else 'CONFLICTING_CHANGES') if lc and rc else 'LEFT_ONLY' if lc else 'RIGHT_ONLY'
        def operation(x):return 'WITHDRAWN' if x is None else 'ADDED' if b is None else 'CHANGED'
        rows.append(dict(kind=kind,id=i,classification=category,leftOperation=operation(l) if lc else 'UNCHANGED',rightOperation=operation(r) if rc else 'UNCHANGED',baseIdentity=identity(b),leftIdentity=identity(l),rightIdentity=identity(r)))
    return rows

def verify_comparison(data,expected,comparison_data):
    """Reconstruct the full bounded comparison against independent exact history."""
    result=verify(data,expected)
    if result['status']!='VERIFIED':return dict(status='REFUSED',reason='HISTORY_REFUSED')
    if not isinstance(comparison_data,bytes) or not 1<=len(comparison_data)<=MAX_BYTES:return dict(status='REFUSED',reason='SIZE_OR_TYPE')
    try:
        claim=check_wire(comparison_data.decode('utf-8',errors='strict'),32)
        require(isinstance(claim,dict) and claim.get('version')==COMPARISON and claim.get('historyDigest')==expected)
        left,right=claim['leftDigest'],claim['rightDigest']
        require(pin(left) and pin(right) and left!=right)
        history=check_wire(data.decode('utf-8',errors='strict'),8)
        texts={v['digest']:v['versionText'] for v in history['versions']}
        parents={r['digest']:r['parent'] for r in result['result']['versions']}
        require(left in parents and right in parents)
        def chain(head):
            path=[]
            while head is not None:
                require(head not in path and head in parents and len(path)<12)
                path.append(head);head=parents[head]
            return path
        lchain,rchain=chain(left),chain(right)
        base=next(x for x in lchain if x in rchain)
        lp=list(reversed(lchain[:lchain.index(base)+1]));rp=list(reversed(rchain[:rchain.index(base)+1]))
        def steps(path):
            return [compare(texts[a],a,texts[b],b) for a,b in zip(path,path[1:])]
        reports=[reconstruct(texts[p],p) for p in (base,left,right)]
        objects=[endpoint_objects(texts[p],r) for p,r in zip((base,left,right),reports)]
        changes=[]
        for k in ('question','sources','bindings','candidates'):
            changes.extend(changes_for(k,*(x[k] for x in objects)))
        conflicts=[x for x in changes if x['classification']=='CONFLICTING_CHANGES']
        maps=[{c['id']:c['obligations']['computation'] for c in r['candidates']} for r in reports]
        outcomes=[]
        for i in sorted(set().union(*(set(m) for m in maps))):
            b,l,r=(m.get(i,'ABSENT') for m in maps)
            outcomes.append(dict(id=i,base=b,left=l,right=r,branchesDiffer=l!=r))
        replay=dict(version=COMPARISON,historyDigest=expected,baseDigest=base,leftDigest=left,rightDigest=right,relation='LEFT_ANCESTOR' if base==left else 'RIGHT_ANCESTOR' if base==right else 'DIVERGED',paths=dict(left=lp,right=rp),steps=dict(left=steps(lp),right=steps(rp)),changes=changes,conflicts=conflicts,outcomes=outcomes,status='EXPLICIT_CONFLICTS_REQUIRE_REVIEW' if conflicts else 'NO_CONFLICTS_IN_COMPARED_OBJECTS',decisionAuthority='NONE',qualification=COMPARISON_QUAL)
        require(canonical(replay)==canonical(claim))
        return dict(status='VERIFIED',profile=COMPARISON,result=replay)
    except ERRORS+(KeyError,StopIteration,TypeError):return dict(status='REFUSED',reason='COMPARISON_REPLAY_REFUSED')
