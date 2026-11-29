#!/usr/bin/env python3
"""Independent replay of complete frozen finance/engineering investigation exports.

This verifier intentionally does not import SUTRA JavaScript. It checks byte pins,
reviewed source spans, the closed arithmetic/constraint DAG, revision ancestry and
withdrawal effects. It does not authenticate public sources or certify professional
judgment.
"""
from __future__ import annotations
import hashlib, json, sys
from fractions import Fraction

PIN_PREFIX="sha256:"
DECISIVE={"CONDITIONALLY_SATISFIED","CONDITIONALLY_REFUTED"}

def die(code):
    raise SystemExit("REFUSED:"+code)

def pin(text):
    if not isinstance(text,str):
        die("TEXT")
    return PIN_PREFIX+hashlib.sha256(text.encode("utf-8")).hexdigest()

def strict_obj(x, required=None):
    if not isinstance(x,dict):
        die("OBJECT")
    if required is not None and set(x)!=set(required):
        die("SHAPE")
    return x

def parse(text):
    try:
        return json.loads(text)
    except Exception:
        die("JSON")

def exact_number(text):
    if not isinstance(text,str) or not text:
        die("NUMBER")
    t=text.strip()
    if t.endswith("%"):
        t=t[:-1]
        scale=Fraction(1,100)
    else:
        scale=Fraction(1,1)
    neg=t.startswith("-")
    if neg:t=t[1:]
    if not t or t.count(".")>1 or any(c not in "0123456789." for c in t):
        die("NUMBER")
    if "." in t:
        a,b=t.split(".",1)
        if not a:a="0"
        if not b:die("NUMBER")
        value=Fraction(int(a+b),10**len(b))
    else:
        value=Fraction(int(t),1)
    return (-value if neg else value)*scale

def verify_contract(text, expected_pin):
    if pin(text)!=expected_pin:
        die("CONTRACT_PIN")
    c=parse(text)
    if c.get("version")!=1 or not isinstance(c.get("question"),dict):
        die("CONTRACT")
    q=c["question"]
    if pin(q.get("text"))!=q.get("digest"):
        die("QUESTION_DIGEST")
    sources={}
    for s in c.get("sources",[]):
        sid=s.get("id")
        if not isinstance(sid,str) or sid in sources or pin(s.get("text"))!=s.get("digest"):
            die("SOURCE")
        sources[sid]=s
    bindings={}
    for b in c.get("bindings",[]):
        bid=b.get("id"); sp=b.get("span")
        if not isinstance(bid,str) or bid in bindings or not isinstance(sp,dict):
            die("BINDING")
        sid=sp.get("sourceId")
        if sid not in sources:
            die("BINDING_SOURCE")
        raw=sources[sid]["text"].encode("utf-8")
        start,end=sp.get("start"),sp.get("end")
        if not isinstance(start,int) or not isinstance(end,int) or start<0 or end<=start or end>len(raw):
            die("SPAN")
        try: quote=raw[start:end].decode("utf-8")
        except UnicodeDecodeError: die("SPAN_UTF8")
        if quote!=sp.get("quote"):
            die("SPAN_QUOTE")
        bindings[bid]=(b,exact_number(quote))
    return c,bindings

def eval_proposal(text, contract_pin, bindings):
    p=parse(text)
    if p.get("version")!=1 or p.get("contractDigest")!=contract_pin:
        # Quarantined proposals are expected only for already-refused parents.
        return "REFUSED",[]
    nodes=p.get("nodes")
    if not isinstance(nodes,list) or len(nodes)>64:
        die("PROPOSAL_NODES")
    byid={}
    values={}
    used=[]
    for n in nodes:
        if not isinstance(n,dict) or not isinstance(n.get("id"),str) or n["id"] in byid:
            die("NODE")
        byid[n["id"]]=n
    visiting=set()
    def ev(nid):
        if nid in values:return values[nid]
        if nid in visiting or nid not in byid:die("DAG")
        visiting.add(nid); n=byid[nid]; kind=n.get("kind")
        if kind=="input":
            bid=n.get("bindingId")
            if bid not in bindings:die("INPUT_BINDING")
            if bid not in used:used.append(bid)
            v=("value",bindings[bid][1])
        elif kind=="unknown":
            v=("unknown",None)
        elif kind=="derive":
            args=n.get("args")
            if not isinstance(args,list) or len(args)!=2:die("DERIVE")
            a,b=ev(args[0]),ev(args[1])
            if a[0]=="unknown" or b[0]=="unknown":v=("unknown",None)
            else:
                op=n.get("op")
                if op=="add":z=a[1]+b[1]
                elif op=="sub":z=a[1]-b[1]
                elif op=="mul":z=a[1]*b[1]
                elif op=="div":
                    if b[1]==0: v=("blocked",None); visiting.remove(nid);values[nid]=v;return v
                    z=a[1]/b[1]
                else:die("DERIVE_OP")
                v=("value",z)
        elif kind=="constraint":
            args=n.get("args")
            if not isinstance(args,list) or len(args)!=2:die("CONSTRAINT")
            a,b=ev(args[0]),ev(args[1])
            if a[0]!="value" or b[0]!="value":
                v=("unknown",None)
            else:
                op=n.get("op")
                if op=="eq":ok=a[1]==b[1]
                elif op=="lt":ok=a[1]<b[1]
                elif op=="le":ok=a[1]<=b[1]
                elif op=="gt":ok=a[1]>b[1]
                elif op=="ge":ok=a[1]>=b[1]
                else:die("CONSTRAINT_OP")
                v=("constraint",ok)
        else:die("NODE_KIND")
        visiting.remove(nid);values[nid]=v;return v
    target=p.get("targetId")
    v=ev(target)
    if v[0]=="constraint":
        return ("CONDITIONALLY_SATISFIED" if v[1] else "CONDITIONALLY_REFUTED"),sorted(used)
    if v[0] in {"unknown","blocked"}:
        return "BLOCKED_MISSING_INPUT",sorted(used)
    die("TARGET")

