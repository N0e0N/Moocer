import type { ArtifactId } from "./schemas";
/** Serializable references only; content stays in the canonical artifact store. */
export type ArtifactCard={artifact:ArtifactId;title:string;status:string;revision:string;detail:string;page?:number;videoVersionId?:string;proposalId?:string};
export type ArtifactReference={artifact:ArtifactId;page?:number;videoVersionId?:string;revision?:string};
