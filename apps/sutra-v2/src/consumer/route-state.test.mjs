import test from 'node:test';import assert from 'node:assert/strict';
import {createRouteState,reduceRouteState} from './route-state.mjs';
test('manual mode selection cannot be overwritten by a late public status result',()=>{
 let s=createRouteState({selected:'public'});s=reduceRouteState(s,{type:'public_check_start'});const rev=s.publicCheckRevision;
 s=reduceRouteState(s,{type:'select',mode:'local'});const late=reduceRouteState(s,{type:'public_check_result',revision:rev,value:'admitted'});
 assert.equal(late.selected,'local');assert.equal(late.publicAvailability,'checking');
});
test('route reducer keeps availability separate from selected mode and run state',()=>{
 let s=createRouteState();assert.equal(s.selected,'local');
 s=reduceRouteState(s,{type:'select',mode:'public'});s=reduceRouteState(s,{type:'public_check_start'});
 s=reduceRouteState(s,{type:'public_check_result',revision:s.publicCheckRevision,value:'disabled'});
 assert.equal(s.selected,'public');assert.equal(s.publicAvailability,'disabled');
 s=reduceRouteState(s,{type:'run_start'});assert.equal(s.run,'running');s=reduceRouteState(s,{type:'cancel'});assert.equal(s.run,'cancelling');
});


test('route state accepts degraded and cooldown availability without changing manual selection',()=>{let s=createRouteState({selected:'public'});s=reduceRouteState(s,{type:'public_check_start'});s=reduceRouteState(s,{type:'public_check_result',revision:s.publicCheckRevision,value:'degraded'});assert.equal(s.publicAvailability,'degraded');assert.equal(s.selected,'public');s=reduceRouteState(s,{type:'public_check_start'});s=reduceRouteState(s,{type:'public_check_result',revision:s.publicCheckRevision,value:'cooldown'});assert.equal(s.publicAvailability,'cooldown');});
test('unavailable shared health shows recovery options without switching the route',()=>{
 const s=reduceRouteState(createRouteState({selected:'public'}),{type:'public_check_start'});
 const result=reduceRouteState(s,{type:'public_check_result',revision:s.publicCheckRevision,value:'health-unavailable'});
 assert.equal(result.selected,'public');
 assert.equal(result.publicAvailability,'health-unavailable');
});
