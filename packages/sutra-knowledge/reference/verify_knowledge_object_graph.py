#!/usr/bin/env python3
import json,re,sys
KINDS={'claim','evidence','source','assumption','hypothesis','definition','observation','quantity','derived_value','computation','candidate_interpretation','contradiction','question','decision','plan','proof','receipt','revision'}
RELATIONS={'supports','contradicts','defines','observes','derives_from','assumes','answers','decides','plans_for','proves','computes','interprets','records','revises','refines','provenance'}
EXECUTABLE={'derives_from','assumes','proves','computes','revises'}
PIN=re.compile(r'^sha256:[a-f0-9]{64}$'); ID=re.compile(r'^[A-Za-z][A-Za-z0-9_.:-]{0,159}$')
PAIR={
 'supports':({'claim','hypothesis','candidate_interpretation','decision','proof','revision'},{'source','evidence','observation','quantity','derived_value','computation','claim','proof','receipt'}),
 'contradicts':({'claim','hypothesis','candidate_interpretation','observation','quantity','derived_value'},{'claim','hypothesis','candidate_interpretation','observation','quantity','derived_value'}),
 'defines':({'claim','hypothesis','question','candidate_interpretation','decision','plan','quantity','derived_value','computation'},{'definition'}),
 'observes':({'claim','hypothesis','quantity','derived_value','candidate_interpretation'},{'observation'}),
 'derives_from':({'evidence','observation','question','candidate_interpretation','hypothesis','quantity','derived_value','computation','receipt','proof','claim','contradiction','decision','plan','revision'},{'source','evidence','observation','question','candidate_interpretation','hypothesis','quantity','derived_value','computation','assumption','definition','claim','contradiction','decision','plan','proof','receipt','revision'}),
 'assumes':({'claim','hypothesis','candidate_interpretation','decision','plan','proof','quantity','derived_value','computation','revision'},{'assumption'}),
 'answers':({'claim','candidate_interpretation','decision'},{'question'}),
 'decides':({'decision'},{'claim','hypothesis','candidate_interpretation','contradiction','question','quantity','derived_value','computation'}),
 'plans_for':({'plan'},{'decision','question','claim','hypothesis'}),
 'proves':({'proof'},{'claim','quantity','derived_value','computation'}),
 'computes':({'computation','quantity','derived_value'},{'quantity','observation','evidence','assumption','definition','computation'}),
 'interprets':({'candidate_interpretation'},{'question','source','evidence','observation','definition'}),
 'records':({'receipt'},{'proof','computation','decision','plan','revision'}),
 'revises':({'revision'},{'claim','hypothesis','candidate_interpretation','decision','plan','computation','proof','revision'}),
 'refines':(KINDS,KINDS),'provenance':(KINDS,{'source','evidence','observation','proof','receipt','revision'})
}
def die(code): raise ValueError(code)
def exact(x,keys): return isinstance(x,dict) and set(x)==set(keys)
def text(x,n): return isinstance(x,str) and 0<sum(1+(ord(c)>0xffff) for c in x)<=n and not any(ord(c)<32 or ord(c)==127 or 0xD800<=ord(c)<=0xDFFF for c in x)
def verify(payload):
 if not exact(payload,{'graph','changedIds'}): die('ENVELOPE')
 g=payload['graph']; roots=payload['changedIds']
 if not exact(g,{'schema','versionDigest','nodes','edges','qualification'}) or g['schema']!='sutra-investigation-graph-extension/v1' or not isinstance(g['versionDigest'],str) or not PIN.fullmatch(g['versionDigest']): die('GRAPH')
 if not isinstance(g['nodes'],list) or len(g['nodes'])>4096 or not isinstance(g['edges'],list) or len(g['edges'])>16384: die('BOUNDS')
 nodes={}
 for n in g['nodes']:
  if not exact(n,{'id','kind','contentDigest','provenance','state','versionDigest'}) or not isinstance(n['id'],str) or not ID.fullmatch(n['id']) or n['id'] in nodes or n['kind'] not in KINDS or not isinstance(n['contentDigest'],str) or not PIN.fullmatch(n['contentDigest']) or n['versionDigest']!=g['versionDigest'] or not text(n['state'],64): die('NODE')
  p=n['provenance']
  if not exact(p,{'authority','sourceIds'}) or not text(p['authority'],96) or not isinstance(p['sourceIds'],list) or len(p['sourceIds'])>32 or len(set(p['sourceIds']))!=len(p['sourceIds']) or any(not isinstance(x,str) or not ID.fullmatch(x) for x in p['sourceIds']): die('PROVENANCE')
  nodes[n['id']]=n
 seen=set(); indegree={k:0 for k in nodes}; children={k:[] for k in nodes}
 for e in g['edges']:
  if not exact(e,{'dependent','dependency','relation','executable','authority'}) or e['dependent'] not in nodes or e['dependency'] not in nodes or e['dependent']==e['dependency'] or e['relation'] not in RELATIONS or type(e['executable']) is not bool or not text(e['authority'],96): die('EDGE')
  if nodes[e['dependent']]['kind'] not in PAIR[e['relation']][0] or nodes[e['dependency']]['kind'] not in PAIR[e['relation']][1]: die('PAIR')
  key=(e['dependent'],e['dependency'],e['relation'],e['executable'],e['authority'])
  if key in seen: die('DUPLICATE')
  seen.add(key)
  if e['executable']:
   if e['relation'] not in EXECUTABLE: die('EXEC_REL')
   indegree[e['dependent']]+=1;children[e['dependency']].append(e['dependent'])
 ready=[k for k,v in indegree.items() if v==0];count=0
 for x in ready:
  count+=1
  for y in children[x]:
   indegree[y]-=1
   if indegree[y]==0: ready.append(y)
 if count!=len(nodes): die('CYCLE')
 if not isinstance(roots,list) or not roots or len(roots)>4096 or any(not isinstance(x,str) or x not in nodes for x in roots) or len(set(roots))!=len(roots): die('ROOTS')
 affected=set(roots);queue=list(roots);traversed=0
 for x in queue:
  for y in children[x]:
   traversed+=1
   if y not in affected: affected.add(y);queue.append(y)
 return {'schema':'sutra-knowledge-graph-independent-verification/v1','valid':True,'versionDigest':g['versionDigest'],'nodeCount':len(nodes),'edgeCount':len(g['edges']),'affected':sorted(affected),'traversedEdges':traversed}
MAX_INPUT=64*1024*1024
def unique_pairs(pairs):
 out={}
 for k,v in pairs:
  if k in out: die('DUPLICATE_KEY')
  out[k]=v
 return out
if __name__=='__main__':
 try:
  raw=sys.stdin.buffer.read(MAX_INPUT+1)
  if len(raw)>MAX_INPUT: die('INPUT_SIZE')
  payload=json.loads(raw.decode('utf-8','strict'),object_pairs_hook=unique_pairs);print(json.dumps(verify(payload),separators=(',',':'),sort_keys=True))
 except Exception as e:
  print(json.dumps({'valid':False,'error':str(e)},separators=(',',':')),file=sys.stderr);sys.exit(2)
