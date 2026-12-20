import { NextResponse } from "next/server";
import { cancelVideoJob } from "@/lib/video-jobs";
import { projectDir } from "@/lib/store";
import { writeVideoProgress } from "@/lib/video-progress";

export const runtime="nodejs";

export async function POST(_:Request,{params}:{params:Promise<{id:string}>}){
  const {id}=await params,cancelled=cancelVideoJob(id),directory=await projectDir(id);
  await writeVideoProgress(directory,{status:"idle",phase:"video",label:"导出已取消",percent:0,completedPages:0,totalPages:0});
  return NextResponse.json({cancelled});
}
