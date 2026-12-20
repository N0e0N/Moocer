import { NextResponse } from "next/server";
import { localRequest,projectId } from "@/lib/external-agent/access";
import { listJobs } from "@/lib/product/jobs";
export const runtime="nodejs";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){try{localRequest(request);const {id}=await params;return NextResponse.json({jobs:await listJobs(projectId(id))});}catch(error){return NextResponse.json({error:String(error)},{status:400});}}
