const modes=new Set(['local','public','byok']);
const availability=new Set(['unknown','checking','admitted','degraded','cooldown','health-unavailable','setup-required','disabled','unqualified','unreachable']);
export function createRouteState({selected='local',publicAvailability='unknown'}={}){
 if(!modes.has(selected)||!availability.has(publicAvailability))throw Error('ROUTE_STATE');
 return Object.freeze({selected,publicAvailability,revision:0,publicCheckRevision:0,run:'idle'});
}
export function reduceRouteState(state,event){
 if(!state||!event||typeof event.type!=='string')throw Error('ROUTE_EVENT');
 if(event.type==='select'){
  if(!modes.has(event.mode))throw Error('ROUTE_MODE');
  return Object.freeze({...state,selected:event.mode,revision:state.revision+1,run:state.run==='running'?'cancelling':'idle'});
 }
 if(event.type==='public_check_start'){
  return Object.freeze({...state,publicAvailability:'checking',publicCheckRevision:state.revision});
 }
 if(event.type==='public_check_result'){
  if(!availability.has(event.value)||event.value==='checking')throw Error('ROUTE_AVAILABILITY');
  if(event.revision!==state.publicCheckRevision||state.selected!=='public')return state;
  return Object.freeze({...state,publicAvailability:event.value});
 }
 if(event.type==='run_start')return Object.freeze({...state,run:'running'});
 if(event.type==='run_end')return Object.freeze({...state,run:'idle'});
 if(event.type==='cancel')return Object.freeze({...state,run:state.run==='running'?'cancelling':'idle'});
 throw Error('ROUTE_EVENT');
}
export const routeModes=Object.freeze([...modes]);
