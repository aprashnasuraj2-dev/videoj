// Learner feedback from actual replayed conditional evidence, not from a
// model-supplied answer key. A revised investigation needs a new lesson pin.
import {casePin} from './pinned-investigation.js';
import {replayInvestigationVersion} from './investigation-revision.js';
const states=new Set(['CONDITIONALLY_SATISFIED','CONDITIONALLY_REFUTED']);
export async function prepareInvestigationLesson(versionText,versionPin,candidateId){
 const r=await replayInvestigationVersion(versionText,versionPin),c=r.investigation.candidates.find(x=>x.id===candidateId);
 if(!c)throw Error('INVESTIGATION_LESSON_CANDIDATE');
 const lesson={schema:'sutra-investigation-lesson/v1',versionPin,candidateId,meaning:c.meaning,options:['satisfied','refuted','unresolved'],authority:'NONE'};
 return Object.freeze({...lesson,lessonPin:await casePin(JSON.stringify(lesson))});
}
export async function assessInvestigationLesson(versionText,versionPin,candidateId,lessonPin,prediction){
 if(!['satisfied','refuted','unresolved'].includes(prediction))throw Error('INVESTIGATION_LESSON_PREDICTION');
 const lesson=await prepareInvestigationLesson(versionText,versionPin,candidateId);if(lesson.lessonPin!==lessonPin)throw Error('INVESTIGATION_LESSON_STALE');
 const r=await replayInvestigationVersion(versionText,versionPin),c=r.investigation.candidates.find(x=>x.id===candidateId),status=c.computation?.status??'REFUSED';
 const expected=states.has(status)?status==='CONDITIONALLY_SATISFIED'?'satisfied':'refuted':'unresolved';
 return {schema:'sutra-investigation-lesson-feedback/v1',lessonPin,versionPin,candidateId,prediction,expected,status,feedback:prediction===expected?'MATCHES_REPLAY':'REVISE_CONDITIONAL_INTERPRETATION',decisionAuthority:'NONE',qualification:'Conditional replay feedback only. A matching answer does not demonstrate empirical truth, learner mastery or clinical/professional competence.'};
}
