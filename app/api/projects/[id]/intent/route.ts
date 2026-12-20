import { NextResponse } from "next/server";
import { getProject,publicProject,saveProject } from "@/lib/store";

export const runtime="nodejs";

type IntentRequest={scope?:"course"|"chapter"|"page";text?:string;chapter?:string;page?:number};

export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
  try{
    const {id}=await params,project=await getProject(id),body=await request.json() as IntentRequest,text=body.text?.trim();
    if(!text)return NextResponse.json({error:"请先输入修改意图。"},{status:400});
    const intentions=project.intentions||{global:[],chapters:{},pages:{}};
    if(body.scope==="page"){
      const key=String(Number(body.page));if(!Number.isFinite(Number(body.page)))throw new Error("没有找到要修改的页面。");
      intentions.pages[key]=[...(intentions.pages[key]||[]),text];
    }else if(body.scope==="chapter"){
      const key=body.chapter?.trim();if(!key)throw new Error("没有找到要修改的章节。");
      intentions.chapters[key]=[...(intentions.chapters[key]||[]),text];
    }else intentions.global=[...intentions.global,text];
    project.intentions=intentions;await saveProject(project);
    return NextResponse.json(publicProject(project));
  }catch(error){return NextResponse.json({error:error instanceof Error?error.message:"意图保存失败"},{status:500})}
}
