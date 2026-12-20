import type { AgentConfiguration, ArtifactWorkspace, PendingOperation } from "./product/schemas";
export type Slide = { page:number; title:string; text:string; type:"static"|"transition"|"motion"; narration?:string; audioPrompt?:string; voiceoverId?:number; teachingTask?:string; learningOutcome?:string; recordingDirection?:string; plannedDurationSeconds?:number; audioUrl?:string; audioPath?:string; durationSeconds?:number; audioSource?:"ai"|"recording"; aiAudioUrl?:string; aiAudioPath?:string; aiDurationSeconds?:number; aiNormalized?:boolean; recordingAudioUrl?:string; recordingAudioPath?:string; recordingOriginalPath?:string; recordingDurationSeconds?:number; recordingDenoised?:boolean; recordingNormalized?:boolean; audioOutdated?:boolean; narrationContextHash?:string };
export type MediaAsset = { path:string; kind:"image"|"gif"|"video"|"audio"|"svg"|"unknown"; duration_seconds?:number; width?:number; height?:number; autoplay?:boolean; loop?:boolean; muted?:boolean; controls?:boolean; missing?:boolean };
export type PageAnimation = { kind:"css-animation"|"css-transition"|"canvas"|"scripted"|"data-motion"; detail:string };
export type MediaPage = { page:number; title:string; type:Slide["type"];visible_text:string;text_blocks:string[];html_excerpt:string;assets:MediaAsset[];animations:PageAnimation[];has_canvas:boolean;has_interaction:boolean;watch_seconds:number };
export type MediaManifest = { version:number;source:string;generated_at:string;pages:MediaPage[];transition_pages:number[] };
export type VoiceScriptPage = { page:number;title:string;teachingTask:string;audio_prompt:string };
export type VoiceScript = { doubao_role_setting:string;pages:VoiceScriptPage[];generation_batches:Array<{batch:number;range:string;batch_timeline:string}>;timeline:Array<{type:"voice";page:number;audio_prompt:string}> };
export type PlaybackPlan = { events:Array<{type:"page_flip"|"visual_hold";page:number;planned_at_seconds?:number;seconds?:number}> };
export type VoicePlan = {
  courseSummary?:string;
  courseThesis:string;
  manuscript?:string;
  sections:Array<{title:string;startPage:number;endPage:number;purpose:string;keyPoints?:string[];connectionToNext?:string;targetMinutes:number}>;
  keyPages?:Array<{page:number;title:string;reason:string}>;
  pages:Array<{page:number;teachingTask:"导入"|"提出问题"|"展示案例"|"解释机制"|"比较"|"总结"|"转场";learningOutcome:string;visualFocus:string;continuity:string;targetChars:number}>;
};
export type CourseDesignVoice = { role:string; speakerId?:string; speechRate:number; pitchRate:number; loudnessRate:number };
export type CourseDesign = { voice:CourseDesignVoice; style:string; preview:Record<string,string>; updatedAt:string };
export type CourseIntentions = { global:string[]; chapters:Record<string,string[]>; pages:Record<string,string[]> };
export type VideoBatchFile = { id:string; url:string; path?:string; batch:number; startPage:number; endPage:number; durationSeconds:number };
export type VideoVersion = { id:string; createdAt:string; startPage:number; endPage:number; durationSeconds:number; batchSize:number; concurrency:number; batches:VideoBatchFile[]; url?:string; path?:string; version?:number; analysisStateId?:string; previewStateId?:string; artifactSourceHash?:string };
export type CourseStateStage="解析与规划"|"慕课预览"|"成片";
export type CourseState = { id:string; title:string; stage:CourseStateStage; scope:string; description:string; createdAt:string; status:"complete"|"pending"|"processing"; affectedPages:number[]; model?:string; videoVersionId?:string; version?:number; parentStateId?:string; analysisStateId?:string; previewStateId?:string; snapshotFile?:string };
export type RevisionPage = { page:number; teachingTask:VoicePlan["pages"][number]["teachingTask"]; learningOutcome:string; visualFocus:string; continuity:string; recordingDirection:string; plannedDurationSeconds:number; narration:string|null };
export type PendingRevision = { id:string; stage:Exclude<CourseStateStage,"成片">; scope:string; instruction:string; summary:string; approach?:string; affectedPages:number[]; pages:RevisionPage[]; model:string; createdAt:string; baseFingerprint?:string };
export type Project = { schemaVersion?:2; agentConfig?:AgentConfiguration; workspace?:ArtifactWorkspace; pendingOperation?:PendingOperation; id:string; title:string; sourceType:string; sourcePath:string; sourceFile?:string; outlinePath:string; status:string; audience:string; targetMinutes:number; style:string; createdAt:string; slides:Slide[]; intentions?:CourseIntentions; mediaManifest?:MediaManifest; voicePlan?:VoicePlan; voiceScript?:VoiceScript; playbackPlan?:PlaybackPlan; design?:CourseDesign; videoUrl?:string; videoPath?:string; videoVersions?:VideoVersion[]; courseStates?:CourseState[]; pendingRevision?:PendingRevision; pendingAgentPlan?:PendingAgentPlan; error?:string };

export type PendingAgentPlan = { id:string; summary:string; instruction:string; plan:VoicePlan; baseFingerprint:string; createdAt:string; provider:string };
