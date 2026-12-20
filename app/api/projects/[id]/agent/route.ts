import { withCourseLock } from "@/lib/external-agent/lock";
import { NextResponse } from "next/server";
import { z } from "zod";
import { localRequest,projectId } from "@/lib/external-agent/access";
import { conversations,reserveChat,releaseChat,runChat,cancelChat,recordDecision } from "@/lib/external-agent/chat";
import { getProject,publicProject,saveProject,saveWorkflowArtifacts } from "@/lib/store";
import { fingerprint,safeId,validatePlan,validateChanges } from "@/lib/external-agent/contracts";
import { applyRevisionResult } from "@/lib/product/projections";
import { rebuildCourseArtifacts } from "@/lib/product/projections";
import { nextStageVersion,saveCourseVersionSnapshot,latestStageState } from "@/lib/course-versioning";
import type { CourseState } from "@/lib/types";
import crypto from "node:crypto";
import { artifactCards } from "@/lib/product/conversation-context";
import { pageContextHash } from "@/lib/product/artifacts";
import { settingsSchema } from "@/lib/product/schemas";
import { createProductJob,executeProductJob,listJobs } from "@/lib/product/jobs";
import { recordActivity } from "@/lib/product/activity";
export const runtime="nodejs";
export const maxDuration=1200;
const chatSchema=z.object({reference:z.object({artifact:z.enum(["analysis","preview","final"]),page:z.number().int().positive().optional(),videoVersionId:safeId.optional(),revision:z.string().max(100).optional()}).optional(),conversationId:safeId.optional(),provider:z.enum(["codex","workbuddy","acp"]),text:z.string().trim().min(1).max(16000),model:z.string().max(120).optional(),effort:z.enum(["none","minimal","low","medium","high","xhigh","max","ultra"]).optional(),page:z.number().int().positive().optional(),stage:z.enum(["解析与规划","慕课预览","成片"])});
const message=(e:unknown)=>e instanceof Error?e.message:"Agent 请求失败";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){try{localRequest(request);const {id}=await params;return NextResponse.json({conversations:await conversations(projectId(id))});}catch(e){return NextResponse.json({error:message(e)},{status:400});}}
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
  try{
    const origin=localRequest(request),{id}=await params,input=chatSchema.parse(await request.json());projectId(id);await getProject(id);
    const controller=reserveChat(id),encoder=new TextEncoder();
    const abort=()=>controller.abort();request.signal.addEventListener("abort",abort,{once:true});
    const stream=new ReadableStream({start(s){
      const heartbeat=setInterval(()=>{try{s.enqueue(encoder.encode(JSON.stringify({type:"heartbeat"})+"\n"));}catch{controller.abort();}},10000);
      void runChat({...input,projectId:id,origin,controller},event=>{try{s.enqueue(encoder.encode(JSON.stringify(event)+"\n"));}catch{controller.abort();}}).catch(error=>{try{s.enqueue(encoder.encode(JSON.stringify({type:"error",text:message(error)})+"\n"));}catch{/* Client disconnected. */}}).finally(()=>{clearInterval(heartbeat);releaseChat(id,controller);request.signal.removeEventListener("abort",abort);try{s.close();}catch{/* Client disconnected. */}});
    },cancel(){controller.abort();}});
    return new Response(stream,{headers:{"Content-Type":"application/x-ndjson; charset=utf-8","Cache-Control":"no-store","X-Accel-Buffering":"no"}});
  }catch(e){return NextResponse.json({error:message(e)},{status:400});}
}
export async function DELETE(request:Request,{params}:{params:Promise<{id:string}>}){try{localRequest(request);const {id}=await params;cancelChat(id);return NextResponse.json({stopped:true});}catch(e){return NextResponse.json({error:message(e)},{status:400});}}
export async function PATCH(request:Request,{params}:{params:Promise<{id:string}>}){
  try{
    const origin=localRequest(request),{id}=await params;
    return await withCourseLock(projectId(id),async()=>{
      const body=z.object({proposalId:safeId,decision:z.enum(["accept","reject"]),conversationId:safeId.optional()}).parse(await request.json()),project=await getProject(id);
      const beforeCards=artifactCards(project);
      const plan=project.pendingAgentPlan?.id===body.proposalId?project.pendingAgentPlan:undefined;
      const revision=project.pendingRevision?.id===body.proposalId&&project.pendingRevision.model.startsWith("external:")?project.pendingRevision:undefined;
      const operation=project.pendingOperation?.id===body.proposalId?project.pendingOperation:undefined,proposal=plan||revision||operation;
      if(!proposal)throw new Error("提案不存在或已处理。");
      let job:Awaited<ReturnType<typeof createProductJob>>|undefined;
      if(body.decision==="accept"){
        if(proposal.baseFingerprint!==fingerprint(project))throw new Error("课程在提案生成后已发生变化。请拒绝此提案，并根据当前课程重新生成。");
        if((await listJobs(id)).some(j=>j.status==="running"||j.status==="queued"))throw new Error("请先完成或取消当前媒体任务。");
        if(plan){project.voicePlan=validatePlan(project,plan.plan);project.status=project.slides.some(s=>s.narration)?"script-partial":"planned";}
        if(revision){
          applyRevisionResult(project,revision.affectedPages,{pages:validateChanges(project,revision.pages)});
          for(const page of revision.pages)if(page.narration!==null){const slide=project.slides.find(s=>s.page===page.page)!;slide.narrationContextHash=pageContextHash(project,page.page);}
          rebuildCourseArtifacts(project);project.status=project.slides.every(s=>s.narration)?"scripted":"script-partial";
        }
        if(operation?.kind==="settings"){
          const settings=settingsSchema.parse(operation.settings);
          for(const key of ["title","audience","style","targetMinutes"] as const)if(settings[key]!==undefined)Object.assign(project,{[key]:settings[key]});
          if(settings.voice){project.design={voice:settings.voice,style:settings.style||project.style,preview:project.design?.preview||{},updatedAt:new Date().toISOString()};for(const slide of project.slides)if(slide.audioUrl)slide.audioOutdated=true;}
          else if(settings.style&&project.design)project.design={...project.design,style:settings.style,updatedAt:new Date().toISOString()};
        }
        if(operation?.kind==="media"){if(!operation.job)throw new Error("媒体任务参数缺失。");job=await createProductJob(id,operation.job);}
        else{
          const stage=plan||operation?"解析与规划":revision!.stage;
          const state:CourseState={id:`agent-state-${crypto.randomUUID()}`,title:proposal.summary,stage,scope:plan||operation?"全部":revision!.scope,description:proposal.instruction,createdAt:new Date().toISOString(),status:"complete",affectedPages:plan||operation?project.slides.map(s=>s.page):revision!.affectedPages,version:nextStageVersion(project,stage),parentStateId:latestStageState(project,stage)?.id};
          project.courseStates=[state,...(project.courseStates||[])];await saveCourseVersionSnapshot(project,state);
        }
        project.workspace={artifact:plan||operation?.kind==="settings"?"analysis":operation?.job?.kind==="video"?"final":"preview",page:revision?.affectedPages[0],revision:crypto.randomUUID(),updatedAt:new Date().toISOString()};
      }
      if(plan)delete project.pendingAgentPlan;else if(revision)delete project.pendingRevision;else delete project.pendingOperation;
      await saveWorkflowArtifacts(project);await saveProject(project);
      if(job)void executeProductJob(job,origin).then(async result=>{if(body.conversationId)await recordDecision(id,body.conversationId,result.status==="completed"?(result.request.kind==="audio"?"配音已生成。":"成片已导出。"):result.status==="cancelled"?"任务已取消。":`任务未完成：${result.error||"请重试"}`,beforeCards);}).catch(error=>console.error("MOOCER media job failed:",job?.id,message(error)));
      const decisionText=body.decision==="reject"?"用户已拒绝提案，正式产物未改变。":job?`用户已接受媒体任务 ${job.id}，任务已启动；请查询course_job_status确认真实结果。`:"用户已接受提案，正式产物已更新；请读取产物检查下游是否过期。";
      if(body.conversationId)await recordDecision(id,body.conversationId,decisionText,beforeCards).catch(()=>{});
      await recordActivity(id,"user",`proposal_${body.decision}`,"completed",proposal.summary);
      return NextResponse.json({project:publicProject(project),job,message:decisionText});
    });
  }catch(e){return NextResponse.json({error:message(e)},{status:400});}
}