def verify_version(vobj):
    text=vobj.get("versionText"); digest=vobj.get("digest")
    if pin(text)!=digest:die("VERSION_PIN")
    v=parse(text)
    if v.get("version")!="sutra-investigation-version/v1":die("VERSION")
    if pin(v.get("annotationText"))!=v.get("annotationPin"):die("ANNOTATION_PIN")
    c,bindings=verify_contract(v.get("contractText"),v.get("contractPin"))
    batch=parse(v.get("batchText"))
    if batch.get("version")!=1 or batch.get("contractDigest")!=v.get("contractPin"):die("BATCH")
    annotation=parse(v.get("annotationText"))
    if annotation.get("contractDigest")!=v.get("contractPin") or annotation.get("batchDigest")!=pin(v.get("batchText")):die("ANNOTATION")
    proposals=batch.get("proposals")
    if not isinstance(proposals,list):die("PROPOSALS")
    expected={}
    for row in proposals:
        status,used=eval_proposal(row.get("proposalText"),v.get("contractPin"),bindings)
        expected[row.get("id")]=(status,used)
    report=vobj.get("report",{}).get("investigation",{})
    seen={}
    for cand in report.get("candidates",[]):
        cid=cand.get("id")
        comp=cand.get("computation") or {}
        seen[cid]=(comp.get("status") if cand.get("admission")=="ADMITTED" else "REFUSED", sorted(comp.get("bindingIds") or []))
    if set(seen)!=set(expected):die("CANDIDATE_SET")
    for cid,(status,used) in expected.items():
        actual=seen[cid]
        if actual[0]!=status:die("CANDIDATE_STATUS")
        # A blocked child may omit missing binding IDs from admitted computation metadata.
        if status in DECISIVE and actual[1]!=used:die("CANDIDATE_BINDINGS")
    return v,c,expected

def verify_row(row):
    domain=row.get("domain")
    if domain not in {"finance","engineering"}:die("DOMAIN")
    if row.get("decisionAuthority")!="NONE" or row.get("professionalAuthority")!="NONE":die("AUTHORITY")
    initial_v,initial_c,initial_states=verify_version(row.get("initial",{}))
    child_v,child_c,child_states=verify_version(row.get("child",{}))
    if child_v.get("previousDigest")!=row["initial"]["digest"]:die("PARENT")
    if not row.get("portableReplayMatched"):die("PORTABLE_REPLAY")
    if row.get("sourceReview",{}).get("state")!="SOURCE_REVIEW_INCOMPLETE":die("SOURCE_REVIEW_SCOPE")
    initial_ids=set(s["id"] for s in initial_c.get("sources",[]))
    child_ids=set(s["id"] for s in child_c.get("sources",[]))
    removed=initial_ids-child_ids
    expected_removed={"finance":"income","engineering":"observed"}[domain]
    if removed!={expected_removed}:die("WITHDRAWAL")
    key={"finance":"income_view","engineering":"observed_view"}[domain]
    other={"finance":"sales_view","engineering":"plan_view"}[domain]
    if initial_states.get(key,(None,))[0]!="CONDITIONALLY_REFUTED":die("INITIAL_REVISED_VIEW")
    if child_states.get(key,(None,))[0]!="BLOCKED_MISSING_INPUT":die("WITHDRAWAL_EFFECT")
    if child_states.get(other,(None,))[0]!="CONDITIONALLY_SATISFIED":die("UNAFFECTED_EFFECT")
    manifest=row.get("sourceManifest")
    if not isinstance(manifest,list) or len([x for x in manifest if x.get("url")])<2:die("SOURCE_MANIFEST")
    return {"domain":domain,"initial":row["initial"]["digest"],"child":row["child"]["digest"],"removedSource":expected_removed,
            "states":{"affected":[initial_states[key][0],child_states[key][0]],"unaffected":child_states[other][0]}}

def main():
    if len(sys.argv)!=2:die("ARG")
    try:
        with open(sys.argv[1],"r",encoding="utf-8") as f:data=json.load(f)
    except Exception:die("INPUT")
    if data.get("schema")!="sutra-independent-public-journeys/v1" or not isinstance(data.get("rows"),list) or len(data["rows"])!=2:die("ENVELOPE")
    rows=[verify_row(x) for x in data["rows"]]
    if {x["domain"] for x in rows}!={"finance","engineering"}:die("DOMAINS")
    print(json.dumps({"status":"VERIFIED","scope":"complete frozen finance/engineering byte replay; no source-authenticity or professional-judgment authority","rows":rows},separators=(",",":")))

if __name__=="__main__":
    main()
