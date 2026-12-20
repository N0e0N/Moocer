import path from "node:path";
import { NextResponse } from "next/server";
import { planNarrations,writeNarrationChapter,writeNarrationPreviews,writeNarrations } from "@/lib/agent";
import { writeGenerationProgress } from "@/lib/generation-progress";
import { getProject,publicProject,saveProject,saveWorkflowArtifacts } from "@/lib/store";
import { latestStageState,nextStageVersion,saveCourseVersionSnapshot } from "@/lib/course-versioning";
import type { CourseState,PlaybackPlan,VoicePlan,VoiceScript } from "@/lib/types";

export const runtime="nodejs";
export const maxDuration=900;

type ImportedPage={page?:unknown;title?:unknown;narration?:unknown;plannedDurationSeconds?:unknown;audio_prompts?:Array<{audio_prompt?:unknown}>};

function importNarrations(project:Awaited<ReturnType<typeof getProject>>,body:Record<string,unknown>){
  const imported=Array.isArray(body.pages)?body.pages as ImportedPage[]:[];
  const importedHolds=Array.isArray(body.visual_holds)?body.visual_holds as Array<{page?:unknown;seconds?:unknown}>:[];
  const holdsByPage=new Map(importedHolds.map(item=>[Number(item.page),Math.max(0,Number(item.seconds)||0)]));
  const byPage=new Map(imported.map(item=>[Number(item.page),item]));
  if(imported.length!==project.slides.length||project.slides.some(slide=>!byPage.has(slide.page)))throw new Error(`导入口播稿必须完整覆盖第 1–${project.slides.length} 页。`);
  const voicePages:VoiceScript["pages"]=[],timeline:VoiceScript["timeline"]=[],generationBatches:VoiceScript["generation_batches"]=[],events:PlaybackPlan["events"]=[];
  let absolute=0;
  project.slides=project.slides.map((slide,index)=>{
    const item=byPage.get(slide.page)!,narration=String(item.narration||"").trim(),duration=Math.max(1,Number(item.plannedDurationSeconds)||narration.length/5),audioPrompt=(item.audio_prompts||[]).map(prompt=>String(prompt.audio_prompt||"").trim()).filter(Boolean).join("\n");
    if(!narration||!audioPrompt)throw new Error(`第 ${slide.page} 页口播内容不完整。`);
    const title=String(item.title||slide.title).trim(),direction=audioPrompt.match(/描述：<([^>]+)>/)?.[1]||"语气平稳，核心判断清楚落点";
    events.push({type:"page_flip",page:slide.page,planned_at_seconds:Math.round(absolute*10)/10});
    absolute+=duration;
    const visualHold=holdsByPage.get(slide.page)||0;
    if(visualHold){events.push({type:"visual_hold",page:slide.page,seconds:visualHold});absolute+=visualHold}
    if(index<project.slides.length-1)absolute+=slide.type==="transition"?1:.6;
    voicePages.push({page:slide.page,title,teachingTask:"解释机制",audio_prompt:audioPrompt});
    timeline.push({type:"voice",page:slide.page,audio_prompt:audioPrompt});
    generationBatches.push({batch:index+1,range:`#口播${index+1}-#口播${index+1}`,batch_timeline:`0.0s-${duration.toFixed(1)}s`});
    return {
      ...slide,
      title,
      narration,
      audioPrompt,
      voiceoverId:index+1,
      teachingTask:"解释机制",
      recordingDirection:direction,
      plannedDurationSeconds:duration,
      // 导入的口播已经改变，旧音频不能再和新稿件绑定。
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
    };
  });
  project.voiceScript={doubao_role_setting:String(body.narrator||"平静、清楚、有经验的大学讲师"),pages:voicePages,generation_batches:generationBatches,timeline};
  project.playbackPlan={events};
  project.status="scripted";
}

export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
  let projectDirectory="",totalPages=0;
  try{
    const {id}=await params,p=await getProject(id),body=await request.json().catch(()=>({mode:"plan"})) as Record<string,unknown>;let versionState:CourseState|undefined;
    projectDirectory=path.dirname(p.outlinePath);totalPages=p.slides.length;
    if(body.mode==="all"){
      const result=await writeNarrations(p);p.voicePlan=result.voicePlan;p.slides=result.slides;p.voiceScript=result.voiceScript;p.playbackPlan=result.playbackPlan;p.status="scripted";
    }else if(body.mode==="plan"){
      p.voicePlan=await planNarrations(p);p.status=p.slides.some(slide=>slide.narration)?"script-partial":"planned";
      if(!latestStageState(p,"解析与规划")){versionState={id:`analysis-${Date.now()}`,title:"首次课程解析与规划",stage:"解析与规划",scope:`第 1–${p.slides.length} 页`,description:"建立课程整体、章节及逐页讲述方向",createdAt:new Date().toISOString(),status:"complete",affectedPages:p.slides.map(slide=>slide.page),version:nextStageVersion(p,"解析与规划")};p.courseStates=[versionState,...(p.courseStates||[])]}
    }else if(body.mode==="preview"){
      const result=await writeNarrationPreviews(p);p.slides=result.slides;p.status="previewed";
    }else if(body.mode==="chapter"){
      const result=await writeNarrationChapter(p,Number(body.sectionIndex));p.slides=result.slides;p.voiceScript=result.voiceScript;p.playbackPlan=result.playbackPlan;p.status=result.allComplete?"scripted":"script-partial";
      if(result.allComplete&&!latestStageState(p,"慕课预览")){const analysis=latestStageState(p,"解析与规划");versionState={id:`preview-${Date.now()}`,title:"首次生成完整口播",stage:"慕课预览",scope:`第 1–${p.slides.length} 页`,description:"基于已确认的解析版本生成逐页口播",createdAt:new Date().toISOString(),status:"complete",affectedPages:p.slides.map(slide=>slide.page),version:nextStageVersion(p,"慕课预览"),analysisStateId:analysis?.id};p.courseStates=[versionState,...(p.courseStates||[])]}
    }else if(body.mode==="savePlan"){
      const voicePlan=body.voicePlan as VoicePlan|undefined;
      if(!voicePlan||!Array.isArray(voicePlan.sections))throw new Error("稿件规划数据不完整。");
      p.voicePlan={...voicePlan,sections:voicePlan.sections.map((section,index)=>({...section,startPage:Number(section.startPage)||0,endPage:Number(section.endPage)||0,targetMinutes:Number(section.targetMinutes)||0,order:index+1}))};
    }else if(body.mode==="import"){
      importNarrations(p,body);
    }else throw new Error("不支持的生成方式。");
    if(versionState)await saveCourseVersionSnapshot(p,versionState);await saveProject(p);await saveWorkflowArtifacts(p);return NextResponse.json(publicProject(p));
  }catch(e){
    if(projectDirectory)await writeGenerationProgress(projectDirectory,{status:"error",phase:"error",label:"口播生成中断",percent:0,completedPages:0,totalPages,error:e instanceof Error?e.message:"口播生成失败"});
    return NextResponse.json({error:e instanceof Error?e.message:"口播生成失败"},{status:500});
  }
}
