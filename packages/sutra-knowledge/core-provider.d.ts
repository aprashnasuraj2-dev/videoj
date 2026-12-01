/** Optional data-only observation discovery; does not confer admission or execution authority. */
export type CoreProviderDigest = `sha256:${string}`;
export interface CoreProviderContact {
 readonly origin: string; readonly kind: 'knowledge_link'; readonly purpose: string;
 readonly disclosure: readonly string[]; readonly resource: string;
 readonly preview: Readonly<Record<string,string>>;
 readonly scopeOptions: readonly ['once'];
}
export interface CoreObservationDescriptor {
 readonly id: string; readonly url: string; readonly digest: CoreProviderDigest; readonly scope: string;
}
export interface CoreProviderDescription {
 readonly origin: string; readonly manifestUrl: string;
 readonly manifestDigest: CoreProviderDigest; readonly contractDigest: CoreProviderDigest;
 readonly profile: 'sutra-core/v1'; readonly permission: 'NONE'; readonly execution: 'caller-local';
 readonly observations: readonly CoreObservationDescriptor[]; readonly qualification: string;
}
export interface CoreObservationInput {
 readonly id: string; readonly kind: 'input'; readonly value: string;
 readonly dimension: readonly [number,number,number]; readonly basis: string;
}
export interface CoreObservationReceipt {
 readonly profile: 'sutra-core-observation-receipt/v1'; readonly origin: string;
 readonly manifestDigest: CoreProviderDigest; readonly contractDigest: CoreProviderDigest;
 readonly observationId: string; readonly scope: string; readonly resource: string;
 readonly resourceDigest: CoreProviderDigest; readonly bytes: number; readonly capsuleText: string;
 readonly inputs: readonly CoreObservationInput[]; readonly authority: 'NONE'; readonly qualification: string;
}
export interface CoreProviderSession {
 readonly description: CoreProviderDescription;
 readObservation(id:string,expectedScope:string,options?:{signal?:AbortSignal}):Promise<CoreObservationReceipt>;
 revoke():void;
}
export interface CoreProviderOptions {
 manifestUrl:string;
 decide:(contact:CoreProviderContact)=>'allow'|'deny'|Promise<'allow'|'deny'>;
 /** Trusted caller-supplied transport for embedding/testing only; not a sandbox. */
 fetchImpl?:typeof fetch;
 signal?:AbortSignal;
 /** Integer from 1 through 5000; default 5000. */
 timeoutMs?:number;
}
/** Separate one-use approval per exact GET. Receipt data must be separately reviewed. */
export function inspectCoreProvider(options:CoreProviderOptions):Promise<CoreProviderSession>;
