// Deliberately narrow, local review: no model, network, persistence or claim of verification.
const transformation=/^\s*(?:please\s+)?(?:translate|rewrite|rephrase|simplify|proofread)\b/i;
const years=text=>[...new Set(text.match(/\b(?:19|20)\d{2}\b/g)??[])];
export function reviewSourceDetails(question,answer){
 if(typeof question!=='string'||typeof answer!=='string'||question.length>1000||answer.length>16000||!transformation.test(question))return null;
 const source=years(question);
 if(!source.length)return null;
 const result=years(answer),missing=source.filter(x=>!result.includes(x));
 return Object.freeze({kind:'literal-year-review',missing:Object.freeze(missing),additional:Object.freeze(result.filter(x=>!source.includes(x))),sourceCount:source.length});
}
