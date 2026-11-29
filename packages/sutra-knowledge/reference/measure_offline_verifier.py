#!/usr/bin/env python3
"""Measure independent standalone replay, not a production performance claim.

Linux-only CI harness: fresh isolated child, per-child CPU/RSS, 512 MiB address
space, 20 s CPU and 30 s wall ceiling. Accepted cases use retained browser/fixture pins, including the independent
synthetic joint fixture; all CLI profiles face repinned maximum-size adversaries.
"""
import hashlib
import json
import os
import platform
import resource
import signal
import subprocess
import sys
import tempfile
import time
from pathlib import Path

MAX=262144
MEMORY=512*1024*1024
CPU=20
WALL=30
ZERO='sha256:'+'0'*64
# Profile: (input byte ceiling, expected size refusal, applicable pin flags).
PROFILES={
 'capsule':(MAX,'SIZE_OR_TYPE',()),
 'aligned':(MAX,'SIZE_OR_TYPE',('case',)),
 'trial':(MAX,'SIZE_OR_TYPE',('source',)),
 'reviewed':(MAX,'SIZE_OR_TYPE',('contract',)),
 'living':(MAX,'SIZE_OR_TYPE',()),
 'world-grid':(1048576,'SIZE_OR_TYPE',('version','plan')),
 'history':(MAX,'SIZE_OR_TYPE',()),
 'acquisition':(MAX,'SIZE_OR_TYPE',('version','plan','policy')),
 'interval':(MAX,'SIZE_OR_TYPE',('version','plan')),
 'binomial':(MAX,'SIZE_OR_TYPE',('version','plan')),
 'fisher':(MAX,'SIZE_OR_TYPE',('version','plan')),
 'question':(MAX,'SIZE_OR_TYPE',('contract','plan')),
 'roundtrip':(MAX,'SIZE_OR_TYPE',('version',)),
 'withdrawal':(MAX,'SIZE_OR_TYPE',('version','plan')),
 'evidence-transaction':(MAX,'SIZE_OR_TYPE',('version','plan')),
 'evidence-recovery':(MAX,'SIZE_OR_TYPE',('ancestor','revision-plan','version','plan')),
 'exposure':(MAX,'SIZE_OR_TYPE',('version',)),
 'probe-suite':(MAX,'SIZE_OR_TYPE',('version','plan')),
 'joint-acquisition':(MAX,'SIZE',('version','plan','policy','joint')),
 'streaming-counterfactual':(MAX,'SIZE',('version','plan','chunks')),
 'acquisition-path':(MAX,'SIZE',('version','plan','policy','trace','receipts')),
}

def pin(data):
    return 'sha256:'+hashlib.sha256(data).hexdigest()

def limits():
    resource.setrlimit(resource.RLIMIT_AS,(MEMORY,MEMORY))
    resource.setrlimit(resource.RLIMIT_CPU,(CPU,CPU+1))

def run(archive,path,profile,outer,pins,expected,reason=None):
    args=[sys.executable,'-I','-S',str(archive),str(path),'--pin',outer]
    if profile!='capsule':args.append('--'+profile)
    for flag,value in pins.items():args.extend(('--'+flag+'-pin',value))
    start=time.monotonic()
    # Redirect to disk, avoiding pipe backpressure while wait4 reports exact
    # resource use for this child rather than a cumulative process statistic.
    with tempfile.TemporaryFile() as out,tempfile.TemporaryFile() as err:
        p=subprocess.Popen(args,stdout=out,stderr=err,preexec_fn=limits)
        try:
            while True:
                pid,status,usage=os.wait4(p.pid,os.WNOHANG)
                if pid:break
                if time.monotonic()-start>WALL:raise TimeoutError(profile)
                time.sleep(.01)
        except BaseException:
            try:os.kill(p.pid,signal.SIGKILL)
            except ProcessLookupError:pass
            _,status,_=os.wait4(p.pid,0)
            p.returncode=os.waitstatus_to_exitcode(status)
            raise
        p.returncode=os.waitstatus_to_exitcode(status)
        elapsed=time.monotonic()-start
        out.seek(0);err.seek(0)
        stdout=out.read(1048577);stderr=err.read(4097)
    if p.returncode!=expected or stderr or len(stdout)>1048576:
        raise RuntimeError(f'{profile}: exit={p.returncode}, stderr={stderr[:300]!r}')
    result=json.loads(stdout)
    if result['status']!=('VERIFIED' if expected==0 else 'REFUSED'):
        raise RuntimeError(f'{profile}: unexpected result')
    if reason is not None and result.get('reason')!=reason:
        raise RuntimeError(f'{profile}: expected {reason}, got {result.get("reason")}')
    return dict(profile=profile,inputBytes=path.stat().st_size,status=result['status'],
                reason=result.get('reason'),wallSeconds=round(elapsed,6),
                cpuSeconds=round(usage.ru_utime+usage.ru_stime,6),
                peakRssKiB=usage.ru_maxrss)

