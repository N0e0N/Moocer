import { NextResponse } from "next/server";
import { getProject } from "@/lib/store";
import { artifactManifest } from "@/lib/product/artifacts";
import { localRequest,projectId } from "@/lib/external-agent/access";
export const runtime="nodejs";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){try{localRequest(request);const {id}=await params;return NextResponse.json(artifactManifest(await getProject(projectId(id))));}catch(error){return NextResponse.json({error:String(error)},{status:400});}}

// UI cards and Agent navigation share the exact same validated command boundary.
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
  try{localRequest(request);const {id}=await params;const input=await request.json();
    const {withCourseLock}=await import("@/lib/external-agent/lock");
    const {executeCourseTool}=await import("@/lib/external-agent/course-tools");
    return NextResponse.json(await withCourseLock(projectId(id),()=>executeCourseTool(id,"artifact_select",input,"user","慕课预览")));
  }catch(error){return NextResponse.json({error:error instanceof Error?error.message:String(error)},{status:400});}
}
