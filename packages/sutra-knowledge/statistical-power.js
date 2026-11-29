// Approximate two-sided z-test power planning for two independent groups,
// equal allocation and a declared known common SD. Not post-hoc power.
const isFinitePositive=x=>typeof x==='number'&&Number.isFinite(x)&&x>0;
function cdf(z){
 // Stable normal-CDF approximation, absolute error ~7.5e-8.
 const x=Math.abs(z),t=1/(1+0.2316419*x);
 const tail=Math.exp(-x*x/2)/Math.sqrt(2*Math.PI)*t*(0.319381530+t*(-0.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
 return z>=0?1-tail:tail;
}
function quantile(p){
 let a=-10,b=10;for(let i=0;i<80;i++){const m=(a+b)/2;if(cdf(m)<p)a=m;else b=m;}return (a+b)/2;
}
export function planTwoGroupPower({effect,sd,alpha=0.05,targetPower=0.8,attrition=0,multiplicity=1}={}){
 if(typeof effect!=='number'||!isFinitePositive(Math.abs(effect))||!isFinitePositive(sd)||!Number.isFinite(alpha)||alpha<1e-6||alpha>=0.5||!Number.isFinite(targetPower)||targetPower<=0.5||targetPower>=0.99999||!Number.isFinite(attrition)||attrition<0||attrition>=0.9||!Number.isSafeInteger(multiplicity)||multiplicity<1||multiplicity>1000)throw RangeError('POWER_PROFILE');
 const adjustedAlpha=alpha/multiplicity,critical=quantile(1-adjustedAlpha/2),d=Math.abs(effect)/sd;
 if(!isFinitePositive(d)||d<1e-5||d>1000)throw RangeError('POWER_EFFECT_RANGE');
 const achieved=n=>{const shift=d*Math.sqrt(n/2);return cdf(-critical-shift)+1-cdf(critical-shift);};
 let hi=2;while(achieved(hi)<targetPower){hi*=2;if(hi>1e9)throw RangeError('POWER_SAMPLE_LIMIT');}
 let lo=1;while(lo<hi){const m=Math.floor((lo+hi)/2);if(achieved(m)>=targetPower)hi=m;else lo=m+1;}
 const analyzedPerGroup=lo,recruitedPerGroup=Math.ceil(lo/(1-attrition));
 return {schema:'sutra-two-group-power/v1',effect,sd,standardizedEffect:d,alpha,adjustedAlpha,multiplicity,targetPower,attrition,analyzedPerGroup,recruitedPerGroup,achievedPower:achieved(lo),priorPower:lo>1?achieved(lo-1):null,assumptions:['Two independent groups','Equal allocation','Known common standard deviation','Normal z-test approximation','Prespecified effect and multiplicity','Attrition inflation assumes adequate usable observations'],decisionAuthority:'NONE',qualification:'Planning calculation only; clustering, nonnormality, unequal variance, missing-not-at-random and multiple outcome dependence may invalidate this profile.'};
}
