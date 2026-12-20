import path from "node:path";
import fs from "node:fs/promises";
import { synthesize } from "./media";
import { extractSpokenText } from "./voice-text";
import { projectDir,saveProject } from "./store";
import { writeAudioProgress } from "./audio-progress";
import type { Project } from "./types";

export async function generateProjectAudio(project:Project,pageNumbers:number[],force=true,signal?:AbortSignal){
  const requested=new Set(pageNumbers),targets=project.slides.filter(slide=>requested.has(slide.page)&&slide.narration?.trim()&&(force||!slide.aiAudioUrl||!slide.aiAudioPath||slide.audioOutdated));
  if(!targets.length)return project;
  const directory=await projectDir(project.id),audioDirectory=path.join(directory,"audio");
  await fs.mkdir(audioDirectory,{recursive:true});
  await writeAudioProgress(directory,{status:"running",phase:"audio",label:"正在自动更新语音",percent:2,completedPages:0,totalPages:targets.length});
  try{
    for(const [index,slide] of targets.entries()){
      signal?.throwIfAborted();
      await writeAudioProgress(directory,{status:"running",phase:"audio",label:`正在自动更新第 ${slide.page} 页语音`,percent:Math.round(index/targets.length*100),completedPages:index,totalPages:targets.length,currentPage:slide.page});
      const fileName=`page-${String(slide.page).padStart(2,"0")}.mp3`,output=path.join(audioDirectory,fileName),prompt=slide.audioPrompt||project.voiceScript?.pages.find(item=>item.page===slide.page)?.audio_prompt||slide.narration!;
      const text=extractSpokenText(prompt);if(!text)throw new Error(`第 ${slide.page} 页没有可生成语音的口播文本。`);
      const duration=await synthesize(text,output,undefined,project.design?.voice),url=`/api/files/${project.id}/audio/${fileName}?v=${Date.now()}`;
      Object.assign(slide,{aiAudioPath:output,aiAudioUrl:url,aiDurationSeconds:duration,aiNormalized:true,audioPath:output,audioUrl:url,durationSeconds:duration,audioSource:"ai" as const,audioOutdated:false});
      await saveProject(project);
    }
    project.status=project.slides.every(slide=>!slide.narration||slide.audioUrl)&&project.slides.every(slide=>slide.narration)?"voiced":"audio-partial";
    await saveProject(project);await writeAudioProgress(directory,{status:"complete",phase:"complete",label:`已自动更新 ${targets.length} 页语音`,percent:100,completedPages:targets.length,totalPages:targets.length});
    return project;
  }catch(error){await writeAudioProgress(directory,{status:"error",phase:"error",label:"自动更新语音失败",percent:0,completedPages:0,totalPages:targets.length,error:error instanceof Error?error.message:"语音生成失败"});throw error}
}
