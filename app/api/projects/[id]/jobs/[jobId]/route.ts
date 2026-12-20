import { NextResponse } from "next/server";
import { localRequest,projectId } from "@/lib/external-agent/access";
import { cancelProductJob } from "@/lib/product/jobs";
export const runtime="nodejs";
export async function DELETE(request:Request,{params}:{params:Promise<{id:string;jobId:string}>}){try{localRequest(request);const {id,jobId}=await params;await cancelProductJob(projectId(id),jobId);return NextResponse.json({cancelled:true});}catch(error){return NextResponse.json({error:String(error)},{status:400});}}
