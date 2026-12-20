import crypto from "node:crypto";
import type { Project } from "../types";
import type { ArtifactId } from "./schemas";
export function contentHash(value:unknown):string{
  const stable=(input:unknown):unknown=>Array.isArray(input)?input.map(stable):input&&typeof input==="object"?Object.fromEntries(Object.entries(input).filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,stable(v)])):input;
  return crypto.createHash("sha256").update(JSON.stringify(stable(value))).digest("hex");
}
export function pageContextHash(project:Project,page:number){
  const slide=project.slides.find(s=>s.page===page),plan=project.voicePlan?.pages.find(p=>p.page===page),section=project.voicePlan?.sections.find(s=>page>=s.startPage&&page<=s.endPage);
  return contentHash({title:slide?.title,text:slide?.text,audience:project.audience,style:project.style,plan,section});
}
export function narrationIsOutdated(project:Project,page:number){const slide=project.slides.find(s=>s.page===page);return !!slide?.narration&&!!slide.narrationContextHash&&slide.narrationContextHash!==pageContextHash(project,page);}
export function previewHash(project:Project){return contentHash({design:project.design,plan:project.voicePlan,slides:project.slides.map(s=>({page:s.page,narration:s.narration,audioUrl:s.audioUrl,durationSeconds:s.durationSeconds,plannedDurationSeconds:s.plannedDurationSeconds,audioOutdated:s.audioOutdated}))});}
export function migrateProduct(project:Project){
  if(project.schemaVersion===2)return false;
  for(const slide of project.slides)if(slide.narration&&!slide.narrationContextHash)slide.narrationContextHash=pageContextHash(project,slide.page);
  const hash=previewHash(project);for(const version of project.videoVersions||[])version.artifactSourceHash??=hash;
  project.schemaVersion=2;return true;
}
export function artifactManifest(project:Project){
  const narrated=project.slides.filter(s=>s.narration?.trim()),audio=project.slides.filter(s=>s.audioUrl),staleNarration=project.slides.filter(s=>narrationIsOutdated(project,s.page)).map(s=>s.page),staleAudio=project.slides.filter(s=>s.audioOutdated).map(s=>s.page),hash=previewHash(project);
  const versions=(project.videoVersions||[]).map(v=>({id:v.id,createdAt:v.createdAt,startPage:v.startPage,endPage:v.endPage,durationSeconds:v.durationSeconds,analysisStateId:v.analysisStateId,previewStateId:v.previewStateId,artifactSourceHash:v.artifactSourceHash,outdated:v.artifactSourceHash!==hash,url:v.url,batches:v.batches.map(b=>({id:b.id,batch:b.batch,startPage:b.startPage,endPage:b.endPage,durationSeconds:b.durationSeconds,url:b.url})),archiveUrl:`/api/projects/${project.id}/video/${v.id}/archive`}));
  const nodes=[
    {id:"analysis" as const,title:"教案解析",status:project.voicePlan?"ready":"empty",revision:contentHash({title:project.title,style:project.style,intentions:project.intentions,plan:project.voicePlan,design:project.design,audience:project.audience,targetMinutes:project.targetMinutes}),dependsOn:["source"],summary:{pages:project.slides.length,chapters:project.voicePlan?.sections.length||0},content:{title:project.title,audience:project.audience,style:project.style,targetMinutes:project.targetMinutes,design:project.design,voicePlan:project.voicePlan,intentions:project.intentions},actions:["course_propose_plan","course_propose_settings"]},
    {id:"preview" as const,title:"慕课预览",status:staleNarration.length||staleAudio.length?"outdated":narrated.length===project.slides.length&&audio.length===project.slides.length&&project.slides.length?"ready":narrated.length?"partial":"empty",revision:hash,dependsOn:["analysis"],summary:{pages:project.slides.length,narratedPages:narrated.length,audioPages:audio.length,staleNarration,staleAudio},content:{pages:project.slides.map(s=>({page:s.page,title:s.title,narration:s.narration,audioPrompt:s.audioPrompt,plannedDurationSeconds:s.plannedDurationSeconds,durationSeconds:s.durationSeconds,audioSource:s.audioSource,audioUrl:s.audioUrl,aiAudioUrl:s.aiAudioUrl,recordingAudioUrl:s.recordingAudioUrl,audioOutdated:!!s.audioOutdated,narrationOutdated:narrationIsOutdated(project,s.page)})),voiceScript:project.voiceScript,playbackPlan:project.playbackPlan},actions:["course_pages","course_propose_revision","course_request_job"]},
    {id:"final" as const,title:"成片",status:versions.length?(versions[0].outdated?"outdated":"ready"):"empty",revision:contentHash(versions),dependsOn:["preview"],summary:{versions:versions.length},content:{versions},actions:["course_request_job","course_job_status"]}
  ];
  return {schemaVersion:2,projectId:project.id,history:(project.courseStates||[]).map(({snapshotFile,...state})=>({...state,snapshotAvailable:!!snapshotFile})),source:{type:project.sourceType,file:project.sourceFile,pages:project.slides.length},workspace:project.workspace,artifacts:nodes,pending:{plan:project.pendingAgentPlan?.id,revision:project.pendingRevision?.id,operation:project.pendingOperation?.id}};
}
export function readArtifact(project:Project,id:ArtifactId){return artifactManifest(project).artifacts.find(a=>a.id===id)!;}
