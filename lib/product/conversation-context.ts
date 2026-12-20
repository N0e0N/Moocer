import type { Project } from "../types";
import { artifactManifest } from "./artifacts";
import type { ArtifactCard,ArtifactReference } from "./cards";
export function artifactCards(project:Project):ArtifactCard[]{
  return artifactManifest(project).artifacts.filter(a=>a.status!=="empty").map(a=>({artifact:a.id,title:a.title,status:a.status,revision:a.revision,
    detail:a.id==="analysis"?`${project.slides.length} 页 · ${project.voicePlan?.sections.length||0} 个章节`:a.id==="preview"?`${project.slides.filter(s=>s.narration).length}/${project.slides.length} 页口播 · ${project.slides.filter(s=>s.audioUrl).length} 页配音`:`${project.videoVersions?.length||0} 个成片版本`,
    ...(a.id==="preview"&&project.workspace?.artifact==="preview"?{page:project.workspace.page}:{}),
    ...(a.id==="final"?{videoVersionId:project.workspace?.artifact==="final"?project.workspace.videoVersionId:project.videoVersions?.[0]?.id}:{}),
    proposalId:a.id==="analysis"?project.pendingAgentPlan?.id||(project.pendingOperation?.kind==="settings"?project.pendingOperation.id:undefined):a.id==="preview"?project.pendingRevision?.id||(project.pendingOperation?.job?.kind==="audio"?project.pendingOperation.id:undefined):project.pendingOperation?.job?.kind==="video"?project.pendingOperation.id:undefined}));
}
export function conversationContext(project:Project,reference?:ArtifactReference){
  if(reference?.page&&!project.slides.some(s=>s.page===reference.page))throw new Error("引用的产物页面不存在。");
  if(reference?.videoVersionId&&(reference.artifact!=="final"||!project.videoVersions?.some(v=>v.id===reference.videoVersionId)))throw new Error("引用的成片版本不存在。");
  const cards=artifactCards(project),current=cards.find(c=>c.artifact===reference?.artifact);
  return {artifacts:cards,reference:reference?{...reference,currentRevision:current?.revision,outdated:!!reference.revision&&reference.revision!==current?.revision}:undefined,workspace:project.workspace,pending:{plan:project.pendingAgentPlan?.id,revision:project.pendingRevision?.id,operation:project.pendingOperation?.id},rules:"三个阶段始终存在；卡片引用只说明讨论目标，不自动授权修改整门课程。旧版本引用须先读取最新产物；内容改动与媒体任务仍需确认。"};
}

/** Conversation results contain only newly created or changed, existing artifacts. */
export function changedArtifactCards(before:ArtifactCard[],after:ArtifactCard[]):ArtifactCard[]{
  return after.filter(card=>card.status!=="empty"&&!before.some(old=>old.artifact===card.artifact&&old.revision===card.revision));
}
