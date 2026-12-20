import { NextResponse } from "next/server";
import { getProject,saveProject } from "@/lib/store";
import { localRequest,projectId } from "@/lib/external-agent/access";
import { withCourseLock } from "@/lib/external-agent/lock";
import { skillCatalog,validateSkillConfig } from "@/lib/product/skills";
export const runtime="nodejs";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){try{localRequest(request);const {id}=await params,project=await getProject(projectId(id));return NextResponse.json({catalog:await skillCatalog(project,new URL(request.url).searchParams.get("provider")||"codex")});}catch(error){return NextResponse.json({error:String(error)},{status:400});}}
export async function PATCH(request:Request,{params}:{params:Promise<{id:string}>}){try{localRequest(request);const {id}=await params,config=await validateSkillConfig(await request.json());return await withCourseLock(projectId(id),async()=>{const project=await getProject(id);project.agentConfig=config;await saveProject(project);return NextResponse.json({catalog:await skillCatalog(project)});});}catch(error){return NextResponse.json({error:error instanceof Error?error.message:String(error)},{status:400});}}
