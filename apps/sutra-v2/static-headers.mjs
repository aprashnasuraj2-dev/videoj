// V2 static artifact only. Never use this policy for V1 or API responses.
export const V2_STATIC_CSP="default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; worker-src 'self' blob:; connect-src 'self' https: http://localhost:* http://127.0.0.1:*; frame-src 'none'; manifest-src 'self'";
export const GUIDE_ORIGIN='https://sutra-guide-hul.pages.dev';
export const V2_BRIDGE_CSP="default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors https: http://localhost:* http://127.0.0.1:*; form-action 'none'; script-src 'self'; style-src 'none'; img-src 'none'; media-src 'none'; font-src 'none'; connect-src 'self'";
export function rootStaticPolicy(headers){
 const first=headers.split(/\r?\n\r?\n/,1)[0].split(/\r?\n/);
 if(first[0]!=='/*')throw Error('Missing wildcard static header block');
 const values=first.filter(l=>/^\s*Content-Security-Policy\s*:/i.test(l));
 if(values.length!==1)throw Error('Expected exactly one wildcard CSP');
 return values[0].replace(/^\s*Content-Security-Policy\s*:\s*/i,'');
}
export function assertV2StaticHeaders(headers){
 if(rootStaticPolicy(headers)!==V2_STATIC_CSP)throw Error('V2 static CSP drift');
 const policies=headers.split(/\r?\n/).filter(l=>/^\s*Content-Security-Policy\s*:/i.test(l));
 if(policies.some((l,i)=>l.includes("'unsafe-eval'")||i>0&&l.includes("'wasm-unsafe-eval'")))throw Error('Unexpected eval policy');
 const cors=[];
 for(const block of headers.trim().split(/\r?\n\r?\n/)){const [path,...lines]=block.split(/\r?\n/);for(const line of lines){if(/^\s*Access-Control-/i.test(line)){if(line.trim()!=='Access-Control-Allow-Origin: *')throw Error('Unexpected static CORS field');cors.push(path);}}}
 if(JSON.stringify(cors.sort())!==JSON.stringify(['/.well-known/sutra-knowledge.json','/agents/.well-known/nsdeploy-agent.json','/agents/.well-known/nsdeploy.json','/agents/agent-manifest.json','/agents/agent-mcp.json','/agents/consumer.network.json','/agents/consumer-decision.network.json','/agents/sutra-verify.network.json','/agents/sutra-compute.network.json','/agents/sutra-opportunities.network.json','/agents/sutra-directory.json','/agents/sutra-directory-qualification.json','/agents/opportunity-team.json','/agents/workflow-kit.mjs','/agents/verification-kit.mjs','/agents/links.json','/assets/*','/knowledge/*','/runtime.js','/knowledge-runtime.js','/sutra-core-contract.json','/knowledge-runtime.d.ts'].sort()))throw Error('V2 CORS must be limited to public graph artifacts');
 const blocks=new Map(headers.trim().split(/\r?\n\r?\n/).map(block=>{const [path,...lines]=block.split(/\r?\n/);return [path,lines];}));
 for(const path of ['/','/index.html','/offline.html','/support-lattice.wasm','/runtime.js','/knowledge-runtime.js','/sutra-core-contract.json'])if(!blocks.get(path)?.includes('  Cache-Control: public, max-age=0, must-revalidate'))throw Error('Mutable release entry must revalidate: '+path);
 for(const path of ['/orbit-sw.js','/build-info.json','/release-inventory.json'])if(!blocks.get(path)?.includes('  Cache-Control: no-store'))throw Error('Mutable release metadata must not cache: '+path);
 const bridge=headers.trim().split(/\r?\n\r?\n/).find(block=>block.startsWith('/agents/bridge/*\n'));
 if(!bridge)throw Error('Missing bridge header exception');
 const bridgeLines=bridge.split(/\r?\n/);
 if(!bridgeLines.includes('  ! Content-Security-Policy')||!bridgeLines.includes('  ! X-Frame-Options'))throw Error('Bridge must detach frame-denying root headers');
 const bridgeCsp=bridgeLines.find(line=>line.startsWith('  Content-Security-Policy: '))?.slice('  Content-Security-Policy: '.length);
 if(bridgeCsp!==V2_BRIDGE_CSP)throw Error('Bridge CSP drift');
 if(!bridgeLines.includes('  Cache-Control: no-store'))throw Error('Bridge must not be cached');
 return headers;
}
export function guideCandidateHeaders(headers){
 assertV2StaticHeaders(headers);
 return headers;
}
