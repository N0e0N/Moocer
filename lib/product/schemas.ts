import { z } from "zod";
export const artifactIdSchema=z.enum(["analysis","preview","final"]);
export type ArtifactId=z.infer<typeof artifactIdSchema>;
export const skillConfigSchema=z.object({enabled:z.array(z.string().regex(/^[a-z0-9-]+$/)).max(30),byProvider:z.object({workbuddy:z.array(z.string()).max(30).optional(),codex:z.array(z.string()).max(30).optional(),acp:z.array(z.string()).max(30).optional()}).default({})});
export type AgentConfiguration=z.infer<typeof skillConfigSchema>;
export const workspaceSchema=z.object({artifact:artifactIdSchema,page:z.number().int().positive().optional(),videoVersionId:z.string().max(100).optional(),revision:z.string(),updatedAt:z.string()});
export type ArtifactWorkspace=z.infer<typeof workspaceSchema>;
export const settingsSchema=z.object({title:z.string().trim().min(1).max(200).optional(),audience:z.string().trim().min(1).max(2000).optional(),style:z.string().trim().min(1).max(4000).optional(),targetMinutes:z.number().min(1).max(600).optional(),voice:z.object({role:z.string().min(1).max(4000),speakerId:z.string().max(200).optional(),speechRate:z.number().min(-50).max(100),pitchRate:z.number().min(-50).max(100),loudnessRate:z.number().min(-50).max(100)}).optional()}).refine(value=>Object.keys(value).length>0,"至少填写一个课程设置。");
export const mediaJobSchema=z.discriminatedUnion("kind",[
  z.object({kind:z.literal("audio"),pages:z.array(z.number().int().positive()).min(1).max(500),force:z.boolean().default(false)}),
  z.object({kind:z.literal("video"),startPage:z.number().int().positive(),endPage:z.number().int().positive(),batchSize:z.number().int().min(1).max(12).default(6)})
]);
export type MediaJobRequest=z.infer<typeof mediaJobSchema>;
export type PendingOperation={id:string;kind:"settings"|"media";summary:string;instruction:string;provider:string;baseFingerprint:string;createdAt:string;settings?:z.infer<typeof settingsSchema>;job?:MediaJobRequest};
export type ProductJob={id:string;projectId:string;request:MediaJobRequest;status:"queued"|"running"|"completed"|"failed"|"cancelled";progress:number;label:string;createdAt:string;updatedAt:string;inputHash:string;error?:string;outputVersionId?:string};
export const stageByArtifact={analysis:"解析与规划",preview:"慕课预览",final:"成片"} as const;
