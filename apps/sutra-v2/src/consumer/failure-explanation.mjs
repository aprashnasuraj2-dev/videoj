// Fixed visitor-facing guidance. Never render provider prose, URLs, credentials,
// response bodies or arbitrary exception messages as instructions.
const messages=Object.freeze({
 PUBLIC_ROUTE_UNAVAILABLE:'Public AI is unavailable. Choose Your account or Local tools.',
 COMPARISON_ROUTE_NOT_FIXED:'Both searches need the same provider and model. Try a regular Public AI task, or choose one model in your own account.',
 PUBLIC_ROUTE_PIN_MISMATCH:'The provider or model changed after your review. Check availability and start the comparison again.',
 PUBLISHER_ROUTE_MISMATCH:'Public AI could not use the same provider and model for both searches. Check availability and try again.',
 CATALOG_REFRESH_REQUIRED:'Discover models again before suggesting or approving a fresh routing pool.',
 NO_ELIGIBLE_MODEL:'No approved model fits the current price, availability and local limits. Review the model pool or reconnect a refused account.',
 MODEL_POOL_CONFIG:'Choose one to eight compatible models from a current catalog. Conflicting, unsupported and automatic aliases are excluded.',
 MODEL_POOL_LIMIT:'The approved pool already contains eight models. Review and replace the pool before adding another model.',
 MODEL_OUTPUT_LIMIT:'The selected model advertises a smaller output limit. Reduce the requested output tokens or select another model.',
 KEY_REQUIRED:'Connect your own provider account before using Your account.',
 AUTHENTICATION:'The provider rejected authentication. Check the selected account at the provider before reconnecting.',
 FORBIDDEN:'The provider refused access. Check account permissions and the selected model.',
 PAYMENT_REQUIRED:'The provider requires payment or credits. Review account billing before approving another request.',
 QUOTA:'The provider rejected the request because of a rate or quota limit. Check the provider quota or retry after its stated wait period.',
 MODEL_OR_ENDPOINT_NOT_FOUND:'The selected model or endpoint was not found. Rediscover the account catalog and select an exact available model.',
 UNAVAILABLE:'The provider service did not complete the request. Check availability before starting another task.',
 TRANSPORT:'The connection failed or violated its endpoint boundary. Check the provider and browser connectivity.',
 REQUEST_REJECTED:'The provider rejected the request. Check the selected model and its supported capabilities.',
 ROUTE_APPROVAL_DENIED:'The proposed route was not approved. No additional route will be selected without approval.',
 PEER_INVOCATION_REQUIRED:'The selected external agent did not complete the required invocation. Inspect its publication and approvals before retrying.',
 WORKSPACE_TOOL_REQUIRED:'The expected public workspace read was not completed by the model.',
 MCP_INVOCATION_REQUIRED:'The selected public MCP read did not complete. Check the endpoint and approved tool profile.',
 MCP_REQUIRES_GENERAL_TASK:'Use a general task for the selected public MCP read.',
 STUDIO_SELECTION_STALE:'Revalidate and select the edited local network, or explicitly restore the published default.',
 STUDIO_RUN_COMBINATION:'Local composed execution requires Your keys and supports at most one inspected external leaf and cannot combine with site tools, MCP or comparison review. Remove those selections or restore the published default.',
 STUDIO_PEER_PROFILE:'Select exactly one inspected external leaf agent with no declared tools or remove external specialists for this local team.',
 STUDIO_ROUTE_COMBINATION:'Use Manual routing with no role overrides or fallback for the selected local team. All roles use the approved default model.',
 STUDIO_CONTRIBUTION_REQUIRED:'The selected local team did not complete every configured role. Try again or choose a smaller team.',
 CANCELLED:'The task was cancelled.'
});
export function failureExplanation(error,mode){
 const candidate=typeof error?.code==='string'?error.code:typeof error?.message==='string'?error.message:'';
 const providerCode=candidate.startsWith('PROVIDER_')?candidate.slice(9):'';
 const knownProviderCodes=['AUTHENTICATION','FORBIDDEN','PAYMENT_REQUIRED','QUOTA','MODEL_OR_ENDPOINT_NOT_FOUND','UNAVAILABLE','TRANSPORT','REQUEST_REJECTED','CANCELLED'];
 const code=Object.hasOwn(messages,candidate)||knownProviderCodes.includes(providerCode)?candidate:'RUN_FAILED';
 const message=(knownProviderCodes.includes(providerCode)?messages[providerCode]:messages[code])??(mode==='public'?'Public AI could not finish. Try your own account or use local tools.':'Check your connection and try again, or switch to Local tools.');
 return Object.freeze({code,message});
}
