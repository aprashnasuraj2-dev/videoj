#!/usr/bin/env python3
"""Independent replay of the actual browser-produced reviewed merge overlay."""
import json,sys
from pathlib import Path
from copy import deepcopy
from verify_conflict import require,rawhash
from verify_reviewed_merge_history import verify
def main():
    root=Path(sys.argv[1]);data=(root/'living-reviewed-merge.json').read_bytes();pin=(root/'living-reviewed-merge.sha256').read_text().strip()
    r=verify(data,pin);require(r['status']=='VERIFIED');v=r['result']
    require(len(v['primaryHistory']['versions'])==5 and len(v['merges'])==1 and v['decisionAuthority']=='NONE')
    m=v['merges'][0];require(len(m['conflicts'])>=1)
    require(next(x for x in v['parents'] if x['digest']==m['childDigest'])['parents']==[m['leftDigest'],m['rightDigest']])
    w=json.loads(data);count=0
    for mutate in (
        lambda x:x['merges'][0].update(rightDigest=m['baseDigest']),
        lambda x:x['merges'][0].update(rightDigest=m['childDigest']),
        lambda x:x['merges'].append(deepcopy(x['merges'][0])),
        lambda x:x['merges'][0].update(reviewPin='sha256:'+'0'*64),
    ):
        x=deepcopy(w);mutate(x);text=json.dumps(x,separators=(',',':'),ensure_ascii=False)
        require(verify(text.encode(),rawhash(text))['status']=='REFUSED');count+=1
    x=deepcopy(w);r=x['merges'][0];review=json.loads(r['reviewText']);review['choices'].pop()
    r['reviewText']=json.dumps(review,separators=(',',':'),ensure_ascii=False);r['reviewPin']=rawhash(r['reviewText'])
    text=json.dumps(x,separators=(',',':'),ensure_ascii=False);require(verify(text.encode(),rawhash(text))['status']=='REFUSED');count+=1
    require(verify(data,pin.replace(pin[-1],'0' if pin[-1]!='0' else '1',1))['status']=='REFUSED')
    print(json.dumps(dict(actualBrowserMerge=True,exactVersions=5,conflictingObjects=len(m['conflicts']),refusedMutations=count+1,decisionAuthority='NONE')))
if __name__=='__main__':main()
