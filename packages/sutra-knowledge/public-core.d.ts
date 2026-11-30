/** SUTRA Core v1: deterministic computation over caller-supplied data only. */
export type JsonValue = null | boolean | number | string | readonly JsonValue[] | {readonly [key: string]: JsonValue};
export type JsonObject = {readonly [key: string]: JsonValue};
export type Digest = `sha256:${string}`;
export type Authority = 'NONE';
export type CapabilityFamily = 'Understand' | 'Challenge' | 'Acquire' | 'Compute' | 'Revise' | 'Replay';
export interface PortableInvestigation {
 readonly profile:'sutra-portable-investigation/v2';
 readonly domain:string; readonly title:string; readonly versionText:string;
 readonly versionDigest:Digest; readonly qualification:string;
 readonly sourceManifest?:readonly JsonValue[]; readonly change?:string;
}
export interface CoreInputs {
 triage_reviewed:{contractText:string;contractPin:Digest;batchText:string};
 challenge_claim:{artifact:PortableInvestigation;maxScenarios?:number};
 plan_observations:{frontierText:string};
 evaluate_graph:{graphText:string};
 preview_revision:{parent:PortableInvestigation;child:PortableInvestigation};
 fork_investigation:{artifact:PortableInvestigation};
 replay_investigation:{artifact:PortableInvestigation};
 replay_graph:{graphText:string;reportText:string};
}
export type CoreOperation=keyof CoreInputs;
export type CoreRequest<K extends CoreOperation=CoreOperation> = {[P in K]:{readonly profile:'sutra-core/v1';readonly operation:P;readonly input:CoreInputs[P]}}[K];
export type Dimension=readonly [number,number,number];
export type QuantityOutcome=
 | {readonly status:'assumption_declared'|'computed';readonly value:string;readonly dimension:Dimension}
 | {readonly status:'constraint_satisfied'|'constraint_refuted';readonly comparison:'eq'|'le'|'lt'|'ge'|'gt'}
 | {readonly status:'blocked'|'incompatible'|'indeterminate';readonly reason:string};
export interface ExactReceipt {
 readonly id:string; readonly nodeDigest:Digest; readonly receiptDigest:Digest;
 readonly dependencies:readonly {readonly id:string;readonly receiptDigest:Digest}[];
 readonly outcome:QuantityOutcome;
}
export interface GraphResult {
 readonly report:{readonly schemaVersion:1;readonly kernel:'sutra-exact-quantity/0.1.0';readonly graphDigest:Digest;readonly receipts:readonly ExactReceipt[]};
 readonly reportText:string;
 readonly stats:{readonly executed:readonly string[];readonly reused:readonly string[];readonly removed:readonly string[]};
}
export interface FrontierResult {
 readonly version:1;readonly decisionId:string;readonly costUnit:string;
 readonly worlds:readonly {readonly id:string;readonly decision:string;readonly graphDigest:Digest;readonly receiptDigest:Digest}[];
 readonly status:'unresolved_worlds'|'invariant_decision'|'conditional_observation_plan'|'insufficient_observations';
 readonly plan:JsonObject|null;readonly statesEvaluated:number;
 readonly unresolved?:readonly string[];readonly witness?:readonly string[]|null;readonly qualification:string;
}
export interface CoreOutputs {
 triage_reviewed:JsonObject & {readonly version:'sutra-reviewed-semantic-triage/v1';readonly decisionAuthority:Authority};
 challenge_claim:JsonObject & {readonly profile:'sutra-portable-challenge/v1';readonly decisionAuthority:Authority};
 plan_observations:FrontierResult;
 evaluate_graph:GraphResult;
 preview_revision:JsonObject & {readonly profile:'sutra-portable-revision-preview/v1';readonly parentDigest:Digest;readonly childDigest:Digest;readonly decisionAuthority:Authority};
 fork_investigation:{readonly profile:'sutra-portable-fork/v1';readonly parentDigest:Digest;readonly childDigest:Digest;readonly artifact:PortableInvestigation;readonly decisionAuthority:Authority};
 replay_investigation:JsonObject & {readonly profile:'sutra-portable-replay/v1';readonly decisionAuthority:Authority};
 replay_graph:boolean;
}
export type CoreCompleted<K extends CoreOperation=CoreOperation> = {[P in K]:{readonly profile:'sutra-core-result/v1';readonly status:'completed';readonly operation:P;readonly result:CoreOutputs[P];readonly authority:Authority}}[K];
export interface CoreRefused {
 readonly profile:'sutra-core-result/v1';readonly status:'refused';readonly operation:CoreOperation|null;
 readonly code:'REQUEST_LIMIT'|'REQUEST_SCHEMA'|'REQUEST_JSON'|'INPUT_SCHEMA'|'KERNEL_REFUSED';readonly authority:Authority;
}
export type CoreResponse=CoreCompleted|CoreRefused;
export interface CoreDescriptor {
 readonly family:CapabilityFamily;readonly input:JsonObject;readonly outputSchema:JsonObject;readonly output:string;
 readonly scope:string;readonly execution:'deterministic-local';readonly authority:Authority;
}
export const coreContract:Readonly<{
 profile:'sutra-core/v1';version:1;entry:'./knowledge-runtime.js';function:'executeCore';
 request:Readonly<{encoding:'JSON text';maxBytes:number;maxDepth:number;schema:JsonObject}>;
 operations:Readonly<Record<CoreOperation,CoreDescriptor>>;
 response:Readonly<{profile:'sutra-core-result/v1';success:'completed';failure:'refused';authority:Authority;schema:JsonObject}>;
 qualification:string;
}>;
/** A completed response can still represent unresolved work or false replay. */
export function executeCore(requestText:string):Promise<CoreResponse>;
