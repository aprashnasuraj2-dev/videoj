// Fixed visitor-facing guidance. Never render provider prose, URLs, credentials,
// response bodies or arbitrary exception messages as instructions.
const messages=Object.freeze({
 PUBLIC_ROUTE_UNAVAILABLE:'Developer-provided AI is unavailable. Choose Your keys or Local tools.',
 COMPARISON_ROUTE_NOT_FIXED:'Developer-provided AI is available for ordinary tasks, but this controlled comparison has no fixed physical provider/model yet. Retry after the comparison route is qualified, or use a manually fixed BYOK route.',
 COMPARISON_ROUTE_COOLDOWN:'The fixed physical comparison route is temporarily cooling down. Developer-provided AI may still have another route, but the experiment will not switch providers. Retry the comparison later or use a fixed BYOK route.',
 PUBLIC_ROUTE_PIN_MISMATCH:'The developer-provided AI route changed after review. Refresh route status and start a new comparison; no fallback route will be used.',
 PUBLISHER_ROUTE_MISMATCH:'The publisher rejected the fixed comparison route. Refresh Developer-provided AI status and retry only after the exact physical route is available.',
 CATALOG_REFRESH_REQUIRED:'Discover models again before suggesting or approving a fresh routing pool.',
 NO_ELIGIBLE_MODEL:'No approved model fits the current price, availability and local limits. Review the model pool or reconnect a refused account.',
 MODEL_POOL_CONFIG:'Choose one to eight compatible models from a current catalog. Conflicting, unsupported and automatic aliases are excluded.',
 MODEL_POOL_LIMIT:'The approved pool already contains eight models. Review and replace the pool before adding another model.',
 MODEL_OUTPUT_LIMIT:'The selected model advertises a smaller output limit. Reduce the requested output tokens or select another model.',
 KEY_REQUIRED:'Connect your own provider account before starting a BYOK task.',
 AUTHENTICATION:'The provider rejected authentication. Check the selected account at the provider before reconnecting.',
 FORBIDDEN:'The provider refused access. Check account permissions and the selected model.',
 PAYMENT_REQUIRED:'The provider requires payment or credits. Review account billing before approving another request.',
 QUOTA:'The provider rejected the request because of a rate or quota limit. Check the provider quota or retry after its stated wait period.',
 MODEL_OR_ENDPOINT_NOT_FOUND:'The selected model or endpoint was not found. Rediscover the account catalog and select an exact available model.',
 UNAVAILABLE:'The provider service did not complete the request. Check availability before starting another task.',
 TTFT_TIMEOUT:'The selected provider opened a stream but did not deliver the first response event within SUTRA’s bounded first-token deadline. Retry later or choose another approved route.',
 IDLE_TIMEOUT:'The selected provider began responding but then stopped producing stream events within SUTRA’s inactivity deadline. No partial answer was accepted.',
 TOTAL_TIMEOUT:'The selected provider did not complete within SUTRA’s total request deadline. No completed answer was accepted.',
 RECOMMENDATION_INCOMPLETE:'The analyst and critic finished, but the final recommendation did not pass the output check. No unverified recommendation was shown.',
 ANALYST_OUTPUT_LIMIT:'The analyst could not finish its handoff within the output limit. The collaboration is incomplete.',
 CRITIC_OUTPUT_LIMIT:'The critic could not finish its review within the output limit. The collaboration is incomplete.',
 MAX_TOKENS:'The provider reached the bounded output limit before establishing a complete answer. Reduce the task scope or use an approved route with a suitable output limit.',
 CONTENT_FILTER:'The provider terminated the response through its content filter. No completed answer was accepted.',
 INCOMPLETE_STREAM:'The response stream ended without a valid completion signal. No partial answer was accepted.',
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
 STUDIO_CONTRIBUTION_REQUIRED:'The selected local team did not complete every configured role. No completed collaborative answer is claimed.',
 CANCELLED:'The task was cancelled.'
});
export function failureExplanation(error,mode){
 const candidate=typeof error?.code==='string'?error.code:typeof error?.message==='string'?error.message:'';
 const providerCode=candidate.startsWith('PROVIDER_')?candidate.slice(9):'';
 const knownProviderCodes=['AUTHENTICATION','FORBIDDEN','PAYMENT_REQUIRED','QUOTA','MODEL_OR_ENDPOINT_NOT_FOUND','UNAVAILABLE','TRANSPORT','REQUEST_REJECTED','MAX_TOKENS','CANCELLED'];
 const code=Object.hasOwn(messages,candidate)||knownProviderCodes.includes(providerCode)?candidate:'RUN_FAILED';
 const message=(knownProviderCodes.includes(providerCode)?messages[providerCode]:messages[code])??(mode==='public'?'Developer-provided AI could not complete the request. Choose Your keys or Local tools.':'The selected route did not complete. Check the connection or explicitly choose No provider.');
 return Object.freeze({code,message});
}
