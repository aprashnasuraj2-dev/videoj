import {openFixturePack} from './comparison-record.mjs';
import {evaluateDeadlineRecords,compareAnswerTextToReference,checkRequiredDate} from './comparison-evaluation.mjs';

export async function reevaluateFixturePack(pack,{answerText=null}={}){
 const fixture=await openFixturePack(pack);
 if(fixture.taskId==='deadline-28d'){
  const reference=evaluateDeadlineRecords(fixture.referenceRecords,fixture.window);
  const result={profile:'sutra-offline-evaluation/v1',taskId:fixture.taskId,rubricVersion:fixture.rubricVersion,integrity:'verified',networkCalls:0,modelCalls:0,reference:Object.freeze({state:reference.state,matched:reference.matched.length,duplicates:reference.duplicates.length,expired:reference.expired.length,ambiguous:reference.ambiguous.length})};
  if(answerText!==null){if(typeof answerText!=='string'||answerText.length>16000)throw Error('OFFLINE_EVALUATION_INPUT');result.answer=compareAnswerTextToReference(answerText,fixture.referenceRecords,fixture.window);}
  return Object.freeze(result);
 }
 if(fixture.translationRequiredDate){
  if(answerText!==null&&(typeof answerText!=='string'||answerText.length>16000))throw Error('OFFLINE_EVALUATION_INPUT');
  return Object.freeze({profile:'sutra-offline-evaluation/v1',taskId:fixture.taskId,rubricVersion:fixture.rubricVersion,integrity:'verified',networkCalls:0,modelCalls:0,requiredDate:fixture.translationRequiredDate,answer:answerText===null?Object.freeze({state:'not-supplied'}):checkRequiredDate(answerText,fixture.translationRequiredDate)});
 }
 return Object.freeze({profile:'sutra-offline-evaluation/v1',taskId:fixture.taskId,rubricVersion:fixture.rubricVersion,integrity:'verified',networkCalls:0,modelCalls:0,state:'unsupported-check'});
}
