import {secretLikeDiscoveryInput} from '../../packages/sutra-research/provider-contract.js';

const blockedHost=host=>/(?:^|\.)(?:localhost|local|internal|lan|home|onion|test|invalid|example|arpa)$/.test(host);
const ipv4=host=>/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host);
const suspiciousQuery=value=>value.length>160||/^[A-Za-z0-9_-]{40,}$/.test(value)||secretLikeDiscoveryInput(value);
const credentialKey=key=>/^(?:api[-_.]?key|access[-_.]?token|refresh[-_.]?token|id[-_.]?token|token|auth(?:orization)?|password|passwd|secret|signature|sig|session(?:[-_.]?id)?|x[-_.]amz[-_.](?:credential|signature|security[-_.]token))$/i.test(key);
const fail=code=>{throw Object.assign(Error('Public research URL refused: '+code),{code});};

export function admitPublicResearchUrl(raw,{maxLength=2048,maxQueryParams=16}={}){
 if(typeof raw!=='string'||!raw||raw.length>maxLength||/[\u0000-\u0020\u007f\\]/.test(raw)||secretLikeDiscoveryInput(raw))fail('PUBLIC_URL');
 let u;try{u=new URL(raw);}catch{fail('PUBLIC_URL');}
 const host=u.hostname.toLowerCase();
 if(u.protocol!=='https:'||u.username||u.password||u.port||!host||host.length>253||host.startsWith('[')||ipv4(host)||!host.includes('.')||host.endsWith('.')||blockedHost(host))fail('PUBLIC_URL');
 if(!host.split('.').every(x=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x)))fail('PUBLIC_URL');
 let decodedPath;try{decodedPath=decodeURIComponent(u.pathname);}catch{fail('PUBLIC_URL');}
 if(secretLikeDiscoveryInput(decodedPath)||u.searchParams.size>maxQueryParams)fail('PUBLIC_URL');
 for(const [key,value] of u.searchParams){
  if(!/^[A-Za-z0-9._~-]{1,80}$/.test(key)||credentialKey(key)||suspiciousQuery(value))fail('PUBLIC_URL');
 }
 u.hash='';
 return u.href;
}
