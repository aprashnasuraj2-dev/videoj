// Git-connected Pages uses the repository-root Functions directory.
// Reuse the exact same narrow service ingress as the independently built candidate.
// Preview origin authorization is generated from Cloudflare's immutable deployment URL
// during a non-main Pages build; production builds leave it null.
import {onRequest as ingress} from '../../deploy/sutra-pages/functions/api/[[path]].js';
import {generatedPreviewOrigin} from '../preview-origin.generated.js';

export function onRequest(context){
 if(!generatedPreviewOrigin)return ingress(context);
 const env=Object.create(context.env??null);
 Object.defineProperty(env,'SUTRA_PREVIEW_SOURCE_ORIGIN',{value:generatedPreviewOrigin,enumerable:true});
 return ingress({...context,env});
}
