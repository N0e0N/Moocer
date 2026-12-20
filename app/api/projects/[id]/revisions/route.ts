import { NextResponse } from "next/server";
import { applyRevisionResult,createCourseRevisionProposal } from "@/lib/revision-agent";
import { generateProjectAudio } from "@/lib/audio-generation";
import { getProject,publicProject,saveProject,saveWorkflowArtifacts } from "@/lib/store";
import type { CourseStateStage } from "@/lib/types";

export const runtime="nodejs";
export const maxDuration=300;

export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
  try{
    const {id}=await params,body=await request.json() as {query?:string;stage?:CourseStateStage};
    if(body.stage!=="解析与规划"&&body.stage!=="慕课预览")return NextResponse.json({error:"只有教案解析和慕课预览可以发起修改。"},{status:400});
    const project=await getProject(id);
    if(project.pendingRevision)return NextResponse.json({error:"请先接受或拒绝当前修改。"},{status:409});
    project.pendingRevision=await createCourseRevisionProposal(project,{query:String(body.query||""),stage:body.stage});
    await saveProject(project);
    return NextResponse.json({project:publicProject(project),proposal:project.pendingRevision});
  }catch(error){return NextResponse.json({error:error instanceof Error?error.message:"修改提案生成失败"},{status:400})}
}

export async function PATCH(request:Request,{params}:{params:Promise<{id:string}>}){
  try{
    const {id}=await params,body=await request.json() as {decision?:"accept"|"reject";proposalId?:string},project=await getProject(id),proposal=project.pendingRevision;
    if(!proposal||proposal.id!==body.proposalId)return NextResponse.json({error:"当前没有可处理的修改提案。"},{status:404});
    if(body.decision==="reject"){
      delete project.pendingRevision;await saveProject(project);
      return NextResponse.json({project:publicProject(project)});
    }
    if(body.decision!=="accept")return NextResponse.json({error:"无法识别处理方式。"},{status:400});
    applyRevisionResult(project,proposal.affectedPages,{summary:proposal.summary,pages:proposal.pages});
    delete project.pendingRevision;
    await saveProject(project);
    let warning="";
    if(proposal.stage==="慕课预览")try{await generateProjectAudio(project,proposal.affectedPages,true)}catch(error){warning=error instanceof Error?`修改已接受，但语音更新失败：${error.message}`:"修改已接受，但语音更新失败。"}
    await saveProject(project);await saveWorkflowArtifacts(project);
    return NextResponse.json({project:publicProject(project),warning});
  }catch(error){return NextResponse.json({error:error instanceof Error?error.message:"修改提案处理失败"},{status:400})}
}
