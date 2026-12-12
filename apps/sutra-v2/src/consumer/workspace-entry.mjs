// Only route an explicitly requested plan-cost comparison to the optional
// calculator. Generic planning and learning tasks are not calculations.
export function isLocalPlanComparison(question){
 if(typeof question!=='string')return false;
 return /^\s*compare\b/i.test(question)&&/\b(?:plans?|packages?|subscriptions?|costs?|prices?|tariffs?)\b/i.test(question);
}
