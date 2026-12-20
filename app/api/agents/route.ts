import { NextResponse } from "next/server";
import { localRequest } from "@/lib/external-agent/access";
import { providerStatus } from "@/lib/external-agent/providers";
export const runtime="nodejs";
export async function GET(request:Request){try{localRequest(request);return NextResponse.json({providers:await providerStatus()});}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"连接检测失败"},{status:400});}}
