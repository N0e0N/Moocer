import {dataPath} from "../runtime-paths";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { getProject } from "../store";
import { safeId } from "../external-agent/contracts";
import { narrationIsOutdated,previewHash } from "./artifacts";
import { mediaJobSchema,type MediaJobRequest,type ProductJob } from "./schemas";
import { cancelVideoJob } from "../video-jobs";
const state=globalThis as typeof globalThis&{__moocerProductJobs?:Map<string,AbortController>};
const running=state.__moocerProductJobs??=new Map();
const directory=(id:string)=>dataPath("projects",safeId.parse(id),"agent-jobs");
async function save(job:ProductJob){const dir=directory(job.projectId);await fs.mkdir(dir,{recursive:true});job.updatedAt=new Date().toISOString();const file=path.join(dir,`${safeId.parse(job.id)}.json`),temp=`${file}.${crypto.randomUUID()}.tmp`;await fs.writeFile(temp,JSON.stringify(job,null,2));await fs.rename(temp,file);}
export async function validateMediaJob(projectId:string,raw:unknown){
  const input=mediaJobSchema.parse(raw),project=await getProject(projectId);
  const pages=input.kind==="audio"?[...new Set(input.pages)]:project.slides.filter(s=>s.page>=input.startPage&&s.page<=input.endPage).map(s=>s.page);
  if(input.kind==="video"&&(input.startPage>input.endPage||!project.slides.some(s=>s.page===input.startPage)||!project.slides.some(s=>s.page===input.endPage)))throw new Error("导出页码范围不正确。");
  if(!pages.length||pages.some(p=>!project.slides.some(s=>s.page===p)))throw new Error("任务包含不存在的页码。");
  for(const page of pages){const slide=project.slides.find(s=>s.page===page)!;if(!slide.narration?.trim())throw new Error(`第 ${page} 页没有已接受的口播。`);if(narrationIsOutdated(project,page))throw new Error(`第 ${page} 页口播与当前规划不一致，请先修订口播。`);if(input.kind==="video"&&(!slide.audioUrl||slide.audioOutdated))throw new Error(`第 ${page} 页缺少有效配音，请先完成配音。`);}
  if(input.kind==="audio")input.pages=pages;
  return input;
}
export async function listJobs(projectId:string){
  let files:string[];try{files=await fs.readdir(directory(projectId));}catch{return [];}
  const jobs:ProductJob[]=[];
  for(const file of files.filter(f=>f.endsWith(".json"))){const job=JSON.parse(await fs.readFile(path.join(directory(projectId),file),"utf8")) as ProductJob;if((job.status==="running"||job.status==="queued")&&!running.has(job.id)){job.status="failed";job.error="应用进程已重启，任务未完成。请重新申请。";job.label="任务已中断";await save(job);}jobs.push(job);}
  return jobs.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
}
export async function createProductJob(projectId:string,request:MediaJobRequest){
  const checked=await validateMediaJob(projectId,request);
  if((await listJobs(projectId)).some(j=>j.status==="running"||j.status==="queued"))throw new Error("当前课程还有媒体任务正在执行。");
  const project=await getProject(projectId),now=new Date().toISOString();
  const job:ProductJob={id:`job-${crypto.randomUUID()}`,projectId,request:checked,status:"queued",progress:0,label:"等待启动",createdAt:now,updatedAt:now,inputHash:previewHash(project)};
  // Reserve synchronously before the first write so status reads cannot mistake a queued job for an orphan.
  running.set(job.id,new AbortController());
  try{await save(job);}catch(error){running.delete(job.id);throw error;}return job;
}
export type JobExecutor=(job:ProductJob,signal:AbortSignal,onProgress:(percent:number,label:string)=>Promise<void>)=>Promise<{outputVersionId?:string}|void>;
async function httpExecutor(origin:string):Promise<JobExecutor>{
  const url=new URL(origin);if(!["localhost","127.0.0.1","[::1]"].includes(url.hostname))throw new Error("媒体任务必须在本机执行。");
  return async(job,signal,onProgress)=>{
    const call=async(endpoint:string,body:unknown)=>{const response=await fetch(`${origin}/api/projects/${job.projectId}/${endpoint}`,{method:"POST",headers:{"Content-Type":"application/json",...(process.env.MOOCER_DESKTOP_TOKEN?{"x-moocer-desktop-token":process.env.MOOCER_DESKTOP_TOKEN}:{})},body:JSON.stringify(body),signal});const data=await response.json();if(!response.ok)throw new Error(data.error||"媒体执行失败");return data;};
    if(job.request.kind==="audio"){
      const request=job.request;
      for(const [index,page] of request.pages.entries()){signal.throwIfAborted();await onProgress(Math.round(index/request.pages.length*100),`正在生成第 ${page} 页配音`);await call("audio",{mode:"page",page,force:request.force});}
      return;
    }
    await onProgress(5,"正在分批导出成片");const request=job.request;
    const result=await call("video",{mode:"batches",startPage:request.startPage,endPage:request.endPage,batchSize:request.batchSize});
    return {outputVersionId:result.videoVersions?.[0]?.id};
  };
}
export async function executeProductJob(job:ProductJob,origin:string,executor?:JobExecutor){
  const controller=running.get(job.id);if(!controller)throw new Error("任务未预留。");
  try{
    if(previewHash(await getProject(job.projectId))!==job.inputHash)throw new Error("课程在媒体任务启动前发生变化，请重新申请。");
    controller.signal.throwIfAborted();job.status="running";job.label="正在执行";await save(job);
    const execute=executor||await httpExecutor(origin);
    const result=await execute(job,controller.signal,async(percent,label)=>{job.progress=Math.max(0,Math.min(99,percent));job.label=label;await save(job);});
    controller.signal.throwIfAborted();job.status="completed";job.progress=100;job.label="任务已完成";job.outputVersionId=result?.outputVersionId;
  }catch(error){job.status=controller.signal.aborted?"cancelled":"failed";job.label=controller.signal.aborted?"任务已取消":"任务失败";job.error=error instanceof Error?error.message:String(error);}finally{await save(job);running.delete(job.id);}
  return job;
}
export async function cancelProductJob(projectId:string,id:string){const jobs=await listJobs(projectId),job=jobs.find(j=>j.id===id);if(!job)throw new Error("任务不存在。");running.get(id)?.abort();if(job.request.kind==="video")cancelVideoJob(projectId);return job;}
