#!/usr/bin/env python3
"""Challenge actual browser receipt bytes with independent Go and Python replay."""
import copy,hashlib,json,pathlib,subprocess,sys,tempfile
from verify_acquisition_path import verify as verify_path

def pin(b):return 'sha256:'+hashlib.sha256(b).hexdigest()
def wire(x):return json.dumps(x,ensure_ascii=False,separators=(',',':')).encode()
def main():
 root=pathlib.Path(sys.argv[1]).resolve();data=(root/'authenticated-workspace-path.json').read_bytes();expected=(root/'authenticated-workspace-path.sha256').read_text().strip();assert pin(data)==expected
 b=json.loads(data);manual=b['manualPathText'].encode();m=json.loads(manual);pins=[m[k] for k in ('versionPin','gridPin','policyPin','tracePin','receiptsPin')]
 result=verify_path(manual,b['manualPathPin'],*pins);assert result['status']=='VERIFIED';assert result['result']['path']['status']=='DECLARED_TERMINAL';assert result['result']['path']['costUpper']==2;assert result['result']['path']['exposure']==1
 script=pathlib.Path(__file__).with_name('verify_workspace_observation.go').resolve()
 with tempfile.TemporaryDirectory() as temporary:
  tmp=pathlib.Path(temporary);binary=tmp/'verify-observation';subprocess.run(['go','build','-o',str(binary),str(script)],check=True,capture_output=True,timeout=90)
  def check(record,ok):
   payload=tmp/'receipt.json';raw=wire(record);payload.write_bytes(raw);p=tmp/'receipt.sha256';p.write_text(pin(raw)+'\n');run=subprocess.run([str(binary),str(payload),str(p),str(root/'observation-signer.pem')],capture_output=True,text=True,timeout=10);assert run.returncode==(0 if ok else 1),(run.stdout,run.stderr);assert json.loads(run.stdout)['status']==('VERIFIED' if ok else 'REFUSED')
  check(b,True)
  mutants=[]
  for field,value in [('authority','TRUTH'),('authentication','TRUSTED'),('contextPin','sha256:'+'0'*64)]:
   x=copy.deepcopy(b);x['receipt'][field]=value;mutants.append(x)
  for field,value in [('sourceText','forged'),('sourcePin','sha256:'+'0'*64),('actionId','other'),('start',3)]:
   x=copy.deepcopy(b);x['receipt']['body'][field]=value;mutants.append(x)
  x=copy.deepcopy(b);r=json.loads(x['receipt']['receiptText']);r['signature']='A'*86;x['receipt']['receiptText']=wire(r).decode();x['receipt']['receiptPin']=pin(wire(r));mutants.append(x)
  for field,value in [('versionPin','sha256:'+'0'*64),('tracePin','sha256:'+'0'*64),('authority','TRUTH')]:
   x=copy.deepcopy(b);x['receipt']['plan'][field]=value;x['receipt']['planPin']=pin(wire(x['receipt']['plan']));mutants.append(x)
  for x in mutants:check(x,False)
  # Fully re-pin an altered numerical path; the independent numerical oracle
  # rejects it even when receipt signature remains valid.
  altered=copy.deepcopy(m);altered['result']['path']['costUpper']=0;raw=wire(altered);assert verify_path(raw,pin(raw),*pins)['status']=='REFUSED'
  report={'status':'VERIFIED','artifactPin':expected,'signedReceiptChecks':1,'repinnedReceiptMutationsRejected':len(mutants),'independentPolicyReplay':'VERIFIED','repinnedCostMutation':'REFUSED','goVerifierPin':pin(script.read_bytes()),'authority':'NONE','limitations':'Same-project independent implementations. Signer/bytes/challenge and declared-policy arithmetic only; endpoint authenticity, calibration, human meaning and empirical truth remain unknown.'}
  (root/'observation-independent-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report))
if __name__=='__main__':main()
