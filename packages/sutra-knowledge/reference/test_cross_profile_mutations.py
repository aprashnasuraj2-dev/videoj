#!/usr/bin/env python3
"""Combined actual-artifact adversarial corpus against every portable CLI profile.

Every profile has a verified positive control before attacks. Attack inputs
are repinned where stated; refusal of a stale digest alone is not semantic
verification. Isolated subprocess ceilings match the resource gate.
"""
import json
import sys
import tempfile
from pathlib import Path
from copy import deepcopy
from measure_offline_verifier import PROFILES, retained_cases, run, pin, ZERO
from verify_reviewed_merge_history import verify as verify_merge
from verify_streaming_review_evidence import verify as verify_review
from verify_conflict import require

def encode(obj):
    return json.dumps(obj,ensure_ascii=False,separators=(',',':')).encode()

def main():
    root,archive=map(lambda x:Path(x).resolve(),sys.argv[1:3])
    def retained(stem):return (root/(stem+'.sha256')).read_text('ascii').strip()
    cases={}
    for profile,stem,extras in retained_cases(root):
        cases.setdefault(profile,(stem,extras))
    require(set(cases)==set(PROFILES))
    rows=[]
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)/'mutant.json'
        for profile,(stem,extras) in cases.items():
            original=(root/(stem+'.json')).read_bytes()
            outer=retained(stem)
            require(pin(original)==outer)
            def check(label,data,digest=None,pins=None,expected=1):
                path.write_bytes(data)
                observation=run(archive,path,profile,digest or pin(data),extras if pins is None else pins,expected)
                rows.append(dict(profile=profile,fixture=stem,attack=label,status=observation['status'],reason=observation['reason'],inputPin=pin(data)))
            check('positive',original,outer,expected=0)
            check('stale-outer',original+b' ',outer)
            for flag in extras:
                check('stale-'+flag,original,outer,{**extras,flag:ZERO})
            obj=json.loads(original)
            require(isinstance(obj,dict) and obj)
            key=next(iter(obj))
            dup=b'{'+encode(key)+b':'+encode(obj[key])+b','+original.lstrip()[1:]
            check('duplicate-wire-key-repinned',dup)
            check('invalid-utf8-repinned',original+b'\xff')
            other='history' if profile!='history' else 'capsule'
            other_stem,_=cases[other]
            substitute=(root/(other_stem+'.json')).read_bytes()
            check('cross-profile-substitution-repinned',substitute,retained(other_stem))
            check('unknown-profile-repinned',encode({'schema':'sutra-unknown-profile/v999','payload':obj}))
            if profile=='history':
                mutant=deepcopy(obj);mutant['versions'].append(deepcopy(mutant['versions'][0]))
                check('duplicate-version-identity-repinned',encode(mutant))
            if profile=='roundtrip':
                mutant=deepcopy(obj);mutant['result']['decisionAuthority']='VERIFIED'
                check('forged-semantic-authority-repinned',encode(mutant))
            if profile=='acquisition-path':
                mutant=deepcopy(obj);receipt=json.loads(mutant['receiptsText'])
                receipt['receipts'][0]['sourceText']='substituted: value_2'
                mutant['receiptsText']=encode(receipt).decode()
                mutant['receiptsPin']=pin(mutant['receiptsText'].encode())
                check('forged-receipt-nested-repin',encode(mutant),pins={**extras,'receipts':mutant['receiptsPin']})
            if profile=='streaming-counterfactual':
                mutant=deepcopy(obj);chunks=json.loads(mutant['chunksText'])
                chunks[0]['decisionAuthority']='TRUSTED'
                mutant['chunksText']=encode(chunks).decode()
                mutant['chunksPin']=pin(mutant['chunksText'].encode())
                check('forged-stream-authority-nested-repin',encode(mutant),pins={**extras,'chunks':mutant['chunksPin']})
        # Non-CLI browser overlays still use independent Python replay.
        merge=(root/'living-reviewed-merge.json').read_bytes()
        merge_pin=retained('living-reviewed-merge')
        require(verify_merge(merge,merge_pin)['status']=='VERIFIED')
        mutant=json.loads(merge);record=mutant['merges'][0]
        record['rightDigest']=record['childDigest']
        review=json.loads(record['reviewText']);review['rightDigest']=record['childDigest']
        record['reviewText']=encode(review).decode();record['reviewPin']=pin(record['reviewText'].encode())
        data=encode(mutant)
        require(verify_merge(data,pin(data))['status']=='REFUSED')
        rows.append(dict(profile='reviewed-merge',fixture='living-reviewed-merge',attack='cycle-nested-repin',status='REFUSED',inputPin=pin(data)))
        evidence=(root/'living-stream-review-evidence.json').read_bytes()
        evidence_pin=retained('living-stream-review-evidence')
        pins=[retained(x) for x in ('living-streaming-counterfactual','living-streaming-version','living-streaming-domain','living-streaming-chunks')]
        require(verify_review(evidence,evidence_pin,*pins)['status']=='VERIFIED')
        mutant=json.loads(evidence);mutant['result']['humanReviewError']='MEASURED'
        data=encode(mutant)
        require(verify_review(data,pin(data),*pins)['status']=='REFUSED')
        rows.append(dict(profile='stream-review-evidence',fixture='living-stream-review-evidence',attack='forged-human-evidence-repinned',status='REFUSED',inputPin=pin(data)))
    print(json.dumps(dict(schema='sutra-cross-profile-adversarial-corpus/v1',
        standaloneProfiles=len(cases),standalonePositiveControls=sum(x['status']=='VERIFIED' for x in rows),
        overlayPositiveControls=2,refused=sum(x['status']=='REFUSED' for x in rows),
        rows=rows,qualification='Exact fixture replay and finite adversarial corpus; not exhaustive security or semantic validity.'),indent=2))
if __name__=='__main__':main()
