// Host-specific URL and secret policy for the shared non-executing scanner.
import {admitDocumentURL} from './dynamic-public-route-policy.js';
import {secretLike} from './research-session.js';
import {scanHtmlCore} from './html-parser-core.js';
export function scanHtml(source,url,{allowCrossOriginLinks=false,allowQuery=false}={}){
 return scanHtmlCore(source,url,{allowCrossOriginLinks,allowQuery,admitDocumentURL,secretLike});
}
