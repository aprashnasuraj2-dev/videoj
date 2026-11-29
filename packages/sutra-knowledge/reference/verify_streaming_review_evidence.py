#!/usr/bin/env python3
"""Independent review-link reconstruction from an exact streaming artifact."""
import json,sys
from pathlib import Path
from copy import deepcopy
from verify import canonical,keys
from verify_conflict import require,rawhash
from verify_living_version import check_wire,reconstruct,ERRORS,FACETS
from verify_reviewed_compiler import pin
from verify_streaming_counterfactual import verify as verify_stream
VERSION='sutra-streaming-review-evidence/v1'
QUAL='Review workload counts are structural proxies, not measured human time or error. Witnesses distinguish supplied conditional programs only; declared facets are not independently validated. No automatic semantic adoption, empirical truth, or decision authority.'
def verify(data,expected,stream_pin,version_pin,domain_pin,chunks_pin):
    try:
        require(all(pin(x) for x in (expected,stream_pin,version_pin,domain_pin,chunks_pin)) and isinstance(data,bytes) and 1<=len(data)<=262144)
        text=data.decode('utf-8',errors='strict');require(rawhash(text)==expected)
        b=check_wire(text,16);require(keys(b,('schema','streamText','streamPin','versionPin','domainPin','chunksPin','result')) and b['schema']==VERSION)
        require([b[k] for k in ('streamPin','versionPin','domainPin','chunksPin')]==[stream_pin,version_pin,domain_pin,chunks_pin])
        s=b['streamText'];stream=verify_stream(s.encode(),stream_pin,version_pin,domain_pin,chunks_pin);require(stream['status']=='VERIFIED')
        wire=check_wire(s,8);v=reconstruct(wire['versionText'],version_pin);candidates={x['id']:x for x in v['candidates']}
        chunks=check_wire(wire['chunksText'],16);counts={};first={};order=[]
        for chunk in chunks:
            for p in chunk['pairCoverage']:
                k=(p['left'],p['right'])
                if k not in counts:counts[k]=[0,0];order.append(k)
                counts[k][0]+=p['decisive'];counts[k][1]+=p['unresolved']
            for w in chunk['witnesses']:
                first.setdefault((w['left'],w['right']),w)
        rows=[]
        for left,right in order:
            k=(left,right);decisive,unresolved=counts[k];w=first.get(k)
            state='WITNESS_FOUND' if w is not None else 'INCOMPLETE_SEARCH' if not stream['coverage']['complete'] else 'EXHAUSTED_WITH_UNRESOLVED_EVALUATIONS' if unresolved else 'EXHAUSTED_NO_DECISIVE_WITNESS'
            l,r=candidates[left],candidates[right];distinctions=[]
            if w is not None:
                for facet in FACETS:
                    a,c=l['facets'][facet],r['facets'][facet]
                    if a['statement'] is not None and c['statement'] is not None and a['statement']!=c['statement']:
                        distinctions.append(dict(facet=facet,leftStatement=a['statement'],rightStatement=c['statement'],leftLink=a['status'],rightLink=c['status']))
            rows.append(dict(left=left,right=right,status=state,decisive=decisive,unresolved=unresolved,witness=w,distinctions=distinctions,reviewStatus=('DECLARED_DISTINCTIONS_TO_REVIEW' if distinctions else 'WITNESS_WITHOUT_DECLARED_DISTINCTION') if w is not None else 'NO_WITNESS_REVIEW_UNRESOLVED'))
        witnessed=[x for x in rows if x['witness'] is not None];linked=[x for x in witnessed if x['distinctions']]
        result=dict(version=VERSION,versionPin=version_pin,streamPin=stream_pin,domainPin=domain_pin,chunksPin=chunks_pin,coverage=stream['coverage'],pairs=rows,counts=dict(candidateCount=len(candidates),eligiblePairs=len(rows),witnessedPairs=len(witnessed),linkedWitnessPairs=len(linked),unlinkedWitnessPairs=len(witnessed)-len(linked),unwitnessedPairs=len(rows)-len(witnessed),declaredDistinctionItems=sum(len(x['distinctions']) for x in linked),distinctFacets=len({d['facet'] for x in linked for d in x['distinctions']})),humanElapsedReviewTime='NOT_MEASURED',humanReviewError='NOT_MEASURED',decisionAuthority='NONE',qualification=QUAL)
        require(canonical(result)==canonical(b['result']))
        return dict(status='VERIFIED',result=result)
    except ERRORS+(IndexError,StopIteration):return dict(status='REFUSED',reason='REVIEW_REPLAY_REFUSED')
def main():
    root=Path(sys.argv[1]);data=(root/'living-stream-review-evidence.json').read_bytes();outer=(root/'living-stream-review-evidence.sha256').read_text().strip()
    pins=[(root/f).read_text().strip() for f in ('living-streaming-counterfactual.sha256','living-streaming-version.sha256','living-streaming-domain.sha256','living-streaming-chunks.sha256')]
    result=verify(data,outer,*pins);require(result['status']=='VERIFIED')
    b=json.loads(data);count=0
    for fn in (lambda x:x['result']['counts'].update(witnessedPairs=99),lambda x:x['result'].update(decisionAuthority='VERIFIED'),lambda x:x['result'].update(humanElapsedReviewTime='MEASURED'),lambda x:x['result']['pairs'].pop()):
        m=deepcopy(b);fn(m);text=json.dumps(m,separators=(',',':'),ensure_ascii=False)
        require(verify(text.encode(),rawhash(text),*pins)['status']=='REFUSED');count+=1
    require(verify(data,outer,'sha256:'+'0'*64,*pins[1:])['status']=='REFUSED')
    print(json.dumps(dict(actualBrowserReviewEvidence=True,counts=result['result']['counts'],refusedMutations=count+1)))
if __name__=='__main__':main()
