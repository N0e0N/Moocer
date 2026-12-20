import { previewHash,narrationIsOutdated } from "@/lib/product/artifacts";
import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { createRenderBatches,renderVideo,type RenderVideoResult } from "@/lib/video";
import { readVideoProgress,writeVideoProgress,type VideoBatchProgress } from "@/lib/video-progress";
import { getProject,projectDir,publicProject,saveProject } from "@/lib/store";
import type { Project,VideoBatchFile,VideoVersion } from "@/lib/types";
import { beginVideoJob,cancelVideoJob,finishVideoJob } from "@/lib/video-jobs";
import { latestStageState,nextStageVersion } from "@/lib/course-versioning";

export const runtime="nodejs";
export const maxDuration=3600;

function previousVersions(project:Project):VideoVersion[]{
  if(project.videoVersions?.length)return project.videoVersions;
  if(!project.videoUrl||!project.videoPath)return [];
  const durationSeconds=project.slides.reduce((total,slide)=>total+(slide.durationSeconds||0),0),batch:VideoBatchFile={id:"v-legacy-b01",url:project.videoUrl,path:project.videoPath,batch:1,startPage:1,endPage:project.slides.length,durationSeconds};
  return [{id:"v-legacy",createdAt:project.createdAt,startPage:1,endPage:project.slides.length,durationSeconds,batchSize:project.slides.length,concurrency:1,batches:[batch]}];
}
async function saveBatchFile(id:string,directory:string,versionId:string,createdAt:Date,result:RenderVideoResult,batchIndex:number):Promise<VideoBatchFile>{
  const batch=batchIndex+1,versionDirectory=path.join(directory,"exports",versionId),filename=`batch-${String(batch).padStart(2,"0")}-pages-${String(result.startPage).padStart(2,"0")}-${String(result.endPage).padStart(2,"0")}.mp4`,batchPath=path.join(versionDirectory,filename);
  await fs.mkdir(versionDirectory,{recursive:true});await fs.copyFile(result.output,batchPath);
  return {id:`${versionId}-b${String(batch).padStart(2,"0")}`,url:`/api/files/${id}/exports/${encodeURIComponent(versionId)}/${encodeURIComponent(filename)}?v=${createdAt.getTime()}`,path:batchPath,batch,startPage:result.startPage,endPage:result.endPage,durationSeconds:result.durationSeconds};
}
async function commitVersion(id:string,version:VideoVersion,fullCourse:boolean){
  const latest=await getProject(id),analysis=latestStageState(latest,"解析与规划"),preview=latestStageState(latest,"慕课预览"),versionNumber=(previousVersions(latest).reduce((max,item)=>Math.max(max,item.version||0),0)||previousVersions(latest).length)+1;
  Object.assign(version,{version:versionNumber,analysisStateId:analysis?.id,previewStateId:preview?.id});latest.videoVersions=[version,...previousVersions(latest)];
  latest.courseStates=[{id:`export-${version.id}`,title:`导出成片 V${String(versionNumber).padStart(2,"0")}`,stage:"成片",scope:`第 ${version.startPage}–${version.endPage} 页`,description:`来源于解析 V${analysis?.version||1} 与预览 V${preview?.version||1}`,createdAt:version.createdAt,status:"complete",affectedPages:Array.from({length:version.endPage-version.startPage+1},(_,index)=>version.startPage+index),version:nextStageVersion(latest,"成片"),analysisStateId:analysis?.id,previewStateId:preview?.id,videoVersionId:version.id},...(latest.courseStates||[])];
  delete latest.videoPath;delete latest.videoUrl;if(fullCourse)latest.status="completed";await saveProject(latest);return latest;
}

