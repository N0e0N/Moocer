import fs from "node:fs/promises";
import path from "node:path";
import type { CourseState,CourseStateStage,Project } from "./types";

export function stageStates(project:Project,stage:CourseStateStage){
  return (project.courseStates||[]).filter(state=>state.stage===stage).sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
}

export function nextStageVersion(project:Project,stage:CourseStateStage){
  return Math.max(0,...stageStates(project,stage).map(state=>state.version||0))+1;
}

export function latestStageState(project:Project,stage:CourseStateStage){
  return stageStates(project,stage).at(-1);
}

const portablePath=(value:string|undefined)=>value&&path.isAbsolute(value)?path.relative(process.cwd(),value).replaceAll("\\","/"):value;

export async function saveCourseVersionSnapshot(project:Project,state:CourseState){
  const relative=path.join("generation-input","course-versions",`${state.id}.json`),file=path.join(path.dirname(project.outlinePath),relative);
  await fs.mkdir(path.dirname(file),{recursive:true});
  const slides=project.slides.map(slide=>({...slide,audioPath:portablePath(slide.audioPath),aiAudioPath:portablePath(slide.aiAudioPath),recordingAudioPath:portablePath(slide.recordingAudioPath),recordingOriginalPath:portablePath(slide.recordingOriginalPath)}));
  await fs.writeFile(file,`${JSON.stringify({status:project.status,voicePlan:project.voicePlan,voiceScript:project.voiceScript,playbackPlan:project.playbackPlan,slides},null,2)}\n`,"utf8");
  state.snapshotFile=relative.replaceAll("\\","/");
}
