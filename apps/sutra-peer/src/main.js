import config from '../peer.config.json' with {type:'json'};
const state=document.querySelector('#origin-state');
state.textContent=config.production_status==='public_https_browser_verified'
 ? `Public origin: ${config.production_origin}. Browser interoperability observed with caller ${config.caller_production_origin}; same-owner deployment is not independent adoption.`
 : `Local preview: ${config.preview_origin}. Proposed production: ${config.production_origin}.`;
