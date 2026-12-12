// Presentation-only catalog filtering. No new authorization or inference.
export function catalogView(catalog,{query='',filter='all',now=Date.now()}={}){
 if(!['all','candidates','tools','zero-price'].includes(filter)||typeof query!=='string'||query.length>120||!Number.isSafeInteger(now))throw Error('CATALOG_VIEW_CONFIG');
 const models=Array.isArray(catalog?.models)?catalog.models:[],fresh=!!catalog&&Number.isSafeInteger(catalog.observedAt)&&Number.isSafeInteger(catalog.expiresAt)&&catalog.observedAt<=now&&now<catalog.expiresAt;
 const candidate=m=>!m.duplicate&&m.chatHint!=='not-listed'&&m.toolsHint!=='not-listed'&&m.id.length<=120&&!['mock-1','openrouter/free','openrouter/auto'].includes(m.id);
 const needle=query.trim().toLowerCase();
 const rows=models.filter(m=>m.id.toLowerCase().includes(needle)&&(filter==='all'||fresh&&(filter==='candidates'?candidate(m):filter==='tools'?candidate(m)&&m.toolsHint==='listed':candidate(m)&&m.priceHint==='explicit-zero-components')));
 return {rows,total:models.length,fresh,complete:catalog?.complete===true,summary:catalog?rows.length+' of '+models.length+' models · '+(catalog.complete?'complete listing':'partial listing')+' · '+(fresh?'current metadata':'stale metadata; rediscover to refresh capability and price hints'):'No catalog loaded. Discover models with the selected account.'};
}
export function catalogModelLabel(row,{fresh=true}={}){
 if(!row)return '';
 const tools=row.toolsHint==='listed'?'tools listed':row.toolsHint==='not-listed'?'tools not listed':'tools unknown';
 const chat=row.chatHint==='not-listed'?' · text generation not listed':'';
 const price=row.priceHint==='explicit-zero-components'?'zero-price metadata':row.priceHint==='conflicting-duplicate'?'conflicting catalog entries':'price unknown or nonzero';
 return row.id+' · '+(fresh?'':'historical · ')+tools+' · '+price+chat+(row.outputLimit?' · max output '+row.outputLimit:'')+(row.duplicate?' · duplicate ID':'');
}
