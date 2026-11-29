#!/usr/bin/env python3
import json,sys,subprocess,tempfile
from pathlib import Path
from copy import deepcopy
from verify_conflict import require,rawhash
from verify_acquisition_path import verify
def compact(x):return json.dumps(x,separators=(',',':'),ensure_ascii=False)
def main():
    root=Path(sys.argv[1]);data=(root/'living-acquisition-path.json').read_bytes()
    expected=(root/'living-acquisition-path.sha256').read_text().strip()
    pins=[(root/f'living-acquisition-{x}.sha256').read_text().strip() for x in ('version','grid','policy','trace','receipts')]
    v=verify(data,expected,*pins);require(v['status']=='VERIFIED')
    r=v['result'];require(r['path']['status']=='DECLARED_TERMINAL' and r['path']['costUpper']==2 and r['path']['exposure']==1 and r['observationAuthentication']=='NOT_ESTABLISHED')
    require(r['evidence'][0]['span']['quote']=='value_2' and r['evidence'][0]['span']['start']==8)
    b=json.loads(data);mutants=[]
    for key,value in [('decisionAuthority','TRUSTED'),('observationAuthentication','VERIFIED'),('evidence',[])]:
        m=deepcopy(b);m['result'][key]=value;mutants.append(m)
    for key,value in [('costUpper',0),('exposure',0),('survivingCells',[]),('declaredDecision','forged')]:
        m=deepcopy(b);m['result']['path'][key]=value;mutants.append(m)
    for m in mutants:
        wire=compact(m);require(verify(wire.encode(),rawhash(wire),*pins)['status']=='REFUSED')
    # Re-pin the entire receipt envelope; this tests semantics, not just digest mismatch.
    for key,value in [('sourceId','other'),('start',3),('sourceText','modified: value_2'),('outcome','forged')]:
        m=deepcopy(b);e=json.loads(m['receiptsText']);e['receipts'][0][key]=value
        m['receiptsText']=compact(e);m['receiptsPin']=rawhash(m['receiptsText']);wire=compact(m)
        require(verify(wire.encode(),rawhash(wire),*pins[:-1],m['receiptsPin'])['status']=='REFUSED')
    require(verify(data+b' ',expected,*pins)['status']=='REFUSED')
    archive=(root/'sutra-proof-verifier.pyz').resolve()
    with tempfile.TemporaryDirectory() as cwd:
        cmd=[sys.executable,'-I','-S',str(archive),str((root/'living-acquisition-path.json').resolve()),'--acquisition-path','--pin',expected]
        for flag,p in zip(('--version-pin','--plan-pin','--policy-pin','--trace-pin','--receipts-pin'),pins):cmd.extend((flag,p))
        good=subprocess.run(cmd,cwd=cwd,capture_output=True,text=True,timeout=30);require(good.returncode==0 and json.loads(good.stdout)['status']=='VERIFIED')
        bad=subprocess.run(cmd[:-1]+['sha256:'+'0'*64],cwd=cwd,capture_output=True,text=True,timeout=30);require(bad.returncode==1 and json.loads(bad.stdout)['status']=='REFUSED')
    print('ACCEPTED actual browser Unicode source-bound observation and cumulative cost; REJECTED',len(mutants)+4,'repinned mutations and stale outer pin.')
if __name__=='__main__':main()
