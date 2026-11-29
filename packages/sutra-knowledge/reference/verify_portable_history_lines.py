#!/usr/bin/env python3
"""Independent line-bounded portable history replay; no JS/browser/network."""
import hashlib,json,pathlib,sys
from verify_living_version import reconstruct,check_wire
from verify_reviewed_compiler import pin,ident
from verify import keys
MAX=2097152

def verify(data,expected):
 try:
  assert pin(expected) and 0<len(data)<=MAX and 'sha256:'+hashlib.sha256(data).hexdigest()==expected
  text=data.decode('utf-8',errors='strict');assert text.endswith('\n') and '\r' not in text;lines=text[:-1].split('\n');assert 2<=len(lines)<=33 and all(0<len(s.encode())<=262144 for s in lines)
  assert len(lines[0].encode())<=16384
  compact=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'))
  h=check_wire(lines[0],4);assert compact(h)==lines[0];assert keys(h,('schema','count','root','branches')) and h['schema']=='sutra-portable-history-lines/v1' and type(h['count']) is int and h['count']==len(lines)-1 and 1<=h['count']<=32 and pin(h['root']) and isinstance(h['branches'],list) and 1<=len(h['branches'])<=8
  known={};root=None;rows=[]
  for line in lines[1:]:
   v=check_wire(line,4);assert compact(v)==line;assert keys(v,('digest','versionText')) and pin(v['digest']) and v['digest'] not in known;r=reconstruct(v['versionText'],v['digest']);parent=r['previousDigest']
   if parent is None:assert root is None;root=v['digest']
   else:assert parent in known
   known[v['digest']]=parent;rows.append(dict(digest=v['digest'],parent=parent,question=r['originalQuestion']['text'],triage=r['triage'],candidates=[dict(id=c['id'],status=c['computation']['status'] if c['computation'] else 'REFUSED') for c in r['candidates']]))
  assert root==h['root'];names=set();reachable=set()
  for b in h['branches']:
   assert keys(b,('name','head')) and ident(b['name']) and b['name'] not in names and b['head'] in known;names.add(b['name']);cursor=b['head']
   while cursor is not None and cursor not in reachable:reachable.add(cursor);cursor=known[cursor]
  assert len(reachable)==len(known)
  return dict(status='VERIFIED',root=root,versionCount=len(known),byteLength=len(data),versions=rows,authority='NONE',qualification='Independent exact conditional replay and bounded parent/branch topology only. No storage, freshness, semantic truth or action authority.')
 except Exception:return dict(status='REFUSED',authority='NONE')
if __name__=='__main__':
 try:
  with pathlib.Path(sys.argv[1]).open('rb') as f:data=f.read(MAX+1)
  expected=pathlib.Path(sys.argv[2]).read_text().strip();result=verify(data,expected)
 except Exception:result=dict(status='REFUSED',authority='NONE')
 print(json.dumps(result));sys.exit(0 if result['status']=='VERIFIED' else 1)