def retained_cases(root):
    def retained(stem):return (root/(stem+'.sha256')).read_text('ascii').strip()
    cases=[
      ('capsule','capsule-current',{}),
      ('aligned','aligned-current',{'case':retained('aligned-resource-case')}),
      ('trial','trial-partition',{'source':retained('trial-resource-source')}),
      ('reviewed','reviewed-workspace',{'contract':retained('reviewed-resource-contract')}),
      ('joint-acquisition','joint-resource',{key:retained('joint-resource-'+key) for key in ('version','plan','policy','joint')}),
      ('living','living-before',{}),
      ('living','living-after',{}),
      ('history','living-history',{}),
      ('world-grid','living-world-grid',{'version':retained('living-before'),'plan':retained('living-world-plan')}),
      ('acquisition','living-acquisition',{'version':retained('living-acquisition-version'),'plan':retained('living-acquisition-grid'),'policy':retained('living-acquisition-policy')}),
      ('question','reviewed-question',{'contract':retained('reviewed-question-contract'),'plan':retained('reviewed-question-plan')}),
      ('roundtrip','living-roundtrip-before',{'version':retained('living-roundtrip-before-version')}),
      ('withdrawal','living-withdraw-report',{'version':retained('living-withdraw-before'),'plan':retained('living-withdraw-plan')}),
      ('evidence-transaction','living-transaction',{'version':retained('living-transaction-parent'),'plan':retained('living-transaction-plan'),'child':retained('living-transaction-child')}),
      ('exposure','guided-finance-exposure',{'version':retained('guided-finance-exposure-version')}),
      ('exposure','guided-engineering-exposure',{'version':retained('guided-engineering-exposure-version')}),
      ('probe-suite','living-probe-suite',{'version':retained('living-before'),'plan':retained('living-probe-plan')}),
      ('streaming-counterfactual','living-streaming-counterfactual',{'version':retained('living-streaming-version'),'plan':retained('living-streaming-domain'),'chunks':retained('living-streaming-chunks')}),
      ('acquisition-path','living-acquisition-path',{flag:retained('living-acquisition-'+suffix) for flag,suffix in zip(('version','plan','policy','trace','receipts'),('version','grid','policy','trace','receipts'))}),
    ]
    for profile in ('interval','binomial','fisher'):
        stem='living-'+profile
        cases.append((profile,stem,{'version':retained(stem+'-version'),'plan':retained(stem+'-plan')}))
    recovery=json.loads((root/'living-recovery-input-pins.json').read_text())
    cases.append(('evidence-recovery','living-recovery',{'ancestor':recovery['ancestorDigest'],'revision-plan':recovery['revisionPlanDigest'],'version':recovery['parentDigest'],'plan':recovery['recoveryPlanDigest'],'child':retained('living-recovery-child')}))
    return cases

def main():
    if sys.platform!='linux':raise SystemExit('Linux CI measurement harness required')
    root,archive=map(lambda x:Path(x).resolve(),sys.argv[1:3])
    def retained(stem):return (root/(stem+'.sha256')).read_text('ascii').strip()
    def accepted(profile,stem,extras):
        return run(archive,root/(stem+'.json'),profile,retained(stem),extras,0)
    cases=retained_cases(root)
    observed=[dict(accepted(profile,stem,pins),fixture=stem) for profile,stem,pins in cases]
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)/'oversize.json'
        for profile,(maximum,reason,flags) in PROFILES.items():
            data=b' '*maximum+b'x'
            path.write_bytes(data)
            observed.append(dict(run(archive,path,profile,pin(data),{flag:ZERO for flag in flags},1,reason),fixture='repinned-oversize'))
            # Maximum-length valid JSON with an intentionally unsupported envelope.
            # Recompute its outer digest so the verifier must reach wire/schema checks.
            data=b'{"unsupported":"'+b'x'*(maximum-len(b'{"unsupported":""}'))+b'"}'
            assert len(data)==maximum
            path.write_bytes(data)
            observed.append(dict(run(archive,path,profile,pin(data),{flag:ZERO for flag in flags},1),fixture='repinned-max-size-unsupported'))
    accepted_profiles={r['profile'] for r in observed if r['status']=='VERIFIED'}
    if accepted_profiles!=set(PROFILES):raise RuntimeError('missing accepted resource profiles '+str(set(PROFILES)-accepted_profiles))
    print(json.dumps(dict(schema='sutra-offline-verifier-resource/v1',python=platform.python_version(),
          platform=platform.platform(),limits=dict(addressSpaceBytes=MEMORY,cpuSeconds=CPU,wallSeconds=WALL),
          inputCaps={k:v[0] for k,v in PROFILES.items()},acceptedProfiles=sorted(accepted_profiles),
          profilesWithoutAcceptedMeasurement=sorted(set(PROFILES)-accepted_profiles),observations=observed,
          qualification='Fresh subprocess per observation; peak RSS includes Python startup. Maximum-size unsupported and oversize refusal tests are not worst-case valid-input benchmarks; values are observed fixture measurements, not universal latency guarantees.'),indent=2))
if __name__=='__main__':main()
