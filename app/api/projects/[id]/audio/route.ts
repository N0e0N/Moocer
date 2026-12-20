import { narrationIsOutdated } from "@/lib/product/artifacts";
import path from "node:path";
import fs from "node:fs/promises";
import { NextResponse } from "next/server";
import { writeAudioProgress } from "@/lib/audio-progress";
import { getProject,projectDir,publicProject,saveProject } from "@/lib/store";
import { refreshSlideVoicePrompt } from "@/lib/product/projections";
import { extractSpokenText } from "@/lib/voice-text";
import { generateProjectAudio } from "@/lib/audio-generation";

export const runtime="nodejs";
export const maxDuration=1800;

type AudioRequest={mode?:"page"|"chapter"|"all";page?:number;sectionIndex?:number;force?:boolean;text?:string};

export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
  let directory="",totalPages=0;
  try{
    const {id}=await params,project=await getProject(id),body=await request.json().catch(()=>({})) as AudioRequest;
    directory=await projectDir(id);
    const narrated=project.slides.filter(slide=>slide.narration?.trim());
    if(!narrated.length)throw new Error("请先生成并审阅口播稿。");
    let targets=body.mode==="page"?narrated.filter(slide=>slide.page===Number(body.page)):narrated;
    if(body.mode==="page"&&body.text?.trim()){
      const slide=targets[0],updated=extractSpokenText(body.text);
      if(!slide||!updated)throw new Error("修改后的台词为空，无法更新音频。");
      slide.narration=updated;
      const voice=refreshSlideVoicePrompt(slide,project.slides.findIndex(item=>item.page===slide.page)+1);
      slide.audioPrompt=voice.audioPrompt;slide.plannedDurationSeconds=voice.plannedDurationSeconds;
      const voicePage=project.voiceScript?.pages.find(item=>item.page===slide.page);if(voicePage)voicePage.audio_prompt=voice.audioPrompt;
      const timeline=project.voiceScript?.timeline.find(item=>item.page===slide.page);if(timeline)timeline.audio_prompt=voice.audioPrompt;
    }
    if(body.mode==="chapter"){
      const section=project.voicePlan?.sections[Number(body.sectionIndex)];
      if(!section)throw new Error("没有找到要配音的章节。");
      targets=narrated.filter(slide=>slide.page>=section.startPage&&slide.page<=section.endPage);
    }
    if(!targets.length)throw new Error("所选范围还没有可配音的口播稿。");
    if(targets.some(slide=>narrationIsOutdated(project,slide.page)))throw new Error("所选页的口播与当前规划不一致，请先修订口播。");
    if(!body.force)targets=targets.filter(slide=>!slide.aiAudioUrl||!slide.aiAudioPath||slide.audioOutdated);
    totalPages=targets.length;
    if(!targets.length)return NextResponse.json(publicProject(project));
    await generateProjectAudio(project,targets.map(slide=>slide.page),!!body.force,request.signal);
    return NextResponse.json(publicProject(project));
  }catch(error){
    if(directory)await writeAudioProgress(directory,{status:"error",phase:"error",label:"MP3 生成中断",percent:0,completedPages:0,totalPages,error:error instanceof Error?error.message:"MP3 生成失败"});
    return NextResponse.json({error:error instanceof Error?error.message:"MP3 生成失败"},{status:500});
  }
}

export async function DELETE(_:Request,{params}:{params:Promise<{id:string}>}){
  try{
    const {id}=await params,project=await getProject(id),directory=await projectDir(id),audioDirectory=path.join(directory,"audio");
    await fs.rm(audioDirectory,{recursive:true,force:true});
    await fs.mkdir(audioDirectory,{recursive:true});
    project.slides=project.slides.map(slide=>({
      ...slide,
      audioUrl:undefined,
      audioPath:undefined,
      durationSeconds:undefined,
      audioSource:undefined,
      aiAudioUrl:undefined,
      aiAudioPath:undefined,
      aiDurationSeconds:undefined,
      aiNormalized:undefined,
      recordingAudioUrl:undefined,
      recordingAudioPath:undefined,
      recordingOriginalPath:undefined,
      recordingDurationSeconds:undefined,
      recordingDenoised:undefined,
      recordingNormalized:undefined,
      audioOutdated:false,
    }));
    project.status=project.slides.every(slide=>slide.narration)?"scripted":"script-partial";
    await saveProject(project);
    await writeAudioProgress(directory,{status:"idle",phase:"audio",label:"等待生成 MP3",percent:0,completedPages:0,totalPages:project.slides.filter(slide=>slide.narration?.trim()).length});
    return NextResponse.json({deleted:true,project:publicProject(project)});
  }catch(error){
    return NextResponse.json({error:error instanceof Error?error.message:"删除 MP3 失败"},{status:500});
  }
}