export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
  let directory="",versionDirectory="",projectId="",totalPages=0,jobController:AbortController|undefined;
  try{
    const {id}=await params,project=await getProject(id),artifactSourceHash=previewHash(project);projectId=id;jobController=beginVideoJob(id);request.signal.addEventListener("abort",()=>jobController?.abort(),{once:true});directory=await projectDir(id);totalPages=project.slides.length;
    const body=await request.json().catch(()=>({})) as {startPage?:unknown;endPage?:unknown;mode?:unknown;batchSize?:unknown;concurrency?:unknown},rawStart=Number(body.startPage),rawEnd=Number(body.endPage),startPage=Number.isFinite(rawStart)?rawStart:1,endPage=Number.isFinite(rawEnd)?rawEnd:totalPages,createdAt=new Date(),versionId=`v-${createdAt.getTime()}`;versionDirectory=path.join(directory,"exports",versionId);
    const outdated=project.slides.filter(slide=>slide.page>=startPage&&slide.page<=endPage&&(slide.audioOutdated||narrationIsOutdated(project,slide.page)));
    if(outdated.length)throw new Error(`第 ${outdated.map(slide=>slide.page).join("、")} 页口播已变化，请先更新配音再导出。`);
    if(body.mode!=="batches"){
      const result=await renderVideo(project,directory,{startPage,endPage,signal:jobController.signal}),batch=await saveBatchFile(id,directory,versionId,createdAt,result,0),version:VideoVersion={artifactSourceHash,id:versionId,createdAt:createdAt.toISOString(),startPage,endPage,durationSeconds:result.durationSeconds,batchSize:endPage-startPage+1,concurrency:1,batches:[batch]},latest=await commitVersion(id,version,result.fullCourse);return NextResponse.json(publicProject(latest));
    }
    const batchSize=Math.max(1,Math.min(12,Math.floor(Number(body.batchSize)||6))),concurrency=1,batches=createRenderBatches(startPage,endPage,batchSize),rangeTotal=endPage-startPage+1,batchStates:VideoBatchProgress[]=batches.map((batch,index)=>({batch:index+1,...batch,range:`${batch.startPage}–${batch.endPage}`,status:"pending",phase:"video",label:"等待开始",percent:0,completedPages:0,totalPages:batch.endPage-batch.startPage+1})),savedBatches:Array<VideoBatchFile|undefined>=Array(batches.length);let nextIndex=0,completedPages=0,saveChain=Promise.resolve(),progressChain=Promise.resolve(),failure:unknown;
    const publishProgress=(label:string)=>{const weighted=Math.round(batchStates.reduce((sum,batch)=>sum+batch.percent*batch.totalPages,0)/rangeTotal),completedBatches=batchStates.filter(batch=>batch.status==="complete").length;progressChain=progressChain.then(()=>writeVideoProgress(directory,{status:"running",phase:"video",label,percent:weighted,completedPages,totalPages:rangeTotal,range:`${startPage}–${endPage}`,completedBatches,totalBatches:batches.length,concurrency:Math.min(concurrency,batches.length),batches:batchStates.map(batch=>({...batch}))}));return progressChain};
    await publishProgress(`共 ${batches.length} 批，将按顺序逐批导出`);
    const refreshBatchFiles=async()=>{for(const [index,batch] of batches.entries()){if(batchStates[index].status!=="running")continue;const workspace=path.join(directory,"video","batches",`${String(batch.startPage).padStart(2,"0")}-${String(batch.endPage).padStart(2,"0")}`),progress=await readVideoProgress(workspace);if(progress.status==="idle")continue;Object.assign(batchStates[index],{phase:progress.phase,label:progress.label,percent:progress.percent,completedPages:progress.completedPages,currentPage:progress.currentPage})}await publishProgress(`正在顺序导出第 ${batchStates.find(batch=>batch.status==="running")?.batch||1} 批`)};
    const progressTimer=setInterval(()=>{void refreshBatchFiles()},800);
    const worker=async()=>{while(!failure&&!jobController!.signal.aborted){const index=nextIndex++;if(index>=batches.length)return;const batch=batches[index],state=batchStates[index];state.status="running";state.label="正在分析页面渲染方式";state.percent=1;await publishProgress(`第 ${index+1} 批开始：${state.range} 页`);try{const result=await renderVideo(project,directory,{...batch,workspaceName:`${String(batch.startPage).padStart(2,"0")}-${String(batch.endPage).padStart(2,"0")}`,reportProgress:false,signal:jobController!.signal});saveChain=saveChain.then(async()=>{if(jobController?.signal.aborted)return;savedBatches[index]=await saveBatchFile(id,directory,versionId,createdAt,result,index);state.status="complete";state.phase="complete";state.label="MP4 已完成";state.percent=100;state.completedPages=state.totalPages;state.currentPage=undefined;completedPages+=state.totalPages;await publishProgress(`第 ${result.startPage}–${result.endPage} 页已完成，其他批次继续导出`)});await saveChain}catch(error){state.status="error";state.phase="error";state.label="导出失败";state.error=error instanceof Error?error.message:String(error);failure=error}}};
    await Promise.all(Array.from({length:Math.min(concurrency,batches.length)},worker));clearInterval(progressTimer);await refreshBatchFiles();await saveChain;await progressChain;if(jobController.signal.aborted)throw new Error("操作已取消");if(failure)throw failure;
    const versionBatches=savedBatches.filter((batch):batch is VideoBatchFile=>!!batch),version:VideoVersion={artifactSourceHash,id:versionId,createdAt:createdAt.toISOString(),startPage,endPage,durationSeconds:versionBatches.reduce((total,batch)=>total+batch.durationSeconds,0),batchSize,concurrency:Math.min(concurrency,batches.length),batches:versionBatches},latest=await commitVersion(id,version,startPage===1&&endPage===totalPages);
    await writeVideoProgress(directory,{status:"complete",phase:"complete",label:`${batches.length} 个分批 MP4 已全部导出`,percent:100,completedPages:rangeTotal,totalPages:rangeTotal,range:`${startPage}–${endPage}`,completedBatches:batches.length,totalBatches:batches.length,concurrency:Math.min(concurrency,batches.length),batches:batchStates});
    return NextResponse.json(publicProject(latest));
  }catch(error){
    if(versionDirectory)await fs.rm(versionDirectory,{recursive:true,force:true});
    const cancelled=!!jobController?.signal.aborted;if(directory)await writeVideoProgress(directory,cancelled?{status:"idle",phase:"video",label:"导出已取消",percent:0,completedPages:0,totalPages}:{status:"error",phase:"error",label:"视频导出失败",percent:0,completedPages:0,totalPages,error:error instanceof Error?error.message:"视频导出失败"});
    return NextResponse.json({error:cancelled?"导出已取消":error instanceof Error?error.message:"视频导出失败"},{status:cancelled?499:500});
  }finally{if(projectId&&jobController)finishVideoJob(projectId,jobController)}
}

export async function DELETE(_:Request,{params}:{params:Promise<{id:string}>}){
  const {id}=await params;cancelVideoJob(id);const project=await getProject(id),directory=await projectDir(id),exportsDirectory=path.join(directory,"exports"),videoDirectory=path.join(directory,"video"),files=await fs.readdir(exportsDirectory).catch(()=>[]);
  await Promise.all([
    fs.rm(exportsDirectory,{recursive:true,force:true}),
    fs.rm(videoDirectory,{recursive:true,force:true}),
    fs.rm(path.join(directory,"course.mp4"),{force:true})
  ]);
  await fs.mkdir(exportsDirectory,{recursive:true});
  delete project.videoPath;delete project.videoUrl;delete project.videoVersions;
  if(project.status==="completed")project.status="voiced";
  await saveProject(project);
  await writeVideoProgress(directory,{status:"idle",phase:"video",label:"等待导出视频",percent:0,completedPages:0,totalPages:project.slides.length});
  return NextResponse.json({deleted:files.length,project:publicProject(project)});
}
