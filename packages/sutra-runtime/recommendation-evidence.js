// Protect qualitative, ungrounded recommendations without blocking calculations,
 // sourced answers, or hypothetical numbers the user expressly asked for.
export const qualitativeRecommendation=request=>typeof request==='string'&&
  /\b(?:recommend(?:ation)?|what (?:would|could) (?:change|reverse)|which (?:option|would)|what (?:to|one) measure(?:ment)?)\b/i.test(request)&&
  !/\b(?:calculate|computation|compute|quantif\w*|estimate|how (?:much|many)|forecast|probabilit\w*|simulate|hypothetical figures?|give (?:a |the )?(?:number|percentage|threshold|numerical|statistic)|(?:estimate|find|determine) the (?:number|rate|cost|price))\b/i.test(request);
 const figureText=value=>String(value).normalize('NFKC').toLowerCase().replace(/\u066b/g,'.').replace(/[٠-٩۰-۹०-९]/g,ch=>String(ch.charCodeAt(0)>=0x966?ch.charCodeAt(0)-0x966:ch.charCodeAt(0)&15));
 const firmFigures=/(?:\d[\d,.]*\s*(?:%|\u066a|percent(?:age)?(?: points?)?\b|(?:x|×|times)\b|\b(?:attendees|registrants|participants|respondents|people)\b)|\b\d{1,2}:\d{2}\b|\b\d{1,2}(?:[\s.:]+\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)\b)/gi;
 const normalizedFigure=figure=>figure.replace(/\s+/g,'').replace(/percent(?:age)?(?:points?)?$/,'%' );
export function hasUnsupportedFigure(text,request){
  const known=new Set(Array.from(figureText(request).matchAll(firmFigures),m=>normalizedFigure(m[0])));
  return Array.from(figureText(text).matchAll(firmFigures),m=>normalizedFigure(m[0])).some(figure=>!known.has(figure))||
   /\b(?:in (?:a|our|the) pilot|(?:a|our|the) (?:pilot|survey|study|trial) (?:showed|found|recorded|measured|reported))\b/i.test(text)&&
   !/\b(?:pilot|survey|study|trial)\b/i.test(request);
 }
