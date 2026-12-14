import {readdir,readFile} from 'node:fs/promises';
import {join,relative,extname} from 'node:path';
const root=new URL('../../',import.meta.url),legacy='https://sutra-c70.pages.dev';
const roots=['deploy/sutra-pages','services/sutra-api','apps/sutra-v2','apps/sutra-peer','.github/workflows','tools'];
const extensions=new Set(['.js','.mjs','.cjs','.json','.jsonc','.yml','.yaml','.txt','.xml']);
const known=new Set([
 'deploy/sutra-pages/audit-origin-migration.mjs',
 'deploy/sutra-pages/functions/api/[[path]].js',
 'deploy/sutra-pages/check-public.mjs',
 'deploy/sutra-pages/check-public.test.mjs',
 'deploy/sutra-pages/ingress.test.mjs',
 'deploy/sutra-pages/verify-build.mjs',
 'services/sutra-api/wrangler.jsonc',
 'services/sutra-api/wrangler.private.jsonc',
 'apps/sutra-peer/peer.config.json',
 'apps/sutra-peer/test/publication.test.mjs',
 'apps/sutra-v2/public/robots.txt',
 'apps/sutra-v2/public/sitemap.xml',
 'apps/sutra-v2/test/build-contract.test.mjs',
 'apps/sutra-v2/test/public-research-production.cjs',
 'apps/sutra-v2/test/peer-consent-browser.cjs',
 'apps/sutra-v2/test/pivot-release-browser.cjs',
 'tools/sutra-release-candidate/release-config.template.json',
 '.github/workflows/sutra-public-research-production.yml'
]);
const refs=[];
async function walk(dir){
 for(const entry of await readdir(new URL(dir+'/',root),{withFileTypes:true})){
  const path=join(dir,entry.name).replaceAll('\\','/');
  if(entry.isDirectory()){if(!['node_modules','dist','.git'].includes(entry.name))await walk(path);continue;}
  if(!entry.isFile()||!extensions.has(extname(entry.name)))continue;
  const text=await readFile(new URL(path,root),'utf8');if(text.includes(legacy))refs.push(path);
 }
}
for(const dir of roots)await walk(dir);
refs.sort();const unknown=refs.filter(x=>!known.has(x)),staleKnown=[...known].filter(x=>!refs.includes(x));
const target=process.argv.find(x=>x.startsWith('--target='))?.slice(9)??null;
if(target){let u;try{u=new URL(target);}catch{throw Error('TARGET_ORIGIN');}if(u.origin!==target||u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw Error('TARGET_ORIGIN');}
const report={schema:'sutra-origin-migration-audit/v1',legacyOrigin:legacy,targetOrigin:target,activeReferences:refs,unknownReferences:unknown,staleKnownReferences:staleKnown,migrationSurfaces:{
 ingress:['deploy/sutra-pages/functions/api/[[path]].js','services/sutra-api/wrangler.private.jsonc'],
 preview:['deploy/sutra-pages/generate-preview-origin.mjs'],
 publicVerification:['deploy/sutra-pages/check-public.mjs','deploy/sutra-pages/verify-build.mjs','apps/sutra-v2/public/robots.txt','apps/sutra-v2/public/sitemap.xml'],
 peerCompatibility:['apps/sutra-peer/peer.config.json'],
 browserQualification:['apps/sutra-v2/test/public-research-production.cjs','apps/sutra-v2/test/peer-consent-browser.cjs','apps/sutra-v2/test/pivot-release-browser.cjs'],
 releaseTooling:['tools/sutra-release-candidate/release-config.template.json']
},requirements:['Preserve the legacy origin as a compatibility endpoint.','Add the authorized new origin explicitly; never accept caller-supplied origins.','Requalify Worker allowed-origin, Pages ingress, CSP/CORS, OAuth callbacks, service-worker/cache scope and machine-readable agent URLs.','Do not rewrite digest-pinned historical evidence or machine identities merely for branding.']};
if(unknown.length)throw Error('Unregistered canonical-origin reference: '+unknown.join(', '));
if(staleKnown.length)throw Error('Origin audit inventory drift: '+staleKnown.join(', '));
console.log(JSON.stringify(report,null,2));
