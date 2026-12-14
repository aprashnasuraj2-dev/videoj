// Local recommendation only. No model, storage, provider, fetch or external contact.
// Conservative matching prioritizes a missing live capability over redundant model calls.
const signals=Object.freeze({live:/\b(?:current|latest|upcoming|open|closing|close|deadline|deadlines|next\s+\d+\s+(?:days?|weeks?)|this\s+(?:week|month)|today|find)\b/i,explicit:/\b(?:independent|external|specialist|agent|publisher)\b/i,contest:/\b(?:hackathons?|contests?|competitions?|opportunities|calls for proposals|grants?)\b/i,speech:/\b(?:speech[- ]friendly|screen reader|read aloud|accessibility)\b/i,language:/\b(?:indonesian|bahasa)\b/i,translate:/\b(?:translate|translation|simplify|summarize)\b/i,document:/\b(?:plain language|explain|simplify)\b/i,publicDocument:/\b(?:public|synthetic)\b.*\b(?:document|text|passage)\b/i,research:/\b(?:digest[- ]checked|knowledge passage)\b/i});
export function suggestCapability(question,catalog){
 if(typeof question!=='string'||!catalog||question.length>1000||!question.trim())return null;
 const q=question.trim();let id,reason;
 if(signals.live.test(q)&&signals.contest.test(q)){id='deadlinedesk';reason='Current deadlines require source information, not just model knowledge.';}
 else if(signals.explicit.test(q)&&signals.speech.test(q)){id='voiceloom';reason='You asked for a specialist in accessible or speech-friendly text.';}
 else if(signals.explicit.test(q)&&signals.language.test(q)&&signals.translate.test(q)){id='bacajelas';reason='You asked for a specialist in Indonesian language work.';}
 else if(signals.explicit.test(q)&&signals.document.test(q)&&signals.publicDocument.test(q)){id='plainly';reason='You asked for a specialist to explain public or synthetic material.';}
 else if(signals.explicit.test(q)&&signals.research.test(q)){id='briefdesk';reason='You asked for a specialist in digest-checked knowledge passages.';}
 else return null;
 const entry=Object.hasOwn(catalog,id)?catalog[id]:null;
 return entry&&typeof entry.label==='string'?Object.freeze({id,label:entry.label,reason}):null;
}
