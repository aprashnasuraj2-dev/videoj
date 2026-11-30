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
 compile_reviewed_pathway:{pathway:'structured_table'|'template_rule'|'user_expression'|'document_extract'|'model_proposal';payloadText:string;payloadPin:Digest};
 explain_investigation:{versionText:string;versionPin:Digest};
 plan_clarifications:{versionText:string;versionPin:Digest;maxScenarios?:number;maxQuestions?:number};
 plan_source_economics:{caseText:string;casePin:Digest;eventText:string;economicText:string;economicPin:Digest};
 plan_robust_acquisition:{versionText:string;versionPin:Digest;gridText:string;gridPin:Digest;policyText:string;policyPin:Digest};
 compare_scoped_quantities:{comparisonText:string};
 export_evidence_revision:{versionText:string;versionPin:Digest;planText:string;planPin:Digest};
 open_evidence_revision:{bundleText:string;snapshotPin:Digest;parentPin:Digest;planPin:Digest;childPin:Digest};
 create_proof_capsule:{eventText:string};
 verify_proof_capsule:{capsuleText:string;expectedDigest:Digest};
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
 compile_reviewed_pathway:JsonObject & {readonly contractPin:Digest;readonly proposalDigest:Digest;readonly decisionAuthority:Authority};
 explain_investigation:JsonObject & {readonly versionDigest:Digest;readonly decisionAuthority:Authority};
 plan_clarifications:JsonObject & {readonly versionDigest:Digest;readonly decisionAuthority:Authority};
 plan_source_economics:JsonObject & {readonly version:'sutra-source-economics/v1'};
 plan_robust_acquisition:JsonObject & {readonly decisionAuthority:Authority};
 compare_scoped_quantities:JsonObject & {readonly graphText:string;readonly reportText:string};
 export_evidence_revision:JsonObject & {readonly bundleText:string|null;readonly snapshotPin:Digest|null;readonly portable:boolean};
 open_evidence_revision:JsonObject;
 create_proof_capsule:{readonly format:'sutra-proof-capsule/v1';readonly capsuleText:string;readonly expectedDigest:Digest;readonly payloadDigest:Digest;readonly historyDigest:Digest};
 verify_proof_capsule:JsonObject & {readonly status:'VERIFIED'|'REFUSED'};
}
export type CoreCompleted<K extends CoreOperation=CoreOperation> = {[P in K]:{readonly profile:'sutra-core-result/v1';readonly status:'completed';readonly operation:P;readonly result:CoreOutputs[P];readonly authority:Authority}}[K];
export interface CoreRefused {
 readonly profile:'sutra-core-result/v1';readonly status:'refused';readonly operation:CoreOperation|null;
 readonly code:'REQUEST_LIMIT'|'REQUEST_SCHEMA'|'REQUEST_JSON'|'INPUT_SCHEMA'|'KERNEL_REFUSED';readonly authority:Authority;
}
export type CoreResponse=CoreCompleted|CoreRefused;
export interface CoreDescriptor {
 readonly id:CoreOperation;readonly permission:Authority;readonly provenance:string;readonly compatibility:string;readonly limits:JsonObject;
 readonly family:CapabilityFamily;readonly input:JsonObject;readonly outputSchema:JsonObject;readonly output:string;
 readonly scope:string;readonly execution:'deterministic-local';readonly authority:Authority;
}
export const coreContract:Readonly<{
 profile:'sutra-core/v1';version:1;entry:'./knowledge-runtime.js';function:'executeCore';
 transport:JsonObject;
 request:Readonly<{encoding:'JSON text';maxBytes:number;maxDepth:number;schema:JsonObject}>;
 operations:Readonly<Record<CoreOperation,CoreDescriptor>>;
 response:Readonly<{profile:'sutra-core-result/v1';success:'completed';failure:'refused';authority:Authority;schema:JsonObject}>;
 qualification:string;
}>;
/** A completed response can still represent unresolved work or false replay. */
export function executeCore(requestText:string):Promise<CoreResponse>;

/** Exact-byte v2 capsule; v1 debugger operation remains compatible. */
export const COMPUTATIONAL_CAPSULE_FORMAT:'sutra-proof-capsule/v2';
export interface ComputationalCapsule {readonly capsuleText:string;readonly expectedDigest:Digest;readonly payloadDigest:Digest}
export type CapsuleVerification =
 | {readonly status:'REFUSED';readonly reason:string}
 | {readonly status:'VERIFIED';readonly capsuleDigest:Digest;readonly payloadDigest:Digest;readonly parentDigest:Digest|null;readonly rootText:string;readonly changes:readonly string[];readonly state:JsonObject;readonly requiredCapability:'sutra-core/v1';readonly disclosure:JsonObject;readonly qualification:string};
export interface ComputationalRevisionPreview {readonly parentDigest:Digest;readonly child:ComputationalCapsule;readonly impact:JsonObject;readonly before:JsonObject;readonly after:JsonObject;readonly decisionAuthority:Authority}
export function createComputationalCapsule(rootText:string):Promise<ComputationalCapsule>;
export function verifyComputationalCapsule(capsuleText:string,expectedDigest:Digest):Promise<CapsuleVerification>;
export function previewComputationalRevision(parentText:string,parentPin:Digest,changeText:string):Promise<ComputationalRevisionPreview>;
export function createComputationalRevisionHost(config:{decide:(preview:ComputationalRevisionPreview)=>'allow'|'deny'|Promise<'allow'|'deny'>;currentPin:()=>Digest|null}):Readonly<{
 preview(text:string,pin:Digest,change:string):Promise<ComputationalRevisionPreview>;
 approve(preview:ComputationalRevisionPreview):Promise<object|null>;
 apply(token:object):ComputationalCapsule;
 revoke():void;
}>;
