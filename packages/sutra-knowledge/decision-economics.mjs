// Robust source acquisition value in integer monetary minor units. The caller
// retains quote/receipt bytes; an unknown charge never becomes zero.
import {casePin} from './pinned-investigation.js';
import {parseUniqueJson} from '../sutra-consent/strict-json.js';
const pin=s=>typeof s==='string'&&/^sha256:[0-9a-f]{64}$/.test(s);
const cents=x=>Number.isSafeInteger(x)&&x>=0&&x<=1e12;
const range=x=>x&&cents(x.lower)&&cents(x.upper)&&x.lower<=x.upper;
const bound=s=>typeof s==='string'&&s.trim()&&s.length<=8192;
export async function compareDecisionEconomics({text,digest}={}){
 if(!pin(digest)||await casePin(text)!==digest)throw Error('DECISION_ECON_PIN');
 const p=parseUniqueJson(text,{maxChars:262144,maxDepth:8});
 if(p.version!==1||!/^[A-Z]{3}$/.test(p.currency)||!pin(p.investigationDigest)||!cents(p.budget)||!range(p.lossWithoutEvidence)||!range(p.lossWithEvidence)||!Array.isArray(p.costs)||!p.costs.length||p.costs.length>32)throw Error('DECISION_ECON_SCHEMA');
 const seen=new Set(),unknown=[],costs=[];let lower=0,upper=0;
 for(const c of p.costs){
  if(!bound(c.id)||seen.has(c.id)||!['observed_invoice','dated_quote','declared_estimate','unknown'].includes(c.basis))throw Error('DECISION_ECON_COST');
  seen.add(c.id);
  if(c.basis==='unknown'){if(c.amount!==null)throw Error('DECISION_ECON_UNKNOWN');unknown.push(c.id);continue;}
  if(!range(c.amount)||!bound(c.evidenceText)||!pin(c.evidenceDigest)||await casePin(c.evidenceText)!==c.evidenceDigest||c.basis==='observed_invoice'&&c.amount.lower!==c.amount.upper)throw Error('DECISION_ECON_RECEIPT');
  lower+=c.amount.lower;upper+=c.amount.upper;costs.push({id:c.id,basis:c.basis,amount:c.amount,evidenceDigest:c.evidenceDigest});
 }
 const gross={lower:p.lossWithoutEvidence.lower-p.lossWithEvidence.upper,upper:p.lossWithoutEvidence.upper-p.lossWithEvidence.lower};
 const net=unknown.length?null:{lower:gross.lower-upper,upper:gross.upper-lower};
 const budgetState=lower>p.budget?'INFEASIBLE':unknown.length?'UNKNOWN':upper>p.budget?'POSSIBLY_INFEASIBLE':'WITHIN_DECLARED_BOUND';
 const comparison=net===null?'UNKNOWN':net.lower>0?'POSITIVE_UNDER_ALL_DECLARED_BOUNDS':net.upper<0?'NEGATIVE_UNDER_ALL_DECLARED_BOUNDS':'NOT_ROBUSTLY_POSITIVE_OR_NEGATIVE';
 return {schema:'sutra-decision-economics/v1',digest,currency:p.currency,investigationDigest:p.investigationDigest,costs,unknownCostIds:unknown,knownCost:{lower,upper},grossAvoidedLoss:gross,netValue:net,budgetState,comparison,decisionAuthority:'NONE',qualification:'Interval subtraction of declared loss and price bounds, no probability or guarantee. Receipt bytes are pinned but invoice authenticity and causal decision value remain unverified. No spend or acquisition authorized.'};
}
