#!/usr/bin/env python3
"""Independent two-parent ancestry and explicit reviewed object selection."""
from verify import keys,canonical
from verify_conflict import require,rawhash
from verify_living_version import check_wire,reconstruct,ERRORS
from verify_reviewed_compiler import pin
from verify_investigation_history import verify as verify_primary,endpoint_objects,identity
VERSION='sutra-reviewed-merge-history/v1'
REVIEW='sutra-reviewed-merge-resolution/v1'
KINDS=('question','sources','bindings','candidates')
QUAL='Exact primary versions plus separately reviewed secondary parent edges. Conflicting original object identities and both parent histories remain retained. Review is a declared selection or authored replacement, not semantic truth, independent freshness, durable storage, or action authority.'
def reconstruct_merge(data,expected):
    require(pin(expected) and isinstance(data,bytes) and 1<=len(data)<=262144)
    text=data.decode('utf-8',errors='strict');require(rawhash(text)==expected)
    wire=check_wire(text,8);require(keys(wire,('version','historyText','historyPin','merges')) and wire['version']==VERSION and isinstance(wire['merges'],list) and len(wire['merges'])<=11)
    v=verify_primary(wire['historyText'].encode('utf-8'),wire['historyPin']);require(v['status']=='VERIFIED')
    primary=v['result'];raw=check_wire(wire['historyText'],8)
    objects={x['digest']:endpoint_objects(x['versionText'],reconstruct(x['versionText'],x['digest'])) for x in raw['versions']}
    order={v['digest']:i for i,v in enumerate(primary['versions'])};merges={};last=-1
    for r in wire['merges']:
        require(keys(r,('baseDigest','leftDigest','rightDigest','childDigest','reviewText','reviewPin')) and all(pin(r[k]) and r[k] in order for k in ('baseDigest','leftDigest','rightDigest','childDigest')) and len({r['leftDigest'],r['rightDigest'],r['childDigest']})==3 and r['childDigest'] not in merges and order[r['childDigest']]>last)
        last=order[r['childDigest']];merges[r['childDigest']]=r
    parents={};reports=[]
    def ancestors(head):
        seen=set();todo=[head]
        while todo:
            x=todo.pop()
            if x in seen:continue
            require(x in parents);seen.add(x);todo.extend(parents[x])
        return seen
    for v in primary['versions']:
        child=v['digest'];r=merges.get(child)
        if r is None:
            parents[child]=[] if v['parent'] is None else [v['parent']];continue
        left,right,base=(r[k] for k in ('leftDigest','rightDigest','baseDigest'))
        require(v['parent']==left and left in parents and right in parents)
        l,rset=ancestors(left),ancestors(right);require(right not in l and left not in rset)
        common=l&rset;nearest={x for x in common if not any(y!=x and x in ancestors(y) for y in common)};require(nearest=={base})
        rows=[]
        for kind in KINDS:
            maps=[{x['id']:x for x in objects[i][kind]} for i in (base,left,right,child)]
            for i in sorted(set().union(*(set(m) for m in maps))):
                b,l,rvalue,c=(m.get(i) for m in maps);lc,rc,cc=(canonical(x)!=canonical(b) for x in (l,rvalue,c))
                if not (lc or rc or cc):continue
                conflict=lc and rc and canonical(l)!=canonical(rvalue);expected_obj=l if lc else rvalue
                category='CONFLICTING_CHANGES' if conflict else 'SAME_CHANGE' if lc and rc else 'LEFT_ONLY' if lc else 'RIGHT_ONLY' if rc else 'AUTHORED_ONLY'
                rows.append(dict(kind=kind,id=i,classification=category,baseIdentity=identity(b),leftIdentity=identity(l),rightIdentity=identity(rvalue),childIdentity=identity(c),requiresReview=conflict or canonical(c)!=canonical(expected_obj)))
        require(pin(r['reviewPin']) and rawhash(r['reviewText'])==r['reviewPin'])
        review=check_wire(r['reviewText'],7)
        require(keys(review,('schema','baseDigest','leftDigest','rightDigest','childDigest','choices')) and review['schema']==REVIEW and all(review[k]==r[k] for k in ('baseDigest','leftDigest','rightDigest','childDigest')) and isinstance(review['choices'],list) and len(review['choices'])<=256)
        required={(x['kind'],x['id']):x for x in rows if x['requiresReview']};choices={}
        for c in review['choices']:
            require(keys(c,('kind','id','choice','childIdentity','reason')) and c['kind'] in KINDS and isinstance(c['id'],str) and isinstance(c['reason'],str) and bool(c['reason'].strip()) and len(c['reason'].encode('utf-16-le'))//2<=512 and c['choice'] in ('BASE','LEFT','RIGHT','AUTHORED'))
            k=(c['kind'],c['id']);require(k in required and k not in choices);row=required[k];require(c['childIdentity']==row['childIdentity'])
            selected={k:row[k.lower()+'Identity'] for k in ('BASE','LEFT','RIGHT')}
            require(row['childIdentity'] not in selected.values() if c['choice']=='AUTHORED' else selected[c['choice']]==row['childIdentity']);choices[k]=c
        require(set(choices)==set(required))
        reviewed=[dict(x,review=choices.get((x['kind'],x['id']))) for x in rows]
        reports.append(dict(baseDigest=base,leftDigest=left,rightDigest=right,childDigest=child,reviewPin=r['reviewPin'],rows=reviewed,conflicts=[x for x in reviewed if x['classification']=='CONFLICTING_CHANGES']))
        parents[child]=[left,right]
    return dict(version=VERSION,digest=expected,primaryHistory=primary,parents=[dict(digest=d,parents=p) for d,p in parents.items()],merges=reports,decisionAuthority='NONE',qualification=QUAL)
def verify(data,expected,view=None):
    try:
        actual=reconstruct_merge(data,expected)
        if view is not None:require(canonical(actual)==canonical(view))
        return dict(status='VERIFIED',result=actual)
    except ERRORS+(IndexError,StopIteration):return dict(status='REFUSED',reason='MERGE_REPLAY_REFUSED')
