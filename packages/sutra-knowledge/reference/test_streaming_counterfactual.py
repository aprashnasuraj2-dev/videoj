#!/usr/bin/env python3
import json,sys
from copy import deepcopy
from pathlib import Path
from verify_conflict import require,rawhash
from verify_streaming_counterfactual import verify
def main():
    root=Path(sys.argv[1]);data=(root/'living-streaming-counterfactual.json').read_bytes()
    expected=(root/'living-streaming-counterfactual.sha256').read_text().strip()
    version,domain,chunks=[(root/f'living-streaming-{i}.sha256').read_text().strip() for i in ('version','domain','chunks')]
    result=verify(data,expected,version,domain,chunks)
    require(result['status']=='VERIFIED' and result['coverage']==dict(totalAssignments=4,evaluatedAssignments=4,complete=True) and result['chunks']==2)
    b=json.loads(data);rows=json.loads(b['chunksText']);mutants=[]
    for key,value in [('decisionAuthority','TRUSTED'),('eligiblePairs',[]),('pairCoverage',[]),('qualification','equivalent'),('witnesses',[{'forged':True}])]:
        m=deepcopy(rows);m[0][key]=value;mutants.append(m)
    m=deepcopy(rows);m[0]['coverage']['nextCursor']=4;m[0]['coverage']['complete']=True;mutants.append(m)
    m=deepcopy(rows);m[0]['executions']['fresh']+=1;mutants.append(m)
    m=deepcopy(rows);m.reverse();mutants.append(m)
    for m in mutants:
        x=deepcopy(b);x['chunksText']=json.dumps(m,separators=(',',':'));x['chunksPin']=rawhash(x['chunksText'])
        text=json.dumps(x,separators=(',',':'),ensure_ascii=False)
        require(verify(text.encode(),rawhash(text),version,domain,x['chunksPin'])['status']=='REFUSED')
    for pins in [(expected,version,domain,'sha256:'+'0'*64),(expected,version,'sha256:'+'0'*64,chunks),(expected,'sha256:'+'0'*64,domain,chunks)]:
        require(verify(data,*pins)['status']=='REFUSED')
    require(verify(data+b' ',expected,version,domain,chunks)['status']=='REFUSED')
    print('ACCEPTED actual browser streaming domain (2 chunks, 4 worlds); REJECTED',len(mutants),'repinned mutations and 4 pin controls.')
if __name__=='__main__':main()
