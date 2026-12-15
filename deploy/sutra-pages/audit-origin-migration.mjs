import {readdir,readFile} from 'node:fs/promises';
import {join,extname} from 'node:path';
const root=new URL('../../',import.meta.url);
const canonical='https://sutra-agentic-web.pages.dev',retired='sutra-c70.pages.dev';
// The private same-account service binding still uses a synthetic transport origin.
// This is not a public network fetch; the retired Pages project serves redirects only.
const transportOnly=new Set(['deploy/sutra-pages/functions/api/[[path]].js','deploy/sutra-pages/ingress.test.mjs','services/sutra-api/wrangler.jsonc','services/sutra-api/wrangler.private.jsonc','deploy/sutra-pages/audit-origin-migration.mjs']);
const roots=['deploy/sutra-pages','services/sutra-api','apps/sutra-v2','apps/sutra-peer','.github/workflows','tools'];
const extensions=new Set(['.js','.mjs','.cjs','.json','.jsonc','.yml','.yaml','.txt','.xml','.html','.md']);
const unexpected=[],transportReferences=[];
async function walk(dir){
 for(const entry of await readdir(new URL(dir+'/',root),{withFileTypes:true})){
  const path=join(dir,entry.name).replaceAll('\\','/');
  if(entry.isDirectory()){if(!['node_modules','dist','.git','test-output'].includes(entry.name))await walk(path);continue;}
  if(!entry.isFile()||!extensions.has(extname(entry.name)))continue;
  const content=await readFile(new URL(path,root),'utf8');
  if(content.includes(retired)||content.includes(retired.replaceAll('.','\\.')))(transportOnly.has(path)?transportReferences:unexpected).push(path);
 }
}
for(const dir of roots)await walk(dir);
if(unexpected.length)throw Error('Retired public origin reference: '+unexpected.sort().join(', '));
console.log(JSON.stringify({schema:'sutra-origin-audit/v2',currentOrigin:canonical,retiredPublicOrigin:'https://'+retired,transportOnlyReferences:transportReferences.sort(),unexpectedPublicReferences:unexpected,requirements:['Retired Pages host redirects public navigation only.','Do not rewrite immutable historical evidence.','Private binding transport is not a public website dependency.']},null,2));
