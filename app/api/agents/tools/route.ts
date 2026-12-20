import { recordActivity } from "@/lib/product/activity";
import { withCourseLock } from "@/lib/external-agent/lock";
import { NextResponse } from "next/server";
import { readGrant } from "@/lib/external-agent/access";
import { courseTools, executeCourseTool } from "@/lib/external-agent/course-tools";
export const runtime="nodejs";
export async function POST(request:Request){
  try{
    const grant=readGrant(request),body=await request.json();
    if(body.action==="list")return NextResponse.json({tools:courseTools});
    try{const result=await withCourseLock(grant.projectId,()=>executeCourseTool(grant.projectId,String(body.name),body.arguments,grant.provider,grant.stage));await recordActivity(grant.projectId,grant.provider,String(body.name),"completed","工具执行完成");await grant.onTool?.(String(body.name));return NextResponse.json(result);}catch(error){await recordActivity(grant.projectId,grant.provider,String(body.name),"failed",error instanceof Error?error.message:String(error));throw error;}
  }catch(error){return NextResponse.json({error:error instanceof Error?error.message:"课程工具调用失败"},{status:400});}
}
