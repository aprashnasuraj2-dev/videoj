import test from 'node:test';import assert from 'node:assert/strict';
import {catalogView,catalogModelLabel} from './catalog-view.mjs';
const catalog={observedAt:10,expiresAt:100,complete:true,models:[
 {id:'paid-model',toolsHint:'listed',chatHint:'listed',priceHint:'unknown-or-nonzero',outputLimit:1024},
 {id:'free-model',toolsHint:'unknown',chatHint:'unknown',priceHint:'explicit-zero-components'},
 {id:'image-model',chatHint:'not-listed',toolsHint:'unknown',priceHint:'explicit-zero-components'},
 {id:'duplicate',duplicate:true,priceHint:'conflicting-duplicate'}
]};
test('catalog filtering never mutates metadata or treats listing as verified capability',()=>{
 const args={now:20};assert.equal(catalogView(catalog,args).total,4);
 assert.deepEqual(catalogView(catalog,{...args,filter:'candidates'}).rows.map(m=>m.id),['paid-model','free-model']);
 assert.deepEqual(catalogView(catalog,{...args,filter:'zero-price'}).rows.map(m=>m.id),['free-model']);
 assert.deepEqual(catalogView(catalog,{...args,filter:'tools',query:'PAID'}).rows.map(m=>m.id),['paid-model']);
 assert.equal(catalog.models.length,4);assert.match(catalogModelLabel(catalog.models[0]),/tools listed.*price unknown or nonzero.*1024/);
});
test('expired metadata remains inspectable but cannot drive fresh capability or price filters',()=>{
 const r=catalogView(catalog,{now:100});assert.equal(r.fresh,false);assert.equal(r.rows.length,4);assert.match(r.summary,/stale metadata/);
 for(const filter of ['candidates','tools','zero-price'])assert.equal(catalogView(catalog,{filter,now:100}).rows.length,0);
 assert.match(catalogModelLabel(catalog.models[1],{fresh:false}),/historical/);
 assert.equal(catalogView(null,{now:100}).total,0);
});
