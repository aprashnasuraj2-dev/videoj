#!/usr/bin/env python3
"""Independent stdlib reconstruction of optional private provider wire history.
Custody relative to separately retained pins, never provider authentication.
"""
import hashlib,json,sys

def digest(s):return 'sha256:'+hashlib.sha256(s.encode()).hexdigest()
def pairs(rows):
 d={}
 for k,v in rows:
  if k in d:raise ValueError('duplicate')
  d[k]=v
 return d
def parse(s,max_bytes=262144):
 if not isinstance(s,str) or len(s.encode())>max_bytes:raise ValueError('size')
 return json.loads(s,object_pairs_hook=pairs,parse_constant=lambda _:(_ for _ in ()).throw(ValueError('constant')))
def exact(x,names):assert isinstance(x,dict) and set(x)==set(names)
def check(text,pin):
 assert digest(text)==pin
 h=parse(text);exact(h,['schema','historyId','entries','tip','authority','qualification']);assert h['schema']=='sutra-provider-result-history/v1' and h['authority']=='NONE' and isinstance(h['entries'],list) and len(h['entries'])<=32
 previous=None;invocations=set();models=[]
 for sequence,row in enumerate(h['entries'],1):
  exact(row,['entryText','entryPin']);assert digest(row['entryText'])==row['entryPin'];e=parse(row['entryText']);exact(e,['schema','historyId','sequence','previousEntryPin','profileId','providerId','model','investigationVersion','invocationId','maxOutputTokens','requestText','responseText','valueText','receipt','authority'])
  assert e['schema']=='sutra-provider-result-entry/v1' and e['historyId']==h['historyId'] and type(e['sequence']) is int and e['sequence']==sequence and e['previousEntryPin']==previous and e['authority']=='NONE';previous=row['entryPin']
  if e['invocationId'] is not None:
   ident=(e['investigationVersion'],e['invocationId']);assert ident not in invocations;invocations.add(ident)
  request=parse(e['requestText']);response=parse(e['responseText']);r=e['receipt'];exact(r,['schema','providerId','protocol','endpoint','model','requestDigest','responseDigest','inputBytes','reportedOutputTokens','authority'])
  assert r['schema']=='sutra-provider-wire-receipt/v1' and r['authority']=='NONE' and r['providerId']==e['providerId'] and r['model']==e['model']==request['model'] and r['requestDigest']==digest(e['requestText']) and r['responseDigest']==digest(e['responseText']) and r['inputBytes']==len(e['requestText'].encode())
  protocol=r['protocol']
  if protocol=='openai-compatible-json':
   assert len(response['choices'])==1;choice=response['choices'][0];assert choice['index']==0 and choice['finish_reason']=='stop' and choice['message']['role']=='assistant' and not choice['message'].get('tool_calls') and not choice['message'].get('function_call');value=choice['message']['content'];usage=response['usage']['completion_tokens'];assert request['max_tokens']==e['maxOutputTokens'] and request['stream'] is False
  elif protocol=='ollama-chat-json':
   assert response['done'] is True and response['done_reason']=='stop' and response['message']['role']=='assistant' and not response['message'].get('tool_calls');value=response['message']['content'];usage=response['eval_count'];assert request['options']['num_predict']==e['maxOutputTokens'] and request['stream'] is False
  elif protocol=='anthropic-messages-json':
   assert response['type']=='message' and response['role']=='assistant' and response['stop_reason']=='end_turn' and all(c['type']=='text' for c in response['content']);value=''.join(c['text'] for c in response['content']);usage=response['usage']['output_tokens'];assert request['max_tokens']==e['maxOutputTokens'] and request['stream'] is False
  else:raise ValueError('unsupported protocol')
  assert type(usage) is int and 0<=usage<=e['maxOutputTokens'] and usage==r['reportedOutputTokens'] and value==e['valueText'] and isinstance(value,str)
  models.append([e['providerId'],e['profileId'],e['model'],e['investigationVersion']])
 assert previous==h['tip'];return h,models

def verify(x):
 try:
  h,models=check(x['historyText'],x['historyPin']);prior=x.get('prior')
  if prior is not None:
   p,_=check(prior['historyText'],prior['historyPin']);assert p['historyId']==h['historyId'] and h['entries'][:len(p['entries'])]==p['entries']
  return {'status':'VERIFIED','entries':len(h['entries']),'models':models,'authority':'NONE','providerIdentity':'HOST_DECLARED_UNVERIFIED','qualification':'Independent exact request/response hashes, usage decoding and append-only extension relative to retained pins. No authenticated provider, empirical truth, durable completeness or execution authority.'}
 except (AssertionError,KeyError,ValueError,TypeError,IndexError,OverflowError):return {'status':'REFUSED','authority':'NONE'}
if __name__=='__main__':
 try:input_data=parse(sys.stdin.read(1200001),1200000);result=verify(input_data)
 except Exception:result={'status':'REFUSED','authority':'NONE'}
 print(json.dumps(result));sys.exit(0 if result['status']=='VERIFIED' else 1)
