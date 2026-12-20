import { execFile } from "node:child_process";
import { createReadStream } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { promisify } from "node:util";
import { getProject, projectDir } from "@/lib/store";
import type { VideoVersion } from "@/lib/types";

export const runtime="nodejs";
export const maxDuration=300;

const run=promisify(execFile);

function legacyVersion(project:Awaited<ReturnType<typeof getProject>>):VideoVersion|undefined{
  if(!project.videoPath||!project.videoUrl)return undefined;
  return {id:"v-legacy",createdAt:project.createdAt,startPage:1,endPage:project.slides.length,durationSeconds:project.slides.reduce((total,slide)=>total+(slide.durationSeconds||0),0),batchSize:project.slides.length,concurrency:1,batches:[{id:"v-legacy-b01",url:project.videoUrl,path:project.videoPath,batch:1,startPage:1,endPage:project.slides.length,durationSeconds:project.slides.reduce((total,slide)=>total+(slide.durationSeconds||0),0)}]};
}

function safeFileName(value:string){
  const printable=Array.from(value,char=>char.charCodeAt(0)<32?"-":char).join(""),compact=printable.replace(/[\\/:*?"<>|]/g,"-").replace(/\s+/g," ").trim();
  return (compact||"moocer-course").slice(0,80);
}

export async function GET(_:Request,{params}:{params:Promise<{id:string;versionId:string}>}){
  try{
    const {id,versionId}=await params,project=await getProject(id),directory=await projectDir(id),version=project.videoVersions?.find(item=>item.id===versionId)||(versionId==="v-legacy"?legacyVersion(project):undefined);
    if(!version)return Response.json({error:"成片版本不存在。"},{status:404});
    if(!version.batches.length)return Response.json({error:"该版本没有可打包的分批成片。"},{status:404});
    const files=version.batches.sort((a,b)=>a.batch-b.batch).map(batch=>batch.path&&path.resolve(batch.path));
    if(files.some(file=>!file))return Response.json({error:"分批成片文件路径不完整。"},{status:409});
    const batchFiles=files as string[];
    for(const file of batchFiles){
      const relative=path.relative(directory,file);
      if(relative.startsWith("..")||path.isAbsolute(relative)||path.extname(file).toLowerCase()!==".mp4")return Response.json({error:"分批成片文件路径无效。"},{status:403});
    }
    const stats=await Promise.all(batchFiles.map(file=>fs.stat(file))),versionDirectory=path.join(directory,"exports",version.id),archive=path.join(versionDirectory,"complete-batches.zip"),latestBatchTime=Math.max(...stats.map(stat=>stat.mtimeMs));
    await fs.mkdir(versionDirectory,{recursive:true});
    const archiveStat=await fs.stat(archive).catch(()=>undefined);
    if(!archiveStat||archiveStat.mtimeMs<latestBatchTime){
      const temporary=path.join(versionDirectory,`.complete-batches-${process.pid}-${Date.now()}.zip`);
      try{await run("/usr/bin/zip",["-j","-0","-q",temporary,...batchFiles]);await fs.rename(temporary,archive)}finally{await fs.rm(temporary,{force:true})}
    }
    const finalStat=await fs.stat(archive),versionIndex=project.videoVersions?.findIndex(item=>item.id===version.id)??-1,displayVersion=versionIndex<0?1:(project.videoVersions?.length||1)-versionIndex,downloadName=`${safeFileName(project.title)}-第${String(displayVersion).padStart(2,"0")}版-分批成片.zip`,encoded=encodeURIComponent(downloadName);
    const body=Readable.toWeb(createReadStream(archive)) as ReadableStream;
    return new Response(body,{headers:{"Content-Type":"application/zip","Content-Length":String(finalStat.size),"Content-Disposition":`attachment; filename="moocer-${version.id}-batches.zip"; filename*=UTF-8''${encoded}`,"Cache-Control":"private, no-cache"}});
  }catch(error){return Response.json({error:error instanceof Error?error.message:"打包分批成片失败。"},{status:500})}
}
