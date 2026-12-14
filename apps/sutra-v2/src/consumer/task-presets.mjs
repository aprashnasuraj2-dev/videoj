import {createDeadlineWindow} from './task-checks.mjs';
export function createDeadlinePreset({startIso=new Date().toISOString()}={}){
 const window=createDeadlineWindow(startIso,28);
 return Object.freeze({id:'deadline-28d',rubricVersion:'deadline-rubric/v1',title:'Find deadlines',task:'Find relevant opportunities that close in the next 28 days. Include explicit deadline dates, record identity and public source links.',window,requiredFields:Object.freeze(['id','deadline','url']),peerHint:'deadlinedesk'});
}
export const translationPreset=Object.freeze({id:'translation-date',rubricVersion:'translation-date/v1',title:'Translate without changing the date',task:'Translate the supplied text while preserving the factual date December 20, 2026.',requiredDate:'December 20, 2026',requiredDateIso:'2026-12-20'});
